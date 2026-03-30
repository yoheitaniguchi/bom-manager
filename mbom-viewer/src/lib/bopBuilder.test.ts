import { describe, it, expect, vi } from 'vitest';
import type { Item, BomRecord, Process, BopRecord, Equipment, Skill, ResolvedResource } from '../types';
import { buildBopTree } from './bopBuilder';

// ============================
// テスト用フィクスチャ
// ============================

/**
 * 3階層ツリー（BOM 親子構造）:
 *   FG-001
 *   └─ WIP-A
 *      ├─ WIP-B
 *      │  └─ RAW-001（BopNodeには含まれない）
 *      ├─ WIP-C（工程なし）
 *      └─ RAW-001（BopNodeには含まれない）
 */
const ITEMS: Item[] = [
  { id: '1', code: 'FG-001', name: '完成品A', type: 'FG' },
  { id: '2', code: 'WIP-A', name: '上位WIP', type: 'WIP' },
  { id: '3', code: 'WIP-B', name: '下位WIP1', type: 'WIP' },
  { id: '4', code: 'WIP-C', name: '下位WIP2（工程なし）', type: 'WIP' },
  { id: '5', code: 'RAW-001', name: '原材料A', type: 'RAW' },
];

const BOM: BomRecord[] = [
  { id: 'B1', parentCode: 'FG-001', childCode: 'WIP-A',  quantity: 1, unit: '個', yield: 1.0 },
  { id: 'B2', parentCode: 'WIP-A',  childCode: 'WIP-B',  quantity: 1, unit: '個', yield: 1.0 },
  { id: 'B3', parentCode: 'WIP-A',  childCode: 'WIP-C',  quantity: 1, unit: '個', yield: 1.0 },
  { id: 'B4', parentCode: 'WIP-A',  childCode: 'RAW-001', quantity: 5, unit: 'kg', yield: 1.0 },
  { id: 'B5', parentCode: 'WIP-B',  childCode: 'RAW-001', quantity: 3, unit: 'kg', yield: 1.0 },
];

const PROCESSES: Process[] = [
  { id: 'P1', code: 'PROC-001', name: '加工', type: 'MFGT' },
  { id: 'P2', code: 'PROC-002', name: '検査', type: 'INSP' },
];

/**
 * BOP レコード:
 *   WIP-A: PROC-001(2day) + PROC-002(4hour) → totalLT = 2 + 0.5 = 2.5 day
 *   WIP-B: PROC-001(1day) + PROC-002(8hour) → totalLT = 1 + 1.0 = 2.0 day
 *   WIP-C: (なし)                            → totalLT = 0
 */
const BOP: BopRecord[] = [
  { id: 'BP1', itemCode: 'WIP-A', processCode: 'PROC-001', sequence: 1, leadTime: 2,  leadTimeUnit: 'day' },
  { id: 'BP2', itemCode: 'WIP-A', processCode: 'PROC-002', sequence: 2, leadTime: 4,  leadTimeUnit: 'hour' },
  { id: 'BP3', itemCode: 'WIP-B', processCode: 'PROC-001', sequence: 1, leadTime: 1,  leadTimeUnit: 'day' },
  { id: 'BP4', itemCode: 'WIP-B', processCode: 'PROC-002', sequence: 2, leadTime: 8,  leadTimeUnit: 'hour' },
  // WIP-C にはレコードなし
];

// ============================
// テストスイート
// ============================

