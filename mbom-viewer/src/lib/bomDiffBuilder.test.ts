import { describe, it, expect, vi } from 'vitest';
import type { Item, BomRecord, CompareInput, DiffBomNode } from '../types';
import { compareBom } from './bomDiffBuilder';

// ============================
// テスト用フィクスチャ
// ============================

/**
 * 基本ツリー構成:
 *   FG-001
 *   ├─ WIP-001 (×1個, yield 1.0)
 *   │  └─ RAW-001 (×5kg, yield 1.05)
 *   └─ WIP-002 (×2個, yield 1.0)
 *      └─ RAW-002 (×3個, yield 1.0)
 */
const BASE_ITEMS: Item[] = [
  { id: '1', code: 'FG-001', name: '完成品A', type: 'FG' },
  { id: '2', code: 'WIP-001', name: '半製品A', type: 'WIP' },
  { id: '3', code: 'WIP-002', name: '半製品B', type: 'WIP' },
  { id: '4', code: 'RAW-001', name: '原材料A', type: 'RAW' },
  { id: '5', code: 'RAW-002', name: '原材料B', type: 'RAW' },
];

const BASE_BOM: BomRecord[] = [
  { id: 'B1', parentCode: 'FG-001', childCode: 'WIP-001', quantity: 1, unit: '個', yield: 1.0 },
  { id: 'B2', parentCode: 'WIP-001', childCode: 'RAW-001', quantity: 5, unit: 'kg', yield: 1.05 },
  { id: 'B3', parentCode: 'FG-001', childCode: 'WIP-002', quantity: 2, unit: '個', yield: 1.0 },
  { id: 'B4', parentCode: 'WIP-002', childCode: 'RAW-002', quantity: 3, unit: '個', yield: 1.0 },
];

/** BASE_BOM と同一（変化なし） */
const UNCHANGED_INPUT: CompareInput = {
  oldItems: BASE_ITEMS,
  oldBomRecords: BASE_BOM,
  newItems: BASE_ITEMS,
  newBomRecords: BASE_BOM,
};

// ============================
// テストスイート
// ============================

