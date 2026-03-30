import { useState } from 'react';
import type { WhereUsedNode as WhereUsedNodeType, WhereUsedResult, ItemType } from '../types';
import { WhereUsedNode } from './WhereUsedNode';

type Props = {
  result: WhereUsedResult;
  onBack: () => void;
};

// ---- ヘルパー ----

/** 品目タイプごとのバッジ設定 */
const TYPE_CONFIG: Record<ItemType, { bg: string; icon: string; label: string }> = {
  FG:  { bg: 'bg-blue-600',   icon: '🏭', label: 'FG'  },
  WIP: { bg: 'bg-orange-500', icon: '⚙️', label: 'WIP' },
  RAW: { bg: 'bg-green-600',  icon: '🌿', label: 'RAW' },
  Etc: { bg: 'bg-gray-500',   icon: '📦', label: 'Etc' },
};

function TypeBadge({ type }: { type: ItemType }) {
  const { bg, icon, label } = TYPE_CONFIG[type];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-white ${bg}`}
    >
      <span>{icon}</span>
      <span>{label}</span>
    </span>
  );
}

/**
 * WhereUsedNode ツリーを再帰的に走査して、
 * 到達したユニークな FG 品目コードを収集する。
 */
function collectFgCodes(nodes: WhereUsedNodeType[]): Set<string> {
  const fgCodes = new Set<string>();
  for (const node of nodes) {
    if (node.item.type === 'FG') {
      fgCodes.add(node.item.code);
    }
    for (const code of collectFgCodes(node.parents)) {
      fgCodes.add(code);
    }
  }
  return fgCodes;
}

// ---- メインコンポーネント ----

/**
 * Where-Used 検索結果全体を表示するコンテナコンポーネント。
 *
 * - パンくずリスト・サマリーカード・結果ツリー・ツールバーを提供する。
 * - 全展開/全折りたたみは WhereUsedNode の isExpanded prop に一括適用する。
 */
export function WhereUsedView({ result, onBack }: Props) {
  const { targetItem, usages, totalUsageCount } = result;

  /** WhereUsedNode の isExpanded に渡す値 */
  const [isExpandedProp, setIsExpandedProp] = useState<boolean | undefined>(undefined);

  /** ツールバーのアクティブボタン表示用 */
  const [activeMode, setActiveMode] = useState<'expand' | 'collapse' | null>(null);

  const fgCount = collectFgCodes(usages).size;

  function expandAll() {
    setIsExpandedProp(true);
    setActiveMode('expand');
  }

  function collapseAll() {
    setIsExpandedProp(false);
    setActiveMode('collapse');
  }

  /** 個別ノードがクリックされたら全体制御を解除し、各ノードに委ねる */
  function handleNodeClick() {
    setIsExpandedProp(undefined);
    setActiveMode(null);
  }

  // ---- ボタン共通スタイル ----
  const btnBase =
    'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400';
  const btnDefault =
    'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 active:bg-gray-100';
  const btnActive =
    'border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100';

  return (
    <div>
      {/* ======== パンくずリスト ======== */}
      <nav aria-label="パンくず" className="mb-4 flex items-center gap-1.5 text-sm print:hidden">
        <button
          type="button"
          onClick={onBack}
          className="text-blue-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          検索に戻る
        </button>
        <span className="text-gray-400" aria-hidden="true">›</span>
        <span className="font-medium text-gray-700">Where-Used：</span>
        <span className="font-bold text-gray-800">{targetItem.code}</span>
        <span className="text-gray-500">{targetItem.name}</span>
      </nav>

      {/* ======== サマリーカード ======== */}
      <div className="mb-4 flex flex-wrap items-center gap-4 rounded-xl bg-white px-5 py-4 shadow ring-1 ring-gray-200" data-testid="where-used-summary">
        {/* 品目情報 */}
        <div className="flex items-center gap-2">
          <TypeBadge type={targetItem.type} />
          <span className="font-mono text-sm font-bold text-gray-800">{targetItem.code}</span>
          <span className="text-sm text-gray-600">{targetItem.name}</span>
        </div>

        <div className="h-5 w-px bg-gray-200" aria-hidden="true" />

        {/* 使用箇所件数 */}
        <div className="flex items-center gap-1.5 text-sm">
          <span className="text-gray-500">使用箇所：</span>
          <span className="font-bold text-gray-800">{totalUsageCount} 件</span>
        </div>

        <div className="h-5 w-px bg-gray-200" aria-hidden="true" />

        {/* 到達製品数 */}
        <div className="flex items-center gap-1.5 text-sm">
          <span className="text-gray-500">到達製品：</span>
          <span className="font-bold text-gray-800">{fgCount} 品目</span>
        </div>
      </div>

      {/* ======== ツールバー ======== */}
      <div className="mb-3 flex items-center justify-end gap-2 print:hidden">
        <button
          type="button"
          onClick={expandAll}
          className={`${btnBase} ${activeMode === 'expand' ? btnActive : btnDefault}`}
          aria-pressed={activeMode === 'expand'}
        >
          全展開
        </button>
        <button
          type="button"
          onClick={collapseAll}
          className={`${btnBase} ${activeMode === 'collapse' ? btnActive : btnDefault}`}
          aria-pressed={activeMode === 'collapse'}
        >
          全折りたたみ
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className={`${btnBase} ${btnDefault}`}
          aria-label="印刷"
        >
          🖨️ 印刷
        </button>
      </div>

      {/* ======== 結果ツリー ======== */}
      <div className="rounded-xl bg-white p-4 shadow ring-1 ring-gray-200 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
        {usages.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-400">
            この品目はどのBOMにも使用されていません
          </p>
        ) : (
          <div role="tree" className="relative overflow-x-auto">
            {usages.map((usage, idx) => (
              <div key={`${usage.item.code}-${idx}`}>
                {idx > 0 && (
                  <hr className="my-2 border-gray-200" aria-hidden="true" />
                )}
                <WhereUsedNode
                  node={usage}
                  depth={0}
                  isExpanded={isExpandedProp}
                  onNodeClick={handleNodeClick}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