describe('buildBopTree', () => {
  // ---------- 正常系 ----------

  it('正常系: 3階層のBOPが正しくツリー構築されること', () => {
    const tree = buildBopTree('FG-001', ITEMS, BOM, BOP, PROCESSES);

    expect(tree).not.toBeNull();
    expect(tree!.item.code).toBe('FG-001');

    // FG-001 の直下に WIP-A だけが子として展開されること（RAW-001 は除外）
    expect(tree!.children).toHaveLength(1);
    const wipA = tree!.children[0];
    expect(wipA.item.code).toBe('WIP-A');

    // WIP-A の子は WIP-B と WIP-C（RAW-001 は除外）
    expect(wipA.children).toHaveLength(2);
    const codes = wipA.children.map((c) => c.item.code);
    expect(codes).toContain('WIP-B');
    expect(codes).toContain('WIP-C');

    // WIP-B は葉ノード（RAW-001 は除外）
    const wipB = wipA.children.find((c) => c.item.code === 'WIP-B')!;
    expect(wipB.children).toHaveLength(0);
  });

  it('正常系: totalLeadTime が工程の合計として正しく計算されること', () => {
    const tree = buildBopTree('FG-001', ITEMS, BOM, BOP, PROCESSES);
    const wipA = tree!.children[0];
    const wipB = wipA.children.find((c) => c.item.code === 'WIP-B')!;

    // WIP-A: 2day + 4hour(=0.5day) = 2.5
    expect(wipA.totalLeadTime).toBe(2.5);
    // WIP-B: 1day + 8hour(=1.0day) = 2.0
    expect(wipB.totalLeadTime).toBe(2.0);
  });

  it('正常系: cumulativeLeadTime が下位ノードを含む累積として正しく計算されること', () => {
    const tree = buildBopTree('FG-001', ITEMS, BOM, BOP, PROCESSES);
    const wipA = tree!.children[0];
    const wipB = wipA.children.find((c) => c.item.code === 'WIP-B')!;
    const wipC = wipA.children.find((c) => c.item.code === 'WIP-C')!;

    // WIP-B: 子なし → cumulative = totalLeadTime = 2.0
    expect(wipB.cumulativeLeadTime).toBe(2.0);
    // WIP-C: 子なし・工程なし → cumulative = 0
    expect(wipC.cumulativeLeadTime).toBe(0);
    // WIP-A: totalLT(2.5) + max(WIP-B=2.0, WIP-C=0) = 2.5 + 2.0 = 4.5
    expect(wipA.cumulativeLeadTime).toBe(4.5);
    // FG-001: totalLT(0) + max(WIP-A=4.5) = 4.5
    expect(tree!.cumulativeLeadTime).toBe(4.5);
  });

  it("正常系: 'hour' 単位の工程が正しく日換算されること（÷8）", () => {
    const tree = buildBopTree('FG-001', ITEMS, BOM, BOP, PROCESSES);
    const wipA = tree!.children[0];

    // PROC-002: 4hour → leadTimeInDays = 4 / 8 = 0.5
    const hourProcess = wipA.processes.find((p) => p.leadTimeUnit === 'hour');
    expect(hourProcess).toBeDefined();
    expect(hourProcess!.leadTime).toBe(4);
    expect(hourProcess!.leadTimeInDays).toBe(0.5);
  });

  it('正常系: 工程が紐づかないWIPは processes:[] totalLeadTime:0 で返ること', () => {
    const tree = buildBopTree('FG-001', ITEMS, BOM, BOP, PROCESSES);
    const wipA = tree!.children[0];
    const wipC = wipA.children.find((c) => c.item.code === 'WIP-C')!;

    expect(wipC.processes).toHaveLength(0);
    expect(wipC.totalLeadTime).toBe(0);
  });

  // ---------- 異常系 ----------

  it('異常系: 存在しない rootCode を渡したとき null が返ること', () => {
    const result = buildBopTree('NONEXISTENT', ITEMS, BOM, BOP, PROCESSES);
    expect(result).toBeNull();
  });

  // ---------- resourceMap 関連 ----------

  it('正常系: resourceMap を渡したとき BopProcess の resources に正しく設定されること', () => {
    const equipment: Equipment = {
      id: 'E1', code: 'EQ-001', name: 'テスト機', type: 'MACHINE', dailyCapacity: 8,
    };
    const skill: Skill = {
      id: 'S1', code: 'SK-001', name: 'テスト技能', category: '組立',
    };
    const resourceMap = new Map<string, ResolvedResource[]>([
      ['PROC-001', [
        { resourceType: 'equipment', resource: equipment, quantity: 1 },
        { resourceType: 'skill',     resource: skill,     quantity: 2 },
      ]],
    ]);

    const tree = buildBopTree('FG-001', ITEMS, BOM, BOP, PROCESSES, resourceMap);
    const wipA = tree!.children[0];

    const proc1 = wipA.processes.find((p) => p.process.code === 'PROC-001');
    expect(proc1).toBeDefined();
    expect(proc1!.resources).toHaveLength(2);

    // 設備リソースが設定されていること
    expect(proc1!.resources[0].resourceType).toBe('equipment');
    expect(proc1!.resources[0].resource.code).toBe('EQ-001');
    expect(proc1!.resources[0].quantity).toBe(1);

    // スキルリソースが設定されていること
    expect(proc1!.resources[1].resourceType).toBe('skill');
    expect(proc1!.resources[1].resource.code).toBe('SK-001');
    expect(proc1!.resources[1].quantity).toBe(2);

    // resourceMap に含まれない工程は空配列になること
    const proc2 = wipA.processes.find((p) => p.process.code === 'PROC-002');
    expect(proc2!.resources).toEqual([]);
  });

  it('正常系: resourceMap を渡さないとき resources が空配列になること', () => {
    const tree = buildBopTree('FG-001', ITEMS, BOM, BOP, PROCESSES);
    const wipA = tree!.children[0];

    for (const proc of wipA.processes) {
      expect(proc.resources).toEqual([]);
    }
  });

  it('異常系: 循環参照（A→B→A）が含まれても無限ループにならないこと', () => {
    const circularItems: Item[] = [
      { id: '1', code: 'WIP-X', name: 'WIP-X', type: 'WIP' },
      { id: '2', code: 'WIP-Y', name: 'WIP-Y', type: 'WIP' },
    ];
    const circularBom: BomRecord[] = [
      { id: 'C1', parentCode: 'WIP-X', childCode: 'WIP-Y', quantity: 1, unit: '個', yield: 1.0 },
      { id: 'C2', parentCode: 'WIP-Y', childCode: 'WIP-X', quantity: 1, unit: '個', yield: 1.0 },
    ];

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = buildBopTree('WIP-X', circularItems, circularBom, [], []);

    // ツリーが返されること（クラッシュしないこと）
    expect(result).not.toBeNull();
    // WIP-X → WIP-Y まで展開される
    expect(result!.children[0].item.code).toBe('WIP-Y');
    // WIP-Y → WIP-X は循環参照として検出され children が空になること
    const cycleNode = result!.children[0].children[0];
    expect(cycleNode.item.code).toBe('WIP-X');
    expect(cycleNode.children).toHaveLength(0);
    // warn が呼ばれていること
    expect(warnSpy).toHaveBeenCalledOnce();

    warnSpy.mockRestore();
  });
});
