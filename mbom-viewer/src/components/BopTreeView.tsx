import { useState } from 'react';
import type { BopNode, ItemType } from '../types';
import { BopTreeNode } from './BopTreeNode';

// ---- 型定義 ----

type Props = {
  rootNode: BopNode;
};

// ---- 定数 ----

/** 品目タイプごとのバッジ設定 */
const ITEM_TYPE_CONFIG: Record<ItemType, { bg: string; icon: string; label: string }> = {
  FG:  { bg: 'bg-blue-600',   icon: '🏭', label: 'FG'  },
  WIP: { bg: 'bg-orange-500', icon: '⚙️', label: 'WIP' },
  RAW: { bg: 'bg-green-600',  icon: '🌿', label: 'RAW' },
  Etc: { bg: 'bg-gray-500',   icon: '📦', label: 'Etc' },
};

// ---- サブコンポーネント ----

function ItemTypeBadge({ type }: { type: ItemType }) {
  const { bg, icon, label } = ITEM_TYPE_CONFIG[type];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-white ${bg}`}
    >
      <span>{icon}</span>
      <span>{label}</span>
    </span>
  );
}

// ---- ヘルパー関数 ----

/** ツリー全体の工程数（全ノードの processes 件数の合計）を返す */
function countTotalProcesses(node: BopNode): number {
  return (
    node.processes.length +
    node.children.reduce((sum, child) => sum + countTotalProcesses(child), 0)
  );
}

/**
 * ツリーの最大WIP階層数を返す。
 * ルートが WIP の場合も 1 層としてカウントする。
 */
function calcMaxDepth(node: BopNode, currentDepth: number = 0): number {
  const myDepth = node.item.type === 'WIP' ? currentDepth + 1 : currentDepth;
  if (node.children.length === 0) return myDepth;
  return Math.max(...node.children.map((c) => calcMaxDepth(c, myDepth)));
}

/** 日数を整数 or 小数点1位の文字列に変換する */
function formatDays(days: number): string {
  if (days === 0) return '0日';
  return days % 1 === 0 ? `${days}日` : `${days.toFixed(1)}日`;
}

// ---- メインコンポーネント ----

/**
 * BOPツリー全体を管理するコンテナコンポーネント。
 * サマリーカード・ツールバー・全展開/全折りたたみ・印刷を提供し、
 * BopTreeNode を再帰的に表示する。
 */
export function BopTreeView({ rootNode }: Props) {
  /**
   * BopTreeNode の isExpanded に渡す値。
   * - true/false: 全展開/全折りたたみ操作中（全ノードに一括適用）
   * - undefined:  個別ノードの内部 state に委ねる
   */
  const [isExpandedProp, setIsExpandedProp] = useState<boolean | undefined>(undefined);

  /** ツールバーのアクティブボタン表示用 */
  const [activeMode, setActiveMode] = useState<'expand' | 'collapse' | null>(null);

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

  function handlePrint() {
    // 印刷前に全展開して全工程が印刷されるようにする
    setIsExpandedProp(true);
    setTimeout(() => {
      window.print();
    }, 100);
  }

  // ---- 統計値の計算 ----
  const totalProcesses = countTotalProcesses(rootNode);
  const wipDepth = calcMaxDepth(rootNode);
  const cumulativeLT = formatDays(rootNode.cumulativeLeadTime);

  // ---- ボタン共通スタイル ----
  const btnBase =
    'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400';
  const btnDefault =
    'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 active:bg-gray-100';
  const btnActive = 'border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100';

  return (
    <div>
      {/* ======== サマリーカード ======== */}
      <div className="mb-4 rounded-xl bg-white p-4 shadow ring-1 ring-gray-200 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          {/* 品目情報 */}
          <div className="flex items-center gap-2">
            <ItemTypeBadge type={rootNode.item.type} />
            <span className="font-mono text-sm font-bold text-gray-800">
              {rootNode.item.code}
            </span>
            <span className="text-sm text-gray-600">{rootNode.item.name}</span>
          </div>

          {/* 統計値（右寄せ） */}
          <div className="ml-auto flex items-center gap-6">
            {/* 総製造L/T */}
            <div className="text-center">
              <p className="text-xs text-gray-500">総製造L/T</p>
              <p className="text-2xl font-bold text-blue-600">{cumulativeLT}</p>
            </div>
            {/* 工程数 */}
            <div className="text-center">
              <p className="text-xs text-gray-500">工程数</p>
              <p className="text-lg font-bold text-gray-800">{totalProcesses}工程</p>
            </div>
            {/* WIP階層 */}
            <div className="text-center">
              <p className="text-xs text-gray-500">WIP階層</p>
              <p className="text-lg font-bold text-gray-800">{wipDepth}層</p>
            </div>
          </div>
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
          onClick={handlePrint}
          className={`${btnBase} ${btnDefault}`}
          aria-label="印刷"
        >
          🖨️ 印刷
        </button>
      </div>

      {/* ======== BOPツリー本体 ======== */}
      <div
        data-bop-tree
        className="rounded-xl bg-white p-4 shadow ring-1 ring-gray-200 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]"
      >
        <div role="tree" className="relative overflow-x-auto">
          <BopTreeNode
            node={rootNode}
            depth={0}
            isExpanded={isExpandedProp}
            onNodeClick={handleNodeClick}
          />
        </div>
      </div>
    </div>
  );
}
