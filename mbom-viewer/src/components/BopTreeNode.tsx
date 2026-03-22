import { useEffect, useState } from 'react';
import type { BopNode, ItemType } from '../types';
import { BopProcessList } from './BopProcessList';

// ---- 定数 ----

const INDENT_PX = 24;

/** 品目タイプごとのバッジ設定（TreeNode と同じ値） */
const ITEM_TYPE_CONFIG: Record<ItemType, { bg: string; icon: string; label: string }> = {
  FG:  { bg: 'bg-blue-600',   icon: '🏭', label: 'FG'  },
  WIP: { bg: 'bg-orange-500', icon: '⚙️', label: 'WIP' },
  RAW: { bg: 'bg-green-600',  icon: '🌿', label: 'RAW' },
  Etc: { bg: 'bg-gray-500',   icon: '📦', label: 'Etc' },
};

// ---- サブコンポーネント ----

/** 品目タイプバッジ（TreeNode と同一デザイン） */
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

// ---- ヘルパー ----

/** 日数を整数 or 小数点1位の文字列に変換する */
function formatDays(days: number): string {
  if (days === 0) return '0日';
  return days % 1 === 0 ? `${days}日` : `${days.toFixed(1)}日`;
}

// ---- 型定義 ----

type Props = {
  node: BopNode;
  depth: number;
  /** 全展開/全折りたたみ制御。undefined のとき内部 state に委ねる */
  isExpanded?: boolean;
  /** 個別ノードがクリックされたとき呼ばれるコールバック */
  onNodeClick?: () => void;
};

// ---- メインコンポーネント ----

/**
 * BopNode を受け取り、再帰的にBOPツリーを表示するコンポーネント。
 *
 * - 初期状態は展開（true）。
 * - isExpanded が渡された場合はその値で展開状態を上書きし、
 *   undefined の場合は内部 state で管理する。
 * - ヘッダー行クリックで工程一覧と子ノードを展開/折りたたむ。
 */
export function BopTreeNode({ node, depth, isExpanded, onNodeClick }: Props) {
  // BOP ノードは常に展開可能（工程リストを表示するため）
  const hasChildren = node.children.length > 0;
  const showLT = node.totalLeadTime > 0 || node.cumulativeLeadTime > 0;

  // 内部展開 state。BopTreeNode は全ノード初期展開。
  const [internalExpanded, setInternalExpanded] = useState(true);

  // 外部から isExpanded が与えられたらそれを優先する
  const expanded = isExpanded !== undefined ? isExpanded : internalExpanded;

  // isExpanded prop が切り替わったとき内部 state も同期させる
  useEffect(() => {
    if (isExpanded !== undefined) {
      setInternalExpanded(isExpanded);
    }
  }, [isExpanded]);

  function handleRowClick() {
    setInternalExpanded((prev) => !prev);
    onNodeClick?.();
  }

  const { item } = node;

  return (
    <div>
      {/* ノード行 */}
      <div
        role="treeitem"
        aria-expanded={expanded}
        tabIndex={0}
        onClick={handleRowClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleRowClick();
          }
        }}
        className="group flex cursor-pointer items-center gap-2 rounded py-1.5 pr-3 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        style={{ paddingLeft: `${depth * INDENT_PX + 4}px` }}
      >
        {/* 深さに応じた縦接続線（depth > 0 のとき表示） */}
        {depth > 0 && (
          <span
            className="pointer-events-none absolute left-0 top-0 h-full border-l-2 border-gray-200"
            style={{ left: `${(depth - 1) * INDENT_PX + 12}px` }}
            aria-hidden="true"
          />
        )}

        {/* 展開インジケーター（アニメーション付き） */}
        <span
          className={`flex h-5 w-5 shrink-0 items-center justify-center text-gray-400 transition-transform duration-200 ${
            expanded ? 'rotate-90 text-gray-600' : 'rotate-0'
          }`}
          aria-hidden="true"
        >
          ▶
        </span>

        {/* 品目タイプバッジ */}
        <ItemTypeBadge type={item.type} />

        {/* 品目コード */}
        <span className="shrink-0 font-mono text-sm font-bold text-gray-800">
          {item.code}
        </span>

        {/* 品名 */}
        <span className="truncate text-sm text-gray-600">{item.name}</span>

        {/* L/T サマリー（累積L/T が 0 より大きい場合のみ表示） */}
        {showLT && (
          <span className="ml-auto shrink-0 text-xs text-gray-500">
            工程計：{formatDays(node.totalLeadTime)}
            {' ／ '}
            累積：{formatDays(node.cumulativeLeadTime)}
          </span>
        )}
      </div>

      {/* 展開エリア（フェードイン） */}
      <div
        role="group"
        className={`relative transition-opacity duration-200 ${
          expanded ? 'opacity-100' : 'hidden opacity-0'
        }`}
      >
        {/* 工程リスト */}
        <BopProcessList
          processes={node.processes}
          totalLeadTime={node.totalLeadTime}
          cumulativeLeadTime={node.cumulativeLeadTime}
        />

        {/* 子の BopTreeNode（再帰） */}
        {hasChildren &&
          node.children.map((child, idx) => (
            <BopTreeNode
              key={`${child.item.code}-${idx}`}
              node={child}
              depth={depth + 1}
              isExpanded={isExpanded}
              onNodeClick={onNodeClick}
            />
          ))}
      </div>
    </div>
  );
}
