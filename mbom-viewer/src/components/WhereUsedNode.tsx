import { useEffect, useState } from 'react';
import type { WhereUsedNode as WhereUsedNodeType, ItemType } from '../types';

type Props = {
  node: WhereUsedNodeType;
  depth: number;
  /** 全展開/全折りたたみ制御。undefined のとき内部 state に委ねる */
  isExpanded?: boolean;
  /** 個別ノードがクリックされたとき呼ばれるコールバック */
  onNodeClick?: () => void;
};

// ---- 定数 ----

const INDENT_PX = 24;

/** 品目タイプごとのバッジ設定（TreeNode と同じ値） */
const TYPE_CONFIG: Record<ItemType, { bg: string; icon: string; label: string }> = {
  FG:  { bg: 'bg-blue-600',   icon: '🏭', label: 'FG'  },
  WIP: { bg: 'bg-orange-500', icon: '⚙️', label: 'WIP' },
  RAW: { bg: 'bg-green-600',  icon: '🌿', label: 'RAW' },
  Etc: { bg: 'bg-gray-500',   icon: '📦', label: 'Etc' },
};

// ---- サブコンポーネント ----

/** 品目タイプバッジ（TreeNode と同一デザイン） */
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
 * WhereUsedNode を受け取り、再帰的に上位経路を表示するコンポーネント。
 *
 * - 初期状態は全ノード展開。
 * - 各ノードをクリックすると上位経路を展開/折りたたむ。
 * - parents が空のノード（FG 到達）はクリック不可。
 * - isExpanded が渡された場合はその値で展開状態を上書きし、
 *   undefined の場合は内部 state で管理する。
 */
export function WhereUsedNode({ node, depth, isExpanded, onNodeClick }: Props) {
  const hasParents = node.parents.length > 0;
  /** FG に到達した葉ノード（parents が空）か否か */
  const isFgLeaf = !hasParents;

  // 内部展開 state。WhereUsed は初期全展開。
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
    if (isFgLeaf) return; // FG 到達ノードはクリック無効
    setInternalExpanded((prev) => !prev);
    onNodeClick?.();
  }

  const { item, quantity, unit } = node;
  const yieldVal = node.yield;
  const showYield = yieldVal !== 1.0;

  return (
    <div>
      {/* ノード行 */}
      <div
        role="treeitem"
        aria-expanded={hasParents ? expanded : undefined}
        tabIndex={0}
        onClick={handleRowClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleRowClick();
          }
        }}
        className={`group flex items-center gap-2 rounded py-1 pr-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
          isFgLeaf
            ? 'bg-blue-50 hover:bg-blue-100'
            : 'cursor-pointer hover:bg-gray-100'
        }`}
        style={{ paddingLeft: `${depth * INDENT_PX + 4}px` }}
      >
        {/* 深さに応じた縦接続線 */}
        {depth > 0 && (
          <span
            className="pointer-events-none absolute left-0 top-0 h-full border-l-2 border-gray-200"
            style={{ left: `${(depth - 1) * INDENT_PX + 12}px` }}
            aria-hidden="true"
          />
        )}

        {/* 上位方向アイコン。FG 到達時は 🏁 */}
        <span
          className="flex h-5 w-5 shrink-0 items-center justify-center text-sm text-gray-400"
          aria-hidden="true"
        >
          {isFgLeaf ? '🏁' : '↑'}
        </span>

        {/* 品目タイプバッジ */}
        <TypeBadge type={item.type} />

        {/* 品目コード */}
        <span className="shrink-0 font-mono text-sm font-bold text-gray-800">
          {item.code}
        </span>

        {/* 品名 */}
        <span className="truncate text-sm text-gray-600">{item.name}</span>

        {/* 右端：使用数量 + 歩留 */}
        <span className="ml-auto flex shrink-0 items-center gap-2 text-sm text-gray-500">
          <span>
            使用数量：{quantity}{' '}
            <span className="text-xs">{unit}</span>
          </span>
          {showYield && (
            <span className="font-bold text-red-500">×{yieldVal}</span>
          )}
        </span>
      </div>

      {/* 上位経路エリア */}
      {hasParents && (
        <div
          role="group"
          className={`relative transition-opacity duration-200 ${
            expanded ? 'opacity-100' : 'hidden opacity-0'
          }`}
        >
          {node.parents.map((parent, idx) => (
            <WhereUsedNode
              key={`${parent.item.code}-${idx}`}
              node={parent}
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
