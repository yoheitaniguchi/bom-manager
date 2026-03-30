import { useEffect, useState } from 'react';
import type { BomNode, ItemType } from '../types';

type Props = {
  node: BomNode;
  depth: number;
  isExpanded?: boolean;
  onNodeClick?: (node: BomNode) => void;
};

// ---- 定数 ----

const INDENT_PX = 24;

/** 品目タイプごとのバッジ設定 */
const TYPE_CONFIG: Record<ItemType, { bg: string; icon: string; label: string }> = {
  FG:  { bg: 'bg-blue-600',   icon: '🏭', label: 'FG'  },
  WIP: { bg: 'bg-orange-500', icon: '⚙️', label: 'WIP' },
  RAW: { bg: 'bg-green-600',  icon: '🌿', label: 'RAW' },
  Etc: { bg: 'bg-gray-500',   icon: '📦', label: 'Etc' },
};

// ---- サブコンポーネント ----

/** 品目タイプバッジ（アイコン + ラベル） */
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

// ---- メインコンポーネント ----

/**
 * BomNode を受け取り、再帰的にツリー表示するコンポーネント。
 * isExpanded が渡された場合はその値で展開状態を上書きし、
 * undefined の場合は内部 state で管理する。
 */
export function TreeNode({ node, depth, isExpanded, onNodeClick }: Props) {
  const hasChildren = node.children.length > 0;

  // 内部展開 state。初期値はルート（depth === 0）のみ展開。
  const [internalExpanded, setInternalExpanded] = useState(depth === 0);

  // 外部から isExpanded が与えられたらそれを優先する
  const expanded = isExpanded !== undefined ? isExpanded : internalExpanded;

  // isExpanded prop が切り替わったとき内部 state も同期させる
  // （prop → state の一方向同期。以降の操作は再び内部 state が担う）
  useEffect(() => {
    if (isExpanded !== undefined) {
      setInternalExpanded(isExpanded);
    }
  }, [isExpanded]);

  function toggleExpand() {
    if (!hasChildren) return;
    setInternalExpanded((prev) => !prev);
  }

  function handleRowClick() {
    toggleExpand();
    onNodeClick?.(node);
  }

  const { item, quantity, unit } = node;
  const yieldVal = node.yield;
  const showYield = yieldVal !== 1.0;

  return (
    <div>
      {/* ノード行 */}
      <div
        role="treeitem"
        aria-expanded={hasChildren ? expanded : undefined}
        tabIndex={0}
        onClick={handleRowClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleRowClick();
          }
        }}
        className="group flex cursor-pointer items-center gap-2 rounded py-1 pr-3 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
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

        {/* 展開インジケーター */}
        <span
          className={`flex h-5 w-5 shrink-0 items-center justify-center text-gray-400 transition-transform duration-200 ${
            hasChildren
              ? expanded
                ? 'rotate-90 text-gray-600'
                : 'rotate-0'
              : ''
          }`}
          aria-hidden="true"
        >
          {hasChildren ? '▶' : ''}
        </span>

        {/* 品目タイプバッジ */}
        <TypeBadge type={item.type} />

        {/* 品目コード */}
        <span className="shrink-0 font-mono text-sm font-bold text-gray-800">
          {item.code}
        </span>

        {/* 品名 */}
        <span className="truncate text-sm text-gray-600">{item.name}</span>

        {/* 右端：数量 + 歩留 */}
        <span className="ml-auto flex shrink-0 items-center gap-2 text-sm text-gray-500">
          <span>
            {quantity} <span className="text-xs">{unit}</span>
          </span>
          {showYield && (
            <span className="font-bold text-red-500" data-testid="yield-highlight">×{yieldVal}</span>
          )}
        </span>
      </div>

      {/* 子ノードエリア（フェードイン） */}
      {hasChildren && (
        <div
          role="group"
          className={`relative transition-opacity duration-200 ${
            expanded ? 'opacity-100' : 'hidden opacity-0'
          }`}
        >
          {node.children.map((child, idx) => (
            <TreeNode
              key={`${child.item.code}-${idx}`}
              node={child}
              depth={depth + 1}
              isExpanded={isExpanded}
              onNodeClick={onNodeClick}
            />
          ))}
        </div>
      )}
    </div>
  );
}
