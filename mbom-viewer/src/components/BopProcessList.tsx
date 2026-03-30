import { useState } from 'react';
import type { BopProcess, ProcessType } from '../types';
import { ResourceList } from './ResourceList';

type Props = {
  processes: BopProcess[];
  totalLeadTime: number;
  cumulativeLeadTime: number;
};

// ---- 定数 ----

/** 工程タイプごとのバッジ設定 */
const PROCESS_TYPE_CONFIG: Record<
  ProcessType,
  { bg: string; textColor: string; icon: string; label: string }
> = {
  MFGT: { bg: 'bg-purple-600', textColor: 'text-white', icon: '🔧', label: 'MFGT' },
  INSP: { bg: 'bg-yellow-400', textColor: 'text-black', icon: '🔍', label: 'INSP' },
  PACK: { bg: 'bg-cyan-500',   textColor: 'text-white', icon: '📦', label: 'PACK' },
  Etc:  { bg: 'bg-gray-500',   textColor: 'text-white', icon: '⚙️', label: 'Etc'  },
};

// ---- ヘルパー ----

/** 日数を整数 or 小数点1位の文字列に変換する */
function formatDays(days: number): string {
  if (days === 0) return '0日';
  return days % 1 === 0 ? `${days}日` : `${days.toFixed(1)}日`;
}

/**
 * L/T を元の単位で表示する。
 * hour の場合は日換算も併記する（例：「16時間（2日）」）。
 */
function formatLeadTime(leadTime: number, unit: 'day' | 'hour', leadTimeInDays: number): string {
  if (unit === 'day') return `${leadTime}日`;
  return `${leadTime}時間（${formatDays(leadTimeInDays)}）`;
}

// ---- サブコンポーネント ----

/** 工程タイプバッジ */
function ProcessTypeBadge({ type }: { type: ProcessType }) {
  const { bg, textColor, icon, label } = PROCESS_TYPE_CONFIG[type];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-bold tracking-wide ${bg} ${textColor}`}
    >
      <span>{icon}</span>
      <span>{label}</span>
    </span>
  );
}

// ---- メインコンポーネント ----

/**
 * 1つのWIPノードに紐づく工程一覧と合計L/Tを表示するコンポーネント。
 * 工程はsequence昇順で縦に並ぶ。
 */
export function BopProcessList({ processes, totalLeadTime, cumulativeLeadTime }: Props) {
  const hasCumulative = totalLeadTime !== cumulativeLeadTime;
  const [expandedSeqs, setExpandedSeqs] = useState<Set<number>>(new Set());

  function toggleResource(seq: number) {
    setExpandedSeqs((prev) => {
      const next = new Set(prev);
      if (next.has(seq)) {
        next.delete(seq);
      } else {
        next.add(seq);
      }
      return next;
    });
  }

  return (
    <div className="my-1 ml-10 border-l-2 border-gray-200 pl-3">
      {/* 工程リスト */}
      {processes.length === 0 ? (
        <p className="py-1 text-xs text-gray-400">工程なし</p>
      ) : (
        <ul className="space-y-0.5">
          {processes.map((bp) => {
            const isExpanded = expandedSeqs.has(bp.sequence);
            const hasResources = bp.resources.length > 0;
            return (
              <li key={bp.sequence} className="rounded hover:bg-gray-50">
                {/* 工程行 */}
                <div className="flex items-center gap-2 py-1 pr-2 text-sm">
                  {/* シーケンス番号バッジ */}
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gray-400 text-[11px] font-bold text-white">
                    {bp.sequence}
                  </span>

                  {/* 工程タイプバッジ */}
                  <ProcessTypeBadge type={bp.process.type} />

                  {/* 工程コード */}
                  <span className="shrink-0 font-mono text-xs text-gray-400">
                    {bp.process.code}
                  </span>

                  {/* 工程名 */}
                  <span className="truncate text-sm font-bold text-gray-700">
                    {bp.process.name}
                  </span>

                  {/* L/T */}
                  <span className="ml-auto shrink-0 text-xs text-gray-500">
                    {formatLeadTime(bp.leadTime, bp.leadTimeUnit, bp.leadTimeInDays)}
                  </span>

                  {/* リソーストグルボタン */}
                  {hasResources && (
                    <button
                      type="button"
                      onClick={() => toggleResource(bp.sequence)}
                      className="ml-1 shrink-0 rounded px-1.5 py-0.5 text-[11px] text-blue-600 hover:bg-blue-50"
                    >
                      {isExpanded ? '閉じる ▼' : 'リソースを見る ▶'}
                    </button>
                  )}
                </div>

                {/* ResourceList（展開時） */}
                {hasResources && isExpanded && (
                  <div className="animate-fade-in pb-1 pl-7 pr-2">
                    <ResourceList resources={bp.resources} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* 小計行 */}
      <div className="mt-1 flex items-center gap-3 border-t border-gray-100 pt-1 text-xs">
        <span className="text-gray-500">小計：{formatDays(totalLeadTime)}</span>
        <span className={hasCumulative ? 'font-bold text-blue-600' : 'text-gray-500'}>
          累積L/T：{formatDays(cumulativeLeadTime)}
        </span>
      </div>
    </div>
  );
}
