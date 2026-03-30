import type {
  Item,
  ItemType,
  BomRecord,
  DiffType,
  BomDiff,
  DiffBomNode,
  BomCompareResult,
  CompareInput,
} from '../types';

/** 品目マスタに存在しないコードを表す未登録品目を生成する */
function makeUnknownItem(code: string): Item {
  return {
    id: `unknown-${code}`,
    code,
    name: '未登録品目',
    type: 'Etc' as ItemType,
  };
}

/**
 * 差分計算の内部表現。各BomRecordに対して決定された差分情報を保持する。
 */
type RecordDiff = {
  diffType: DiffType;
  childCode: string;
  /**
   * 表示上の親コード。
   * - added / unchanged / modified: 新BOMの parentCode
   * - removed: 旧BOMの parentCode
   * - moved: 新BOMの parentCode（新しい位置）
   */
  parentCode: string;
  /** moved の場合の旧BOMの parentCode */
  oldParentCode?: string;
  /** moved の場合の新BOMの parentCode（parentCode と同値だが型安全のため保持） */
  newParentCode?: string;
  oldRecord?: BomRecord;
  newRecord?: BomRecord;
};

/**
 * 全ノードが同一 diffType（'added' または 'removed'）の場合の比較結果を返す。
 * 片方のBOMにしか targetCode が存在しない場合に使用する。
 */
function buildAllSameDiff(
  targetCode: string,
  diffType: 'added' | 'removed',
  bomRecords: BomRecord[],
  primaryItemMap: Map<string, Item>,
  secondaryItemMap: Map<string, Item>,
): BomCompareResult {
  const resolveItem = (code: string): Item =>
    primaryItemMap.get(code) ?? secondaryItemMap.get(code) ?? makeUnknownItem(code);

  // 親コード → 子BomRecord[] のマップ（ツリー構築用）
  const childrenMap = new Map<string, BomRecord[]>();
  // childCode|parentCode → BomRecord（O(1)検索用）
  const recordByKey = new Map<string, BomRecord>();

  for (const record of bomRecords) {
    const key = `${record.childCode}|${record.parentCode}`;
    recordByKey.set(key, record);

    let children = childrenMap.get(record.parentCode);
    if (!children) {
      children = [];
      childrenMap.set(record.parentCode, children);
    }
    children.push(record);
  }

  // diffList: 全BomRecordを diffType で登録（unchanged なし）
  const diffList: BomDiff[] = bomRecords.map((record) => ({
    diffType,
    parentCode: record.parentCode,
    childCode: record.childCode,
    childItem: resolveItem(record.childCode),
    ...(diffType === 'removed'
      ? { oldQuantity: record.quantity, oldUnit: record.unit, oldYield: record.yield }
      : { newQuantity: record.quantity, newUnit: record.unit, newYield: record.yield }),
  }));

  diffList.sort((a, b) => a.childCode.localeCompare(b.childCode));

  /**
   * ノードを再帰的に構築する（循環参照を ancestors で検出）
   */
  function buildNode(
    code: string,
    parentCode: string | null,
    ancestors: Set<string>,
  ): DiffBomNode {
    let quantity = 1;
    let unit = '';
    let yieldVal = 1.0;

    if (parentCode !== null) {
      const record = recordByKey.get(`${code}|${parentCode}`);
      if (record) {
        quantity = record.quantity;
        unit = record.unit;
        yieldVal = record.yield;
      }
    }

    const children: DiffBomNode[] = [];
    const childRecords = childrenMap.get(code) ?? [];
    const newAncestors = new Set(ancestors);
    newAncestors.add(code);

    for (const childRecord of childRecords) {
      if (newAncestors.has(childRecord.childCode)) {
        console.warn(
          `[bomDiffBuilder] 循環参照を検出: ${childRecord.childCode} は祖先 [${[...newAncestors].join(' → ')}] に既に存在します`,
        );
        children.push({
          item: resolveItem(childRecord.childCode),
          diffType,
          quantity: childRecord.quantity,
          unit: childRecord.unit,
          yield: childRecord.yield,
          children: [],
        });
        continue;
      }
      children.push(buildNode(childRecord.childCode, code, newAncestors));
    }

    return { item: resolveItem(code), diffType, quantity, unit, yield: yieldVal, children };
  }

  const diffTree = buildNode(targetCode, null, new Set([targetCode]));
  const count = bomRecords.length;

  return {
    targetCode,
    totalDiffs: count,
    addedCount: diffType === 'added' ? count : 0,
    removedCount: diffType === 'removed' ? count : 0,
    modifiedCount: 0,
    movedCount: 0,
    diffTree,
    diffList,
  };
}