describe('compareBom', () => {
  // -------------------- 正常系 --------------------

  it('正常系: 変化なしのBOMを比較したとき totalDiffs が 0 になること', () => {
    const result = compareBom('FG-001', UNCHANGED_INPUT);

    expect(result).not.toBeNull();
    expect(result!.totalDiffs).toBe(0);
    expect(result!.addedCount).toBe(0);
    expect(result!.removedCount).toBe(0);
    expect(result!.modifiedCount).toBe(0);
    expect(result!.movedCount).toBe(0);
  });

  it('正常系: 品目が追加されたとき addedCount が正しくカウントされること', () => {
    const newItems: Item[] = [
      ...BASE_ITEMS,
      { id: '6', code: 'RAW-003', name: '原材料C', type: 'RAW' },
    ];
    const newBom: BomRecord[] = [
      ...BASE_BOM,
      { id: 'B5', parentCode: 'WIP-001', childCode: 'RAW-003', quantity: 2, unit: '個', yield: 1.0 },
    ];

    const result = compareBom('FG-001', {
      oldItems: BASE_ITEMS,
      oldBomRecords: BASE_BOM,
      newItems,
      newBomRecords: newBom,
    });

    expect(result).not.toBeNull();
    expect(result!.addedCount).toBe(1);
    expect(result!.totalDiffs).toBe(1);
  });

  it('正常系: 品目が削除されたとき removedCount が正しくカウントされること', () => {
    // WIP-002 を親から切り離し、その子 RAW-002 のレコードも削除する
    const newBom: BomRecord[] = BASE_BOM.filter(
      (r) => r.childCode !== 'WIP-002' && r.parentCode !== 'WIP-002',
    );

    const result = compareBom('FG-001', {
      oldItems: BASE_ITEMS,
      oldBomRecords: BASE_BOM,
      newItems: BASE_ITEMS,
      newBomRecords: newBom,
    });

    expect(result).not.toBeNull();
    // WIP-002 と その子 RAW-002 が removed
    expect(result!.removedCount).toBe(2);
    expect(result!.totalDiffs).toBe(2);
  });

  it('正常系: quantity が変更されたとき modifiedCount がカウントされること', () => {
    const newBom: BomRecord[] = BASE_BOM.map((r) =>
      r.childCode === 'WIP-001' ? { ...r, quantity: 10 } : r,
    );

    const result = compareBom('FG-001', {
      oldItems: BASE_ITEMS,
      oldBomRecords: BASE_BOM,
      newItems: BASE_ITEMS,
      newBomRecords: newBom,
    });

    expect(result).not.toBeNull();
    expect(result!.modifiedCount).toBe(1);
    expect(result!.totalDiffs).toBe(1);

    const modifiedDiff = result!.diffList.find((d) => d.childCode === 'WIP-001');
    expect(modifiedDiff).toBeDefined();
    expect(modifiedDiff!.diffType).toBe('modified');
    expect(modifiedDiff!.oldQuantity).toBe(1);
    expect(modifiedDiff!.newQuantity).toBe(10);
  });

  it('正常系: yield が変更されたとき modifiedCount がカウントされること', () => {
    const newBom: BomRecord[] = BASE_BOM.map((r) =>
      r.childCode === 'RAW-001' ? { ...r, yield: 1.1 } : r,
    );

    const result = compareBom('FG-001', {
      oldItems: BASE_ITEMS,
      oldBomRecords: BASE_BOM,
      newItems: BASE_ITEMS,
      newBomRecords: newBom,
    });

    expect(result).not.toBeNull();
    expect(result!.modifiedCount).toBe(1);

    const modifiedDiff = result!.diffList.find((d) => d.childCode === 'RAW-001');
    expect(modifiedDiff!.diffType).toBe('modified');
    expect(modifiedDiff!.oldYield).toBe(1.05);
    expect(modifiedDiff!.newYield).toBe(1.1);
  });

  it('正常系: unit が変更されたとき modifiedCount がカウントされること', () => {
    const newBom: BomRecord[] = BASE_BOM.map((r) =>
      r.childCode === 'RAW-001' ? { ...r, unit: 'g' } : r,
    );

    const result = compareBom('FG-001', {
      oldItems: BASE_ITEMS,
      oldBomRecords: BASE_BOM,
      newItems: BASE_ITEMS,
      newBomRecords: newBom,
    });

    expect(result).not.toBeNull();
    expect(result!.modifiedCount).toBe(1);

    const modifiedDiff = result!.diffList.find((d) => d.childCode === 'RAW-001');
    expect(modifiedDiff!.diffType).toBe('modified');
    expect(modifiedDiff!.oldUnit).toBe('kg');
    expect(modifiedDiff!.newUnit).toBe('g');
  });

  it('正常系: parentCode が変わったとき movedCount がカウントされること', () => {
    // RAW-001 を WIP-001 の下から WIP-002 の下に移動
    const newBom: BomRecord[] = [
      { id: 'B1', parentCode: 'FG-001', childCode: 'WIP-001', quantity: 1, unit: '個', yield: 1.0 },
      // RAW-001 は WIP-001 の下から削除
      { id: 'B3', parentCode: 'FG-001', childCode: 'WIP-002', quantity: 2, unit: '個', yield: 1.0 },
      { id: 'B4', parentCode: 'WIP-002', childCode: 'RAW-002', quantity: 3, unit: '個', yield: 1.0 },
      // RAW-001 を WIP-002 の下に追加
      { id: 'B5', parentCode: 'WIP-002', childCode: 'RAW-001', quantity: 5, unit: 'kg', yield: 1.05 },
    ];

    const result = compareBom('FG-001', {
      oldItems: BASE_ITEMS,
      oldBomRecords: BASE_BOM,
      newItems: BASE_ITEMS,
      newBomRecords: newBom,
    });

    expect(result).not.toBeNull();
    expect(result!.movedCount).toBe(1);
    expect(result!.totalDiffs).toBe(1);

    const movedDiff = result!.diffList.find((d) => d.childCode === 'RAW-001');
    expect(movedDiff).toBeDefined();
    expect(movedDiff!.diffType).toBe('moved');
    expect(movedDiff!.oldParentCode).toBe('WIP-001');
    expect(movedDiff!.newParentCode).toBe('WIP-002');
  });

  it('正常系: diffList に unchanged が含まれないこと', () => {
    const newBom: BomRecord[] = BASE_BOM.map((r) =>
      r.childCode === 'WIP-001' ? { ...r, quantity: 99 } : r,
    );

    const result = compareBom('FG-001', {
      oldItems: BASE_ITEMS,
      oldBomRecords: BASE_BOM,
      newItems: BASE_ITEMS,
      newBomRecords: newBom,
    });

    expect(result).not.toBeNull();
    const hasUnchanged = result!.diffList.some((d) => d.diffType === 'unchanged');
    expect(hasUnchanged).toBe(false);
  });

  it('正常系: diffList が指定のソート順（removed→added→moved→modified）になっていること', () => {
    // WIP-002 を削除し、新たに RAW-003 を追加し、RAW-001 を moved させ、WIP-001 の quantity を変更
    const newItems: Item[] = [
      ...BASE_ITEMS,
      { id: '6', code: 'RAW-003', name: '原材料C', type: 'RAW' },
    ];
    const newBom: BomRecord[] = [
      { id: 'B1', parentCode: 'FG-001', childCode: 'WIP-001', quantity: 10, unit: '個', yield: 1.0 }, // modified
      // RAW-001 を WIP-001 → WIP-001 に残しつつ別の名前でも... 単純に量だけ変えつつ WIP-002 は削除
      // WIP-002 は削除 (B3, B4 除去)
      // RAW-001 はそのまま
      { id: 'B2', parentCode: 'WIP-001', childCode: 'RAW-001', quantity: 5, unit: 'kg', yield: 1.05 }, // unchanged
      // RAW-003 を追加
      { id: 'B5', parentCode: 'FG-001', childCode: 'RAW-003', quantity: 1, unit: '個', yield: 1.0 }, // added
    ];

    const result = compareBom('FG-001', {
      oldItems: BASE_ITEMS,
      oldBomRecords: BASE_BOM,
      newItems,
      newBomRecords: newBom,
    });

    expect(result).not.toBeNull();
    const types = result!.diffList.map((d) => d.diffType);

    // removed が先、added が後、修正が最後
    const firstRemoved = types.indexOf('removed');
    const firstAdded = types.indexOf('added');
    const firstModified = types.indexOf('modified');

    // removed が存在する場合、added より前
    if (firstRemoved !== -1 && firstAdded !== -1) {
      expect(firstRemoved).toBeLessThan(firstAdded);
    }
    // added が存在する場合、modified より前
    if (firstAdded !== -1 && firstModified !== -1) {
      expect(firstAdded).toBeLessThan(firstModified);
    }
    // removed が存在する場合、modified より前
    if (firstRemoved !== -1 && firstModified !== -1) {
      expect(firstRemoved).toBeLessThan(firstModified);
    }
  });

  it('正常系: diffList が同一 diffType 内では childCode 昇順になっていること', () => {
    // 複数品目を追加してソート順を確認
    const newItems: Item[] = [
      ...BASE_ITEMS,
      { id: '6', code: 'RAW-010', name: '原材料10', type: 'RAW' },
      { id: '7', code: 'RAW-005', name: '原材料5', type: 'RAW' },
    ];
    const newBom: BomRecord[] = [
      ...BASE_BOM,
      { id: 'B5', parentCode: 'FG-001', childCode: 'RAW-010', quantity: 1, unit: '個', yield: 1.0 },
      { id: 'B6', parentCode: 'FG-001', childCode: 'RAW-005', quantity: 1, unit: '個', yield: 1.0 },
    ];

    const result = compareBom('FG-001', {
      oldItems: BASE_ITEMS,
      oldBomRecords: BASE_BOM,
      newItems,
      newBomRecords: newBom,
    });

    expect(result).not.toBeNull();
    const addedItems = result!.diffList.filter((d) => d.diffType === 'added');
    expect(addedItems).toHaveLength(2);
    expect(addedItems[0].childCode).toBe('RAW-005');
    expect(addedItems[1].childCode).toBe('RAW-010');
  });

  it('正常系: diffTree に removed ノードが末尾に挿入されること', () => {
    // WIP-002 を削除、残りはそのまま
    const newBom: BomRecord[] = BASE_BOM.filter(
      (r) => r.childCode !== 'WIP-002' && r.childCode !== 'RAW-002',
    );

    const result = compareBom('FG-001', {
      oldItems: BASE_ITEMS,
      oldBomRecords: BASE_BOM,
      newItems: BASE_ITEMS,
      newBomRecords: newBom,
    });

    expect(result).not.toBeNull();
    const rootChildren = result!.diffTree!.children;

    // WIP-001 は残っているので先頭にある
    expect(rootChildren[0].item.code).toBe('WIP-001');
    expect(rootChildren[0].diffType).toBe('unchanged');

    // WIP-002（削除）は末尾に追加される
    const lastChild = rootChildren[rootChildren.length - 1];
    expect(lastChild.item.code).toBe('WIP-002');
    expect(lastChild.diffType).toBe('removed');
  });

  it('正常系: removed ノードの subtree も全て removed として構築されること', () => {
    // WIP-002 を削除すると その子 RAW-002 も removed になる
    const newBom: BomRecord[] = BASE_BOM.filter(
      (r) => r.childCode !== 'WIP-002' && r.childCode !== 'RAW-002',
    );

    const result = compareBom('FG-001', {
      oldItems: BASE_ITEMS,
      oldBomRecords: BASE_BOM,
      newItems: BASE_ITEMS,
      newBomRecords: newBom,
    });

    expect(result).not.toBeNull();
    const removedWip2 = result!.diffTree!.children.find((c) => c.item.code === 'WIP-002');
    expect(removedWip2).toBeDefined();
    expect(removedWip2!.diffType).toBe('removed');

    // WIP-002 の子 RAW-002 も removed
    expect(removedWip2!.children).toHaveLength(1);
    expect(removedWip2!.children[0].item.code).toBe('RAW-002');
    expect(removedWip2!.children[0].diffType).toBe('removed');
  });

  it('正常系: 片方にのみ存在する targetCode で全ノードが added になること', () => {
    const newItems: Item[] = [
      { id: '10', code: 'FG-NEW', name: '新完成品', type: 'FG' },
      { id: '11', code: 'RAW-X', name: '原材料X', type: 'RAW' },
    ];
    const newBom: BomRecord[] = [
      { id: 'N1', parentCode: 'FG-NEW', childCode: 'RAW-X', quantity: 1, unit: '個', yield: 1.0 },
    ];

    const result = compareBom('FG-NEW', {
      oldItems: BASE_ITEMS,
      oldBomRecords: BASE_BOM,
      newItems,
      newBomRecords: newBom,
    });

    expect(result).not.toBeNull();
    expect(result!.addedCount).toBe(1);
    expect(result!.removedCount).toBe(0);
    expect(result!.totalDiffs).toBe(1);

    // ツリー全体が added
    expect(result!.diffTree!.diffType).toBe('added');
    expect(result!.diffTree!.children[0].diffType).toBe('added');
  });

  it('正常系: 片方にのみ存在する targetCode で全ノードが removed になること', () => {
    // targetCode は旧BOMにのみ存在（新BOMには FG-001 がない）
    const newItems: Item[] = [
      { id: '10', code: 'FG-OTHER', name: '別完成品', type: 'FG' },
    ];
    const newBom: BomRecord[] = [];

    const result = compareBom('FG-001', {
      oldItems: BASE_ITEMS,
      oldBomRecords: BASE_BOM,
      newItems,
      newBomRecords: newBom,
    });

    expect(result).not.toBeNull();
    expect(result!.removedCount).toBe(BASE_BOM.length);
    expect(result!.addedCount).toBe(0);

    // ツリー全体が removed
    function assertAllRemoved(node: DiffBomNode | null): void {
      if (!node) return;
      expect(node.diffType).toBe('removed');
      node.children.forEach(assertAllRemoved);
    }
    assertAllRemoved(result!.diffTree);
  });

  // -------------------- 異常系 --------------------

  it('異常系: 両方に存在しない targetCode で null が返ること', () => {
    const result = compareBom('NONEXISTENT', UNCHANGED_INPUT);
    expect(result).toBeNull();
  });

  it('異常系: 循環参照が含まれても無限ループにならないこと', () => {
    const circularItems: Item[] = [
      { id: '1', code: 'FG-001', name: '完成品', type: 'FG' },
      { id: '2', code: 'WIP-A', name: '半製品A', type: 'WIP' },
      { id: '3', code: 'WIP-B', name: '半製品B', type: 'WIP' },
    ];
    const circularBom: BomRecord[] = [
      { id: 'C1', parentCode: 'FG-001', childCode: 'WIP-A', quantity: 1, unit: '個', yield: 1.0 },
      { id: 'C2', parentCode: 'WIP-A', childCode: 'WIP-B', quantity: 1, unit: '個', yield: 1.0 },
      { id: 'C3', parentCode: 'WIP-B', childCode: 'WIP-A', quantity: 1, unit: '個', yield: 1.0 }, // 循環
    ];

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    // 旧BOM・新BOMともに循環参照を持つデータで比較
    const result = compareBom('FG-001', {
      oldItems: circularItems,
      oldBomRecords: circularBom,
      newItems: circularItems,
      newBomRecords: circularBom,
    });

    // クラッシュせず結果が返ること
    expect(result).not.toBeNull();
    // 循環参照の警告が出ること
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockRestore();
  });

  it('異常系: 削除ノードの subtree に循環参照が含まれても無限ループにならないこと', () => {
    const items: Item[] = [
      { id: '1', code: 'FG-001', name: '完成品', type: 'FG' },
      { id: '2', code: 'WIP-A', name: '半製品A', type: 'WIP' },
      { id: '3', code: 'WIP-B', name: '半製品B', type: 'WIP' },
    ];
    const oldBom: BomRecord[] = [
      { id: 'C1', parentCode: 'FG-001', childCode: 'WIP-A', quantity: 1, unit: '個', yield: 1.0 },
      { id: 'C2', parentCode: 'WIP-A', childCode: 'WIP-B', quantity: 1, unit: '個', yield: 1.0 },
      { id: 'C3', parentCode: 'WIP-B', childCode: 'WIP-A', quantity: 1, unit: '個', yield: 1.0 }, // 循環
    ];
    // 新BOMでは WIP-A を削除
    const newBom: BomRecord[] = [];

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = compareBom('FG-001', {
      oldItems: items,
      oldBomRecords: oldBom,
      newItems: items,
      newBomRecords: newBom,
    });

    expect(result).not.toBeNull();
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockRestore();
  });
});
