import type { ResolvedResource, Equipment, Skill, EquipmentType } from '../types';

type Props = {
  resources: ResolvedResource[];
};

// ---- 定数 ----

/** 設備タイプごとのバッジ設定 */
const EQUIPMENT_TYPE_CONFIG: Record<EquipmentType, { bg: string; icon: string }> = {
  MACHINE: { bg: 'bg-blue-600',   icon: '⚙️'  },
  LINE:    { bg: 'bg-purple-600', icon: '🏗️' },
  JIG:     { bg: 'bg-green-600',  icon: '🔩'  },
  Etc:     { bg: 'bg-gray-500',   icon: '📦'  },
};

// ---- メインコンポーネント ----

/**
 * ResolvedResource[] を受け取って設備・スキルをグループ分けして表示するコンポーネント。
 * resources が空の場合は「リソース情報が登録されていません」を表示する。
 */
export function ResourceList({ resources }: Props) {
  const equipmentResources = resources.filter((r) => r.resourceType === 'equipment');
  const skillResources     = resources.filter((r) => r.resourceType === 'skill');

  if (resources.length === 0) {
    return (
      <p className="py-1 text-xs text-gray-400">リソース情報が登録されていません</p>
    );
  }

  return (
    <div className="rounded-md border border-gray-200 bg-gray-50 text-xs">
      {/* ======== 設備グループ ======== */}
      {equipmentResources.length > 0 && (
        <div>
          <p className="px-2 pt-1.5 pb-0.5 text-[11px] font-bold uppercase tracking-wide text-gray-500">
            🏭 設備
          </p>
          <ul className="divide-y divide-gray-100">
            {equipmentResources.map((r, idx) => {
              const eq     = r.resource as Equipment;
              const config = EQUIPMENT_TYPE_CONFIG[eq.type];
              return (
                <li
                  key={idx}
                  className="flex items-center gap-2 px-2 py-1 hover:bg-gray-100"
                >
                  {/* 設備タイプバッジ */}
                  <span
                    className={`inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-bold text-white ${config.bg}`}
                  >
                    <span>{config.icon}</span>
                    <span>{eq.type}</span>
                  </span>

                  {/* 設備コード */}
                  <span className="shrink-0 font-mono text-gray-400">{eq.code}</span>

                  {/* 設備名 */}
                  <span className="font-bold text-gray-700">{eq.name}</span>

                  {/* 数量 */}
                  <span className="ml-auto shrink-0 text-gray-500">×{r.quantity}台</span>

                  {/* 稼働時間 */}
                  <span className="shrink-0 text-gray-400">
                    稼働：{eq.dailyCapacity}時間/日
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* 区切り線（両グループが存在するときのみ） */}
      {equipmentResources.length > 0 && skillResources.length > 0 && (
        <hr className="border-gray-200" />
      )}

      {/* ======== スキルグループ ======== */}
      {skillResources.length > 0 && (
        <div>
          <p className="px-2 pt-1.5 pb-0.5 text-[11px] font-bold uppercase tracking-wide text-gray-500">
            👤 スキル
          </p>
          <ul className="divide-y divide-gray-100">
            {skillResources.map((r, idx) => {
              const sk = r.resource as Skill;
              return (
                <li
                  key={idx}
                  className="flex items-center gap-2 px-2 py-1 hover:bg-gray-100"
                >
                  {/* カテゴリバッジ（category の文字列をそのまま表示） */}
                  <span className="inline-flex shrink-0 items-center rounded bg-blue-500 px-1.5 py-0.5 text-[11px] font-bold text-white">
                    {sk.category}
                  </span>

                  {/* スキルコード */}
                  <span className="shrink-0 font-mono text-gray-400">{sk.code}</span>

                  {/* スキル名 */}
                  <span className="font-bold text-gray-700">{sk.name}</span>

                  {/* 数量 */}
                  <span className="ml-auto shrink-0 text-gray-500">×{r.quantity}名</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