/**
 * 旧BOMと新BOMを比較して BomCompareResult を返す。
 *
 * - ハッシュマップ方式により O(n) の計算量で処理する。
 * - 循環参照を検出した場合は console.warn で警告を出し、
 *   そのノードの children を空にして処理を打ち切る。
 * - 品目マスタに存在しないコードは name:'未登録品目' / type:'Etc' として扱う。
 * - targetCode が旧BOM・新BOMの両方に存在しない場合は null を返す。
 * - 片方にのみ存在する場合は存在する方を基準にツリーを構築し、
 *   全ノードを added または removed として扱う。
 *
 * @param targetCode 比較対象のルート品目コード
 * @param input      旧BOM・新BOMのアイテムとレコード
 * @returns          比較結果。targetCode が両方に存在しない場合は null。
 */
export function compareBom(
  targetCode: string,
  input: CompareInput,
): BomCompareResult | null {
  const { oldItems, oldBomRecords, newItems, newBomRecords } = input;

  // ---- 品目マスタのハッシュマップ構築 ----
  const oldItemMap = new Map<string, Item>();
  for (const item of oldItems) oldItemMap.set(item.code, item);

  const newItemMap = new Map<string, Item>();
  for (const item of newItems) newItemMap.set(item.code, item);

  const existsInOld = oldItemMap.has(targetCode);
  const existsInNew = newItemMap.has(targetCode);

  if (!existsInOld && !existsInNew) return null;

  /** 新BOM優先・なければ旧BOM・それもなければ未登録品目 */
  const resolveItem = (code: string): Item =>
    newItemMap.get(code) ?? oldItemMap.get(code) ?? makeUnknownItem(code);

  // ---- 片方にのみ存在する場合のショートカット ----
  if (!existsInOld) {
    return buildAllSameDiff(targetCode, 'added', newBomRecords, newItemMap, oldItemMap);
  }
  if (!existsInNew) {
    return buildAllSameDiff(targetCode, 'removed', oldBomRecords, oldItemMap, newItemMap);
  }

  // ---- BOMレコードのハッシュマップ構築 ----

  /** 旧BOM: `${childCode}|${parentCode}` → BomRecord */
  const oldByKey = new Map<string, BomRecord>();
  /** 旧BOM: childCode → Set<parentCode> */
  const oldByChild = new Map<string, Set<string>>();
  /** 旧BOM: parentCode → BomRecord[] */
  const oldChildrenMap = new Map<string, BomRecord[]>();

  for (const record of oldBomRecords) {
    oldByKey.set(`${record.childCode}|${record.parentCode}`, record);

    let parents = oldByChild.get(record.childCode);
    if (!parents) {
      parents = new Set();
      oldByChild.set(record.childCode, parents);
    }
    parents.add(record.parentCode);

    let children = oldChildrenMap.get(record.parentCode);
    if (!children) {
      children = [];
      oldChildrenMap.set(record.parentCode, children);
    }
    children.push(record);
  }

  /** 新BOM: `${childCode}|${parentCode}` → BomRecord */
  const newByKey = new Map<string, BomRecord>();
  /** 新BOM: childCode → Set<parentCode> */
  const newByChild = new Map<string, Set<string>>();
  /** 新BOM: parentCode → BomRecord[] */
  const newChildrenMap = new Map<string, BomRecord[]>();

  for (const record of newBomRecords) {
    newByKey.set(`${record.childCode}|${record.parentCode}`, record);

    let parents = newByChild.get(record.childCode);
    if (!parents) {
      parents = new Set();
      newByChild.set(record.childCode, parents);
    }
    parents.add(record.parentCode);

    let children = newChildrenMap.get(record.parentCode);
    if (!children) {
      children = [];
      newChildrenMap.set(record.parentCode, children);
    }
    children.push(record);
  }

  // ---- 差分検出 ----

  /**
   * ツリー構築用マップ:
   * - newPositionDiffs: 新BOM上の位置 (`${childCode}|${newParentCode}`) → RecordDiff
   *   added / unchanged / modified / moved が対象
   * - removedByOldParent: 旧BOMの親コード → RecordDiff[]
   *   removed のみが対象（ツリーの末尾に挿入するため）
   */
  const newPositionDiffs = new Map<string, RecordDiff>();
  const removedByOldParent = new Map<string, RecordDiff[]>();

  /** 全差分（カウント・diffList 構築用） */
  const allDiffs: RecordDiff[] = [];

  const allChildCodes = new Set([...oldByChild.keys(), ...newByChild.keys()]);

  for (const childCode of allChildCodes) {
    const oldParents = oldByChild.get(childCode) ?? new Set<string>();
    const newParents = newByChild.get(childCode) ?? new Set<string>();

    const matchedParents: string[] = [];
    const onlyOldParents: string[] = [];
    const onlyNewParents: string[] = [];

    for (const p of oldParents) {
      if (newParents.has(p)) matchedParents.push(p);
      else onlyOldParents.push(p);
    }
    for (const p of newParents) {
      if (!oldParents.has(p)) onlyNewParents.push(p);
    }

    // 同じ childCode・同じ parentCode → modified または unchanged
    for (const parentCode of matchedParents) {
      const oldRecord = oldByKey.get(`${childCode}|${parentCode}`)!;
      const newRecord = newByKey.get(`${childCode}|${parentCode}`)!;

      const isModified =
        oldRecord.quantity !== newRecord.quantity ||
        oldRecord.unit !== newRecord.unit ||
        oldRecord.yield !== newRecord.yield;

      const diff: RecordDiff = {
        diffType: isModified ? 'modified' : 'unchanged',
        childCode,
        parentCode,
        oldRecord: isModified ? oldRecord : undefined,
        newRecord,
      };

      allDiffs.push(diff);
      newPositionDiffs.set(`${childCode}|${parentCode}`, diff);
    }

    // moved の検出（最優先）:
    // 旧BOMにのみある parentCode と新BOMにのみある parentCode を先頭から順にペアリング
    const pairedOld = new Set<string>();
    const pairedNew = new Set<string>();
    const pairCount = Math.min(onlyOldParents.length, onlyNewParents.length);

    for (let i = 0; i < pairCount; i++) {
      const oldParent = onlyOldParents[i];
      const newParent = onlyNewParents[i];
      pairedOld.add(oldParent);
      pairedNew.add(newParent);

      const oldRecord = oldByKey.get(`${childCode}|${oldParent}`)!;
      const newRecord = newByKey.get(`${childCode}|${newParent}`)!;

      const diff: RecordDiff = {
        diffType: 'moved',
        childCode,
        parentCode: newParent,
        oldParentCode: oldParent,
        newParentCode: newParent,
        oldRecord,
        newRecord,
      };

      allDiffs.push(diff);
      newPositionDiffs.set(`${childCode}|${newParent}`, diff);
    }

    // ペアリングされなかった旧BOMの親 → removed
    for (const parentCode of onlyOldParents) {
      if (pairedOld.has(parentCode)) continue;

      const oldRecord = oldByKey.get(`${childCode}|${parentCode}`)!;
      const diff: RecordDiff = {
        diffType: 'removed',
        childCode,
        parentCode,
        oldRecord,
      };

      allDiffs.push(diff);

      let list = removedByOldParent.get(parentCode);
      if (!list) {
        list = [];
        removedByOldParent.set(parentCode, list);
      }
      list.push(diff);
    }

    // ペアリングされなかった新BOMの親 → added
    for (const parentCode of onlyNewParents) {
      if (pairedNew.has(parentCode)) continue;

      const newRecord = newByKey.get(`${childCode}|${parentCode}`)!;
      const diff: RecordDiff = {
        diffType: 'added',
        childCode,
        parentCode,
        newRecord,
      };

      allDiffs.push(diff);
      newPositionDiffs.set(`${childCode}|${parentCode}`, diff);
    }
  }

  // ---- diffTree 構築 ----

  /**
   * 新BOMのツリーをベースに DiffBomNode を再帰構築する。
   * 削除されたノードは親ノードの children の末尾に追加する。
   */
  function buildNewDiffNode(
    code: string,
    parentCode: string | null,
    ancestors: Set<string>,
  ): DiffBomNode {
    let diffType: DiffType = 'unchanged';
    let quantity = 1;
    let unit = '';
    let yieldVal = 1.0;
    let oldQuantity: number | undefined;
    let oldUnit: string | undefined;
    let oldYield: number | undefined;
    let oldParentCode: string | undefined;

    if (parentCode !== null) {
      const diff = newPositionDiffs.get(`${code}|${parentCode}`);
      if (diff) {
        diffType = diff.diffType;
        if (diff.newRecord) {
          quantity = diff.newRecord.quantity;
          unit = diff.newRecord.unit;
          yieldVal = diff.newRecord.yield;
        }
        if (diff.diffType === 'modified' && diff.oldRecord) {
          oldQuantity = diff.oldRecord.quantity;
          oldUnit = diff.oldRecord.unit;
          oldYield = diff.oldRecord.yield;
        }
        if (diff.diffType === 'moved') {
          oldParentCode = diff.oldParentCode;
        }
      }
    }

    const children: DiffBomNode[] = [];
    const newChildren = newChildrenMap.get(code) ?? [];
    const newAncestors = new Set(ancestors);
    newAncestors.add(code);

    for (const childRecord of newChildren) {
      if (newAncestors.has(childRecord.childCode)) {
        console.warn(
          `[bomDiffBuilder] 循環参照を検出: ${childRecord.childCode} は祖先 [${[...newAncestors].join(' → ')}] に既に存在します`,
        );
        const cycleDiff = newPositionDiffs.get(`${childRecord.childCode}|${code}`);
        children.push({
          item: resolveItem(childRecord.childCode),
          diffType: cycleDiff?.diffType ?? 'unchanged',
          quantity: childRecord.quantity,
          unit: childRecord.unit,
          yield: childRecord.yield,
          children: [],
        });
        continue;
      }
      children.push(buildNewDiffNode(childRecord.childCode, code, newAncestors));
    }

    // 削除されたノードを末尾に追加
    const removedChildren = removedByOldParent.get(code) ?? [];
    for (const removedDiff of removedChildren) {
      children.push(buildRemovedDiffNode(removedDiff.childCode, code, newAncestors));
    }

    return {
      item: resolveItem(code),
      diffType,
      quantity,
      unit,
      yield: yieldVal,
      oldQuantity,
      oldUnit,
      oldYield,
      oldParentCode,
      children,
    };
  }

  /**
   * 旧BOMから削除されたノードを DiffBomNode として再帰構築する。
   * 削除されたノードの subtree も全て 'removed' として扱う。
   */
  function buildRemovedDiffNode(
    code: string,
    parentCode: string,
    ancestors: Set<string>,
  ): DiffBomNode {
    const oldRecord = oldByKey.get(`${code}|${parentCode}`);
    const quantity = oldRecord?.quantity ?? 0;
    const unit = oldRecord?.unit ?? '';
    const yieldVal = oldRecord?.yield ?? 1.0;

    const children: DiffBomNode[] = [];
    const oldChildren = oldChildrenMap.get(code) ?? [];
    const newAncestors = new Set(ancestors);
    newAncestors.add(code);

    for (const childRecord of oldChildren) {
      if (newAncestors.has(childRecord.childCode)) {
        console.warn(
          `[bomDiffBuilder] 循環参照を検出（削除ノード）: ${childRecord.childCode} は祖先 [${[...newAncestors].join(' → ')}] に既に存在します`,
        );
        children.push({
          item: resolveItem(childRecord.childCode),
          diffType: 'removed',
          quantity: childRecord.quantity,
          unit: childRecord.unit,
          yield: childRecord.yield,
          children: [],
        });
        continue;
      }
      children.push(buildRemovedDiffNode(childRecord.childCode, code, newAncestors));
    }

    return {
      item: resolveItem(code),
      diffType: 'removed',
      quantity,
      unit,
      yield: yieldVal,
      children,
    };
  }

  const diffTree = buildNewDiffNode(targetCode, null, new Set([targetCode]));

  // ---- diffList 構築 ----

  const diffOrderMap: Record<DiffType, number> = {
    removed: 0,
    added: 1,
    moved: 2,
    modified: 3,
    unchanged: 4,
  };

  const diffList: BomDiff[] = allDiffs
    .filter((d) => d.diffType !== 'unchanged')
    .map((diff): BomDiff => ({
      diffType: diff.diffType,
      parentCode: diff.parentCode,
      childCode: diff.childCode,
      childItem: resolveItem(diff.childCode),
      oldQuantity: diff.oldRecord?.quantity,
      oldUnit: diff.oldRecord?.unit,
      oldYield: diff.oldRecord?.yield,
      newQuantity: diff.newRecord?.quantity,
      newUnit: diff.newRecord?.unit,
      newYield: diff.newRecord?.yield,
      oldParentCode: diff.diffType === 'moved' ? diff.oldParentCode : undefined,
      newParentCode: diff.diffType === 'moved' ? diff.newParentCode : undefined,
    }))
    .sort((a, b) => {
      const orderDiff = diffOrderMap[a.diffType] - diffOrderMap[b.diffType];
      if (orderDiff !== 0) return orderDiff;
      return a.childCode.localeCompare(b.childCode);
    });

  // ---- カウント ----
  const addedCount = allDiffs.filter((d) => d.diffType === 'added').length;
  const removedCount = allDiffs.filter((d) => d.diffType === 'removed').length;
  const modifiedCount = allDiffs.filter((d) => d.diffType === 'modified').length;
  const movedCount = allDiffs.filter((d) => d.diffType === 'moved').length;
  const totalDiffs = addedCount + removedCount + modifiedCount + movedCount;

  return {
    targetCode,
    totalDiffs,
    addedCount,
    removedCount,
    modifiedCount,
    movedCount,
    diffTree,
    diffList,
  };
}
