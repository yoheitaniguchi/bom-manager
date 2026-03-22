import { describe, it, expect, vi } from 'vitest';
import type { Item, BomRecord } from '../types';
import { buildWhereUsedTree } from './whereUsedBuilder';

// ============================
// テスト用フィクスチャ
// ============================
//
// 構成イメージ:
//
//   FG-001            FG-002
//     └─ WIP-001        └─ WIP-002
//          ├─ RAW-001 ◄──────┘   (RAW-001 は WIP-001 と WIP-002 の両方から使用)
//          └─ RAW-002            (RAW-002 は WIP-001 のみから使用)

const ITEMS: Item[] = [
  { id: '1', code: 'FG-001',  name: '完成品A',         type: 'FG'  },
  { id: '2', code: 'FG-002',  name: '完成品B',         type: 'FG'  },
  { id: '3', code: 'WIP-001', name: '半製品A',         type: 'WIP' },
  { id: '4', code: 'WIP-002', name: '半製品B',         type: 'WIP' },
  { id: '5', code: 'RAW-001', name: '原材料A（共通）', type: 'RAW' },
  { id: '6', code: 'RAW-002', name: '原材料B（単独）', type: 'RAW' },
];

const BOM: BomRecord[] = [
  { id: 'B001', parentCode: 'FG-001',  childCode: 'WIP-001', quantity: 1, unit: '個', yield: 1.0  },
  { id: 'B002', parentCode: 'FG-002',  childCode: 'WIP-002', quantity: 2, unit: '個', yield: 1.0  },
  { id: 'B003', parentCode: 'WIP-001', childCode: 'RAW-001', quantity: 5, unit: 'kg',  yield: 1.05 },
  { id: 'B004', parentCode: 'WIP-002', childCode: 'RAW-001', quantity: 3, unit: 'kg',  yield: 1.0  },
  { id: 'B005', parentCode: 'WIP-001', childCode: 'RAW-002', quantity: 2, unit: '個', yield: 1.0  },
];

// ============================
// テストスイート
// ============================

describe('buildWhereUsedTree', () => {
  // ---------- 正常系 ----------

  it('正常系: RAWが1つのWIPから使われている場合に正しくツリーが返ること', () => {
    const result = buildWhereUsedTree('RAW-002', ITEMS, BOM);

    expect(result).not.toBeNull();
    expect(result!.targetItem.code).toBe('RAW-002');
    // 直接の親は WIP-001 のみ
    expect(result!.usages).toHaveLength(1);
    const usage = result!.usages[0];
    expect(usage.item.code).toBe('WIP-001');
    expect(usage.quantity).toBe(2);
    expect(usage.unit).toBe('個');
    // WIP-001 の上位は FG-001（FG なので parents = []）
    expect(usage.parents).toHaveLength(1);
    expect(usage.parents[0].item.code).toBe('FG-001');
    expect(usage.parents[0].parents).toHaveLength(0);
  });

  it('正常系: RAWが複数のWIPから使われている場合に全経路が返ること', () => {
    const result = buildWhereUsedTree('RAW-001', ITEMS, BOM);

    expect(result).not.toBeNull();
    // 直接の親は WIP-001 と WIP-002 の2件
    expect(result!.usages).toHaveLength(2);

    const codes = result!.usages.map((u) => u.item.code).sort();
    expect(codes).toEqual(['WIP-001', 'WIP-002']);

    // WIP-001 経路: yield 1.05
    const viaWip1 = result!.usages.find((u) => u.item.code === 'WIP-001')!;
    expect(viaWip1.yield).toBe(1.05);
    expect(viaWip1.parents[0].item.code).toBe('FG-001');

    // WIP-002 経路: qty 3、FG-002 に到達
    const viaWip2 = result!.usages.find((u) => u.item.code === 'WIP-002')!;
    expect(viaWip2.quantity).toBe(3);
    expect(viaWip2.parents[0].item.code).toBe('FG-002');
  });

  it('正常系: WIPを検索したとき上位のFGまで正しくたどれること', () => {
    const result = buildWhereUsedTree('WIP-001', ITEMS, BOM);

    expect(result).not.toBeNull();
    expect(result!.targetItem.code).toBe('WIP-001');
    // 直接の親は FG-001
    expect(result!.usages).toHaveLength(1);
    expect(result!.usages[0].item.code).toBe('FG-001');
    expect(result!.usages[0].item.type).toBe('FG');
    // FG なので上位なし
    expect(result!.usages[0].parents).toHaveLength(0);
  });

  it('正常系: totalUsageCount がツリー全体のユニークな親品目コード数であること', () => {
    // RAW-001 の経路: WIP-001, FG-001, WIP-002, FG-002 = 4件
    const result = buildWhereUsedTree('RAW-001', ITEMS, BOM);
    expect(result!.totalUsageCount).toBe(4);

    // RAW-002 の経路: WIP-001, FG-001 = 2件
    const result2 = buildWhereUsedTree('RAW-002', ITEMS, BOM);
    expect(result2!.totalUsageCount).toBe(2);

    // WIP-001 の経路: FG-001 = 1件
    const result3 = buildWhereUsedTree('WIP-001', ITEMS, BOM);
    expect(result3!.totalUsageCount).toBe(1);
  });

  // ---------- 異常系 ----------

  it('異常系: 存在しないコードを渡したとき null が返ること', () => {
    const result = buildWhereUsedTree('NONEXISTENT', ITEMS, BOM);
    expect(result).toBeNull();
  });

  it('異常系: FGコードを渡したとき null が返ること', () => {
    const result = buildWhereUsedTree('FG-001', ITEMS, BOM);
    expect(result).toBeNull();
  });

  it('異常系: 循環参照（A→B→A）が含まれても無限ループにならないこと', () => {
    // BOM構成: WIP-A を親、WIP-B を子 AND WIP-B を親、WIP-A を子
    // つまり「WIP-A は WIP-B を使う」「WIP-B は WIP-A を使う」
    const circularItems: Item[] = [
      { id: '1', code: 'WIP-A', name: '品目A', type: 'WIP' },
      { id: '2', code: 'WIP-B', name: '品目B', type: 'WIP' },
    ];
    const circularBom: BomRecord[] = [
      { id: 'C1', parentCode: 'WIP-A', childCode: 'WIP-B', quantity: 1, unit: '個', yield: 1.0 },
      { id: 'C2', parentCode: 'WIP-B', childCode: 'WIP-A', quantity: 1, unit: '個', yield: 1.0 },
    ];

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    // WIP-A の Where-Used: 親は WIP-B → WIP-B の親は WIP-A（循環）
    const result = buildWhereUsedTree('WIP-A', circularItems, circularBom);

    expect(result).not.toBeNull();
    // WIP-B が直接の親として登場
    expect(result!.usages[0].item.code).toBe('WIP-B');
    // WIP-B の上位 WIP-A は循環参照として検出され parents が空になること
    expect(result!.usages[0].parents[0].item.code).toBe('WIP-A');
    expect(result!.usages[0].parents[0].parents).toHaveLength(0);
    // warn が呼ばれていること
    expect(warnSpy).toHaveBeenCalledOnce();

    warnSpy.mockRestore();
  });
});
