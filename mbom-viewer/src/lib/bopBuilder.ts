import type {
  Item,
  ItemType,
  BomRecord,
  Process,
  ProcessType,
  BopRecord,
  BopProcess,
  BopNode,
  ResolvedResource,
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

/** 工程マスタに存在しないコードを表すダミー工程を生成する */
function makeUnknownProcess(code: string): Process {
  return {
    id: `unknown-${code}`,
    code,
    name: '未登録工程',
    type: 'Etc' as ProcessType,
  };
}

/**
 * 指定した品目コードをルートとする BOP ツリーを構築する。
 *
 * - M-BOM の親子構造（BomRecord）を使って WIP の階層を構築する。
 *   BOP はWIPに工程を紐づけるため、階層構造はM-BOMと同じ。
 * - 各 WIP ノードに対して bopRecords から該当する工程を取得し
 *   sequence 昇順で BopProcess[] を構築する。
 * - ハッシュマップ方式により O(n) の計算量で処理する。
 * - 循環参照を検出した場合は console.warn で警告を出し、
 *   そのノードの children を空にして処理を打ち切る。
 * - 品目マスタに存在しないコードは name:'未登録品目' / type:'Etc' として扱う。
 * - 工程が1件も紐づかない WIP は processes:[] / totalLeadTime:0 として処理する。
 *
 * @param rootCode    ルートにする品目コード
 * @param items       品目マスタの全レコード
 * @param bomRecords  M-BOM の全フラットレコード（階層構築に使用）
 * @param bopRecords  BOP の全フラットレコード（工程紐づけに使用）
 * @param processes   工程マスタの全レコード
 * @param resourceMap 工程コード → ResolvedResource[] のマップ（省略可能）
 *                    渡された場合は各 BopProcess の resources に設定する
 * @returns ツリーのルートノード。rootCode が品目マスタに存在しない場合は null。
 */
export function buildBopTree(
  rootCode: string,
  items: Item[],
  bomRecords: BomRecord[],
  bopRecords: BopRecord[],
  processes: Process[],
  resourceMap?: Map<string, ResolvedResource[]>,
): BopNode | null {
  // ---- ハッシュマップ構築 ----

  /** 品目コード → Item のマップ */
  const itemMap = new Map<string, Item>();
  for (const item of items) {
    itemMap.set(item.code, item);
  }

  /** 親コード → 子 BomRecord[] のマップ */
  const childrenMap = new Map<string, BomRecord[]>();
  for (const record of bomRecords) {
    const siblings = childrenMap.get(record.parentCode);
    if (siblings) {
      siblings.push(record);
    } else {
      childrenMap.set(record.parentCode, [record]);
    }
  }

  /** 品目コード → BopRecord[] のマップ */
  const bopMap = new Map<string, BopRecord[]>();
  for (const record of bopRecords) {
    const list = bopMap.get(record.itemCode);
    if (list) {
      list.push(record);
    } else {
      bopMap.set(record.itemCode, [record]);
    }
  }

  /** 工程コード → Process のマップ */
  const processMap = new Map<string, Process>();
  for (const process of processes) {
    processMap.set(process.code, process);
  }

  // ルート品目が品目マスタに存在しない場合は null を返す
  if (!itemMap.has(rootCode)) return null;

  // ---- 再帰的ツリー構築 ----

  /**
   * @param code      構築対象の品目コード
   * @param ancestors ルートから現在ノードまでのコード集合（循環参照検出用）
   */
  function buildNode(code: string, ancestors: Set<string>): BopNode {
    const item = itemMap.get(code) ?? makeUnknownItem(code);

    // --- 工程一覧の構築（sequence 昇順） ---
    const rawBops = bopMap.get(code) ?? [];
    const bopProcesses: BopProcess[] = rawBops
      .map((bop) => {
        const process = processMap.get(bop.processCode) ?? makeUnknownProcess(bop.processCode);
        const leadTimeInDays =
          bop.leadTimeUnit === 'hour' ? bop.leadTime / 8 : bop.leadTime;
        const resources = resourceMap?.get(bop.processCode) ?? [];
        return {
          process,
          sequence: bop.sequence,
          leadTime: bop.leadTime,
          leadTimeUnit: bop.leadTimeUnit,
          leadTimeInDays,
          resources,
        };
      })
      .sort((a, b) => a.sequence - b.sequence);

    // totalLeadTime: 工程の leadTimeInDays の合計（小数点2位に丸め）
    const rawTotal = bopProcesses.reduce((sum, p) => sum + p.leadTimeInDays, 0);
    const totalLeadTime = Math.round(rawTotal * 100) / 100;

    // --- WIP 子ノードの構築 ---
    const childRecords = childrenMap.get(code) ?? [];
    const children: BopNode[] = [];

    for (const record of childRecords) {
      // WIP 品目のみを BopNode の子として含める
      const childItem = itemMap.get(record.childCode);
      if (!childItem || childItem.type !== 'WIP') continue;

      if (ancestors.has(record.childCode)) {
        // 循環参照を検出 → children を空にして処理を打ち切る
        console.warn(
          `[bopBuilder] 循環参照を検出: ${record.childCode} は祖先 [${[...ancestors].join(' → ')}] に既に存在します`,
        );
        children.push({
          item: childItem,
          processes: [],
          totalLeadTime: 0,
          cumulativeLeadTime: 0,
          children: [],
        });
        continue;
      }

      const newAncestors = new Set(ancestors);
      newAncestors.add(record.childCode);
      children.push(buildNode(record.childCode, newAncestors));
    }

    // cumulativeLeadTime: totalLeadTime + 子ノードの cumulativeLeadTime の最大値
    const maxChildCumLT =
      children.length > 0 ? Math.max(...children.map((c) => c.cumulativeLeadTime)) : 0;
    const cumulativeLeadTime = Math.round((totalLeadTime + maxChildCumLT) * 100) / 100;

    return { item, processes: bopProcesses, totalLeadTime, cumulativeLeadTime, children };
  }

  return buildNode(rootCode, new Set([rootCode]));
}
