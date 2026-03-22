import type { Item, BomRecord, BomNode, ItemType } from '../types';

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
 * 指定した品目コードをルートとする BOM ツリーを構築する。
 *
 * - ハッシュマップ方式により O(n) の計算量で処理する。
 * - 循環参照を検出した場合は console.warn で警告を出し、
 *   そのノードの children を空にして処理を打ち切る。
 * - 品目マスタに存在しないコードは name:'未登録品目' / type:'Etc' として扱う。
 *
 * @param rootCode  ルートにする品目コード
 * @param items     品目マスタの全レコード
 * @param bomRecords M-BOM の全フラットレコード
 * @returns ツリーのルートノード。rootCode が品目マスタに存在しない場合は null。
 */
export function buildBomTree(
  rootCode: string,
  items: Item[],
  bomRecords: BomRecord[],
): BomNode | null {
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

  // ルート品目が品目マスタに存在しない場合は null を返す
  if (!itemMap.has(rootCode)) return null;

  // ---- 再帰的ツリー構築 ----

  /**
   * @param code      構築対象の品目コード
   * @param quantity  親から見た使用数量
   * @param unit      使用数量の単位
   * @param yieldVal  歩留
   * @param ancestors ルートから現在ノードまでのコード集合（循環参照検出用）
   */
  function buildNode(
    code: string,
    quantity: number,
    unit: string,
    yieldVal: number,
    ancestors: Set<string>,
  ): BomNode {
    const item = itemMap.get(code) ?? makeUnknownItem(code);
    const childRecords = childrenMap.get(code) ?? [];
    const children: BomNode[] = [];

    for (const record of childRecords) {
      if (ancestors.has(record.childCode)) {
        // 循環参照を検出 → children を空にして処理を止める
        console.warn(
          `[bomBuilder] 循環参照を検出: ${record.childCode} は祖先 [${[...ancestors].join(' → ')}] に既に存在します`,
        );
        const cycleItem = itemMap.get(record.childCode) ?? makeUnknownItem(record.childCode);
        children.push({
          item: cycleItem,
          quantity: record.quantity,
          unit: record.unit,
          yield: record.yield,
          children: [],
        });
        continue;
      }

      const newAncestors = new Set(ancestors);
      newAncestors.add(record.childCode);
      children.push(
        buildNode(record.childCode, record.quantity, record.unit, record.yield, newAncestors),
      );
    }

    return { item, quantity, unit, yield: yieldVal, children };
  }

  return buildNode(rootCode, 1, '', 1.0, new Set([rootCode]));
}
