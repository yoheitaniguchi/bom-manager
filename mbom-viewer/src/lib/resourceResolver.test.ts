import { describe, it, expect, vi } from 'vitest';
import type { Equipment, Skill, ProcessResource } from '../types';
import { buildResourceMap } from './resourceResolver';

// ============================
// テスト用フィクスチャ
// ============================

const EQUIPMENTS: Equipment[] = [
  { id: 'E1', code: 'EQ-001', name: 'CNCプレス機', type: 'MACHINE', dailyCapacity: 16 },
  { id: 'E2', code: 'EQ-002', name: 'MIG溶接機',   type: 'MACHINE', dailyCapacity: 8  },
];

const SKILLS: Skill[] = [
  { id: 'S1', code: 'SK-001', name: 'プレス加工技能', category: 'プレス加工' },
  { id: 'S2', code: 'SK-002', name: 'MIG溶接技能',   category: '溶接'       },
];

/**
 * PROC-001 → EQ-001（設備）+ SK-001（スキル）
 * PROC-002 → EQ-002（設備）+ SK-002（スキル）× 2台
 */
const PROCESS_RESOURCES: ProcessResource[] = [
  { id: 'PR1', processCode: 'PROC-001', resourceType: 'equipment', resourceCode: 'EQ-001', quantity: 1 },
  { id: 'PR2', processCode: 'PROC-001', resourceType: 'skill',     resourceCode: 'SK-001', quantity: 1 },
  { id: 'PR3', processCode: 'PROC-002', resourceType: 'equipment', resourceCode: 'EQ-002', quantity: 2 },
  { id: 'PR4', processCode: 'PROC-002', resourceType: 'skill',     resourceCode: 'SK-002', quantity: 1 },
];

// ============================
// テストスイート
// ============================

describe('buildResourceMap', () => {
  // ---------- 正常系 ----------

  it('正常系: 工程コードに対して設備・スキルが正しく解決されること', () => {
    const result = buildResourceMap(PROCESS_RESOURCES, EQUIPMENTS, SKILLS);

    const proc001 = result.get('PROC-001');
    expect(proc001).toBeDefined();
    expect(proc001).toHaveLength(2);

    // 設備が解決されていること
    const eqResource = proc001!.find((r) => r.resourceType === 'equipment');
    expect(eqResource).toBeDefined();
    expect(eqResource!.resource.code).toBe('EQ-001');
    expect(eqResource!.resource.name).toBe('CNCプレス機');
    expect(eqResource!.quantity).toBe(1);

    // スキルが解決されていること
    const skResource = proc001!.find((r) => r.resourceType === 'skill');
    expect(skResource).toBeDefined();
    expect(skResource!.resource.code).toBe('SK-001');
    expect(skResource!.resource.name).toBe('プレス加工技能');
    expect(skResource!.quantity).toBe(1);
  });

  it('正常系: 複数のリソースが紐づく工程で全て解決されること', () => {
    const result = buildResourceMap(PROCESS_RESOURCES, EQUIPMENTS, SKILLS);

    // PROC-001: 設備1 + スキル1 = 2件
    expect(result.get('PROC-001')).toHaveLength(2);
    // PROC-002: 設備1 + スキル1 = 2件（quantity=2 でも件数は1）
    expect(result.get('PROC-002')).toHaveLength(2);

    // PROC-002 の設備は quantity=2
    const proc002 = result.get('PROC-002')!;
    const eqResource = proc002.find((r) => r.resourceType === 'equipment');
    expect(eqResource!.quantity).toBe(2);
  });

  it('正常系: 同じ工程コードのリソースがまとめて返ること', () => {
    const result = buildResourceMap(PROCESS_RESOURCES, EQUIPMENTS, SKILLS);

    // 2工程分のキーのみ存在すること
    expect(result.size).toBe(2);
    expect(result.has('PROC-001')).toBe(true);
    expect(result.has('PROC-002')).toBe(true);
  });

  // ---------- 異常系 ----------

  it('異常系: 存在しないリソースコードはスキップされ警告が出ること', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const resourcesWithUnknown: ProcessResource[] = [
      ...PROCESS_RESOURCES,
      { id: 'PR9', processCode: 'PROC-001', resourceType: 'equipment', resourceCode: 'NONEXISTENT', quantity: 1 },
    ];

    const result = buildResourceMap(resourcesWithUnknown, EQUIPMENTS, SKILLS);

    // NONEXISTENT はスキップされ PROC-001 は既存の2件のまま
    expect(result.get('PROC-001')).toHaveLength(2);
    // warn が呼ばれていること
    expect(warnSpy).toHaveBeenCalledOnce();
    expect(warnSpy).toHaveBeenCalledWith('リソースが見つかりません: NONEXISTENT');

    warnSpy.mockRestore();
  });

  it('異常系: processResources が空のとき空のMapが返ること', () => {
    const result = buildResourceMap([], EQUIPMENTS, SKILLS);

    expect(result.size).toBe(0);
  });
});
