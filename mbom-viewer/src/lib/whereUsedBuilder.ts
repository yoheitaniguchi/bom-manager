import type { Item, BomRecord, WhereUsedNode, WhereUsedResult } from '../types';

/**
 * 指定した品目コードがどこで使われているかをツリー形式で返す（Where-Used 分析）。
 *
 * - 逆引きマップ（子コード → 親レコード[]）をハッシュマップで O(n) 構築する。
 * - targetCode から上位方向に再帰的にたどり WhereUsedNode ツリーを構築する。
 * - FG に到達したら再帰を終了する（FG より上位は存在しない）。
 * - 循環参照を検出した場合は console.warn で警告を出し、
 *   そのノードの parents を空にして処理を打ち切る。
 *
 * @param targetCode  Where-Used を調べたい品目コード
 * @param items       品目マスタの全レコード
 * @param bomRecords  M-BOM の全フラットレコード
 * @returns WhereUsedResult。targetCode が品目マスタに存在しない場合または FG の場合は null。
 */
export function buildWhereUsedTree(
  targetCode: string,
  items: Item[],
  bomRecords: BomRecord[],
): WhereUsedResult | null {
  // ---- ハッシュマップ構築 ----

  /** 品目コード → Item のマップ */
  const itemMap = new Map<string, Item>();
  for (const item of items) {
    itemMap.set(item.code, item);
  }

  const targetItem = itemMap.get(targetCode);

  // 品目マスタに存在しない場合は null
  if (!targetItem) return null;

  // FG は逆引き対象外
  if (targetItem.type === 'FG') return null;

  /**
   * 逆引きマップ: childCode → 親 BomRecord[]
   * 「この品目コードを子として持つ BOM レコード一覧」
   */
  const parentMap = new Map<string, BomRecord[]>();
  for (const record of bomRecords) {
    const existing = parentMap.get(record.childCode);
    if (existing) {
      existing.push(record);
    } else {
      parentMap.set(record.childCode, [record]);
    }
  }

  /** ツリー全体で登場したユニークな親品目コードを収集する */
  const uniqueParentCodes = new Set<string>();

  // ---- 再帰的 Where-Used ツリー構築 ----

  /**
   * @param code      上位をたどる起点となる品目コード
   * @param ancestors 対象コードから現在ノードまでのコード集合（循環参照検出用）
   * @returns         このコードを使用している親ノードの配列
   */
  function buildNodes(code: string, ancestors: Set<string>): WhereUsedNode[] {
    const parentRecords = parentMap.get(code) ?? [];
    const result: WhereUsedNode[] = [];

    for (const record of parentRecords) {
      const parentCode = record.parentCode;
      const parentItem = itemMap.get(parentCode);

      // 品目マスタに存在しない親はスキップ
      if (!parentItem) continue;

      uniqueParentCodes.add(parentCode);

      // 循環参照を検出 → parents を空にして打ち切る
      if (ancestors.has(parentCode)) {
        console.warn(
          `[whereUsedBuilder] 循環参照を検出: ${parentCode} は祖先 [${[...ancestors].join(' → ')}] に既に存在します`,
        );
        result.push({
          item: parentItem,
          quantity: record.quantity,
          unit: record.unit,
          yield: record.yield,
          parents: [],
        });
        continue;
      }

      // FG に到達 → これ以上上位はないので再帰終了
      if (parentItem.type === 'FG') {
        result.push({
          item: parentItem,
          quantity: record.quantity,
          unit: record.unit,
          yield: record.yield,
          parents: [],
        });
        continue;
      }

      // 上位に向けて再帰
      const newAncestors = new Set(ancestors);
      newAncestors.add(parentCode);

      result.push({
        item: parentItem,
        quantity: record.quantity,
        unit: record.unit,
        yield: record.yield,
        parents: buildNodes(parentCode, newAncestors),
      });
    }

    return result;
  }

  const usages = buildNodes(targetCode, new Set([targetCode]));

  return {
    targetItem,
    usages,
    totalUsageCount: uniqueParentCodes.size,
  };
}
