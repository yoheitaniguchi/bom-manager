import type { ProcessResource, Equipment, Skill, ResolvedResource } from '../types';

/**
 * 工程コードをキーとした ResolvedResource[] のマップを構築する。
 *
 * - ハッシュマップ方式により O(n) の計算量で処理する。
 * - equipment・skill それぞれをコードをキーにしたマップを先に構築してから
 *   processResources を走査して解決する。
 * - 存在しないリソースコードは console.warn で警告を出してスキップする。
 *
 * @param processResources 工程リソース紐づけの全レコード
 * @param equipments       設備マスタの全レコード
 * @param skills           スキルマスタの全レコード
 * @returns processCode をキーにした ResolvedResource[] のマップ
 */
export function buildResourceMap(
  processResources: ProcessResource[],
  equipments: Equipment[],
  skills: Skill[],
): Map<string, ResolvedResource[]> {
  // ---- ハッシュマップ構築 ----

  /** 設備コード → Equipment のマップ */
  const equipmentMap = new Map<string, Equipment>();
  for (const eq of equipments) {
    equipmentMap.set(eq.code, eq);
  }

  /** スキルコード → Skill のマップ */
  const skillMap = new Map<string, Skill>();
  for (const sk of skills) {
    skillMap.set(sk.code, sk);
  }

  // ---- processResources を走査してリソースを解決 ----

  const resultMap = new Map<string, ResolvedResource[]>();

  for (const pr of processResources) {
    let resource: Equipment | Skill | undefined;

    if (pr.resourceType === 'equipment') {
      resource = equipmentMap.get(pr.resourceCode);
    } else {
      resource = skillMap.get(pr.resourceCode);
    }

    if (resource === undefined) {
      console.warn(`リソースが見つかりません: ${pr.resourceCode}`);
      continue;
    }

    const resolved: ResolvedResource = {
      resourceType: pr.resourceType,
      resource,
      quantity: pr.quantity,
    };

    const list = resultMap.get(pr.processCode);
    if (list) {
      list.push(resolved);
    } else {
      resultMap.set(pr.processCode, [resolved]);
    }
  }

  return resultMap;
}
