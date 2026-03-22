import { describe, it, expect, vi } from 'vitest';
import type { Item, BomRecord } from '../types';
import { buildBomTree } from './bomBuilder';

// ============================
// テスト用フィクスチャ
// ============================

/**
 * 3階層ツリー:
 *   FG-001
 *   └─ WIP-001 (×1)
 *      └─ WIP-002 共通 (×2)
 *         └─ RAW-001 (×5, 歩留1.05)
 *
 * FG-002
 * └─ WIP-002 共通 (×3)
 *    └─ RAW-001 (×5, 歩留1.05)
 */
const ITEMS: Item[] = [
  { id: '1', code: 'FG-001', name: '完成品A', type: 'FG' },
  { id: '2', code: 'FG-002', name: '完成品B', type: 'FG' },
  { id: '3', code: 'WIP-001', name: '半製品A',       type: 'WIP' },
  { id: '4', code: 'WIP-002', name: '半製品B（共通）', type: 'WIP' },
  { id: '5', code: 'RAW-001', name: '原材料A',       type: 'RAW' },
];

const BOM: BomRecord[] = [
  { id: 'B001', parentCode: 'FG-001',  childCode: 'WIP-001', quantity: 1, unit: '個', yield: 1.0 },
  { id: 'B002', parentCode: 'WIP-001', childCode: 'WIP-002', quantity: 2, unit: '個', yield: 1.0 },
  { id: 'B003', parentCode: 'WIP-002', childCode: 'RAW-001', quantity: 5, unit: 'kg', yield: 1.05 },
  { id: 'B004', parentCode: 'FG-002',  childCode: 'WIP-002', quantity: 3, unit: '個', yield: 1.0 },
];

// ============================
// テストスイート
// ============================

describe('buildBomTree', () => {
  // ---------- 正常系 ----------

  it('正常系: 3階層のBOMが正しくツリー構築されること', () => {
    const tree = buildBomTree('FG-001', ITEMS, BOM);

    expect(tree).not.toBeNull();
    expect(tree!.item.code).toBe('FG-001');

    // 第1階層
    expect(tree!.children).toHaveLength(1);
    const wip1 = tree!.children[0];
    expect(wip1.item.code).toBe('WIP-001');
    expect(wip1.quantity).toBe(1);

    // 第2階層
    expect(wip1.children).toHaveLength(1);
    const wip2 = wip1.children[0];
    expect(wip2.item.code).toBe('WIP-002');
    expect(wip2.quantity).toBe(2);

    // 第3階層（葉）
    expect(wip2.children).toHaveLength(1);
    const raw1 = wip2.children[0];
    expect(raw1.item.code).toBe('RAW-001');
    expect(raw1.quantity).toBe(5);
    expect(raw1.yield).toBe(1.05);
    expect(raw1.children).toHaveLength(0);
  });

  it('正常系: 共通WIPが複数の親から参照されても正しく独立して展開されること', () => {
    const treeA = buildBomTree('FG-001', ITEMS, BOM);
    const treeB = buildBomTree('FG-002', ITEMS, BOM);

    // FG-001 側: WIP-001 → WIP-002（共通）が展開される
    const wip2viaA = treeA!.children[0].children[0];
    expect(wip2viaA.item.code).toBe('WIP-002');
    expect(wip2viaA.quantity).toBe(2);
    expect(wip2viaA.children[0].item.code).toBe('RAW-001');

    // FG-002 側: WIP-002（共通）が直接の子として展開される
    expect(treeB!.children).toHaveLength(1);
    const wip2viaB = treeB!.children[0];
    expect(wip2viaB.item.code).toBe('WIP-002');
    expect(wip2viaB.quantity).toBe(3); // FG-002 側の quantity
    expect(wip2viaB.children[0].item.code).toBe('RAW-001');
  });

  // ---------- 異常系 ----------

  it('異常系: 存在しない rootCode を渡したとき null が返ること', () => {
    const result = buildBomTree('NONEXISTENT', ITEMS, BOM);
    expect(result).toBeNull();
  });

  it('異常系: 循環参照（A→B→A）が含まれても無限ループにならないこと', () => {
    const circularItems: Item[] = [
      { id: '1', code: 'A', name: '品目A', type: 'WIP' },
      { id: '2', code: 'B', name: '品目B', type: 'WIP' },
    ];
    const circularBom: BomRecord[] = [
      { id: 'C1', parentCode: 'A', childCode: 'B', quantity: 1, unit: '個', yield: 1.0 },
      { id: 'C2', parentCode: 'B', childCode: 'A', quantity: 1, unit: '個', yield: 1.0 },
    ];

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = buildBomTree('A', circularItems, circularBom);

    // ツリーが返されること（クラッシュしないこと）
    expect(result).not.toBeNull();
    // A → B まで展開される
    expect(result!.children[0].item.code).toBe('B');
    // B → A は循環参照として検出され children が空になること
    const cycleNode = result!.children[0].children[0];
    expect(cycleNode.item.code).toBe('A');
    expect(cycleNode.children).toHaveLength(0);
    // warn が呼ばれていること
    expect(warnSpy).toHaveBeenCalledOnce();

    warnSpy.mockRestore();
  });

  it('異常系: 品目マスタに存在しないコードが "未登録品目" として表示されること', () => {
    const bomWithUnknown: BomRecord[] = [
      ...BOM,
      { id: 'B999', parentCode: 'FG-001', childCode: 'UNKNOWN-001', quantity: 1, unit: '個', yield: 1.0 },
    ];

    const tree = buildBomTree('FG-001', ITEMS, bomWithUnknown);
    const unknown = tree!.children.find((c) => c.item.code === 'UNKNOWN-001');

    expect(unknown).toBeDefined();
    expect(unknown!.item.name).toBe('未登録品目');
    expect(unknown!.item.type).toBe('Etc');
  });
});
