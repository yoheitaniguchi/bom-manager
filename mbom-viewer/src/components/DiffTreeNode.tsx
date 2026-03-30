import { useEffect, useState } from 'react';
import type { DiffBomNode, DiffType, Item, ItemType } from '../types';
import { DiffBadge } from './DiffBadge';

type Props = {
  node: DiffBomNode;
  depth: number;
  /** 全展開/全折りたたみ制御。undefined のとき内部 state に委ねる */
  isExpanded?: boolean;
  /** 個別ノードがクリックされたとき呼ばれるコールバック */
  onNodeClick?: () => void;
  /** moved ノードの旧親品名解決用マップ */
  oldItemMap?: Map<string, Item>;
};

// ---- 定数 ----

const INDENT_PX = 24;

/** 品目タイプごとのバッジ設定（TreeNode と同一） */
const TYPE_CONFIG: Record<ItemType, { bg: string; icon: string; label: string }> = {
  FG:  { bg: 'bg-blue-600',   icon: '🏭', label: 'FG'  },
  WIP: { bg: 'bg-orange-500', icon: '⚙️', label: 'WIP' },
  RAW: { bg: 'bg-green-600',  icon: '🌿', label: 'RAW' },
  Etc: { bg: 'bg-gray-500',   icon: '📦', label: 'Etc' },
};

/** diffType ごとの行背景色 */
const ROW_BG: Partial<Record<DiffType, string>> = {
  added:    'bg-green-50',
  removed:  'bg-red-50',
  modified: 'bg-orange-50',
  moved:    'bg-purple-50',
};

// ---- サブコンポーネント ----

/** 品目タイプバッジ（TreeNode と同一デザイン） */
function TypeBadge({ type }: { type: ItemType }) {
  const { bg, icon, label } = TYPE_CONFIG[type];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-white ${bg}`}
    >
      <span aria-hidden="true">{icon}</span>
      <span>{label}</span>
    </span>
  );
}

// ---- メインコンポーネント ----

/**
 * DiffBomNode を受け取り、再帰的に差分ツリーを表示するコンポーネント。
 *
 * - 行の背景色は diffType に応じて変わる（added:緑 / removed:赤 / modified:橙 / moved:紫）
 * - modified ノードは数量・歩留の変化を「~~旧値~~ → 新値」形式で表示する
 * - removed ノードもクリックで展開でき、削除された下位ツリーを確認できる
 * - moved ノードは行右端に「旧親：コード（品名）」を表示する
 * - 初期状態は全展開（true）
 * - isExpanded が渡された場合はその値で展開状態を上書きする
 */
export function DiffTreeNode({ node, depth, isExpanded, onNodeClick, oldItemMap }: Props) {
  const hasChildren = node.children.length > 0;

  // 初期状態は展開（true）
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
    if (hasChildren) {
      setInternalExpanded((prev) => !prev);
    }
    onNodeClick?.();
  }

  const { item, diffType, quantity, unit, oldQuantity, oldUnit, oldYield, oldParentCode } = node;
  const yieldVal = node.yield;
  const rowBg = ROW_BG[diffType] ?? '';

  // 数量・単位の変化判定（modified のとき oldQuantity は常に設定される）
  const qtyChanged =
    diffType === 'modified' &&
    oldQuantity !== undefined &&
    (oldQuantity !== quantity || oldUnit !== unit);

  // 歩留の変化判定
  const yieldChanged =
    diffType === 'modified' && oldYield !== undefined && oldYield !== yieldVal;

  // 歩留の表示判定（現在値が 1.0 以外、または変化あり）
  const showYield = yieldVal !== 1.0 || yieldChanged;

  // moved ノードの旧親表示
  const oldParentItem = oldParentCode ? oldItemMap?.get(oldParentCode) : undefined;
  const oldParentDisplay = oldParentCode
    ? oldParentItem
      ? `${oldParentCode}（${oldParentItem.name}）`
      : oldParentCode
    : undefined;

  return (
    <div>
      {/* ======== ノード行 ======== */}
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
        data-diff-type={diffType}
        className={`group flex cursor-pointer items-center gap-2 rounded py-1 pr-3 hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${rowBg}`}
        style={{ paddingLeft: `${depth * INDENT_PX + 4}px` }}
      >
        {/* 縦接続線（depth > 0 のとき表示） */}
        {depth > 0 && (
          <span
            className="pointer-events-none absolute left-0 top-0 h-full border-l-2 border-gray-200"
            style={{ left: `${(depth - 1) * INDENT_PX + 12}px` }}
            aria-hidden="true"
          />
        )}

        {/* 展開インジケーター（アニメーション付き回転） */}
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

        {/* 差分バッジ */}
        <DiffBadge diffType={diffType} size="sm" />

        {/* 品目タイプバッジ */}
        <TypeBadge type={item.type} />

        {/* 品目コード */}
        <span className="shrink-0 font-mono text-sm font-bold text-gray-800">
          {item.code}
        </span>

        {/* 品名 */}
        <span className="truncate text-sm text-gray-600">{item.name}</span>

        {/* 右端：数量・単位 / 歩留 / moved 旧親情報 */}
        <span className="ml-auto flex shrink-0 items-center gap-3 text-sm">
          {/* 数量・単位 */}
          {diffType === 'removed' ? (
            <span className="text-gray-400">
              {quantity} <span className="text-xs">{unit}</span>
            </span>
          ) : qtyChanged ? (
            <span className="flex items-center gap-1 text-gray-700">
              <span className="text-gray-400 line-through">
                {oldQuantity} <span className="text-xs">{oldUnit}</span>
              </span>
              <span className="text-gray-400">→</span>
              <span>
                {quantity} <span className="text-xs">{unit}</span>
              </span>
            </span>
          ) : (
            <span className="text-gray-500">
              {quantity} <span className="text-xs">{unit}</span>
            </span>
          )}

          {/* 歩留 */}
          {showYield && (
            diffType === 'removed' ? (
              <span className="text-gray-400">×{yieldVal}</span>
            ) : yieldChanged ? (
              <span className="flex items-center gap-1">
                <span className="text-gray-400 line-through">×{oldYield}</span>
                <span className="text-gray-400">→</span>
                <span className="font-bold text-red-500">×{yieldVal}</span>
              </span>
            ) : (
              <span className="font-bold text-red-500">×{yieldVal}</span>
            )
          )}

          {/* moved の場合：旧親品目情報 */}
          {diffType === 'moved' && oldParentDisplay && (
            <span className="text-xs text-gray-400">
              旧親：{oldParentDisplay}
            </span>
          )}
        </span>
      </div>

      {/* ======== 子ノードエリア ======== */}
      {hasChildren && (
        <div
          role="group"
          className={`relative transition-opacity duration-200 ${
            expanded ? 'opacity-100' : 'hidden opacity-0'
          }`}
        >
          {node.children.map((child, idx) => (
            <DiffTreeNode
              key={`${child.item.code}-${idx}`}
              node={child}
              depth={depth + 1}
              isExpanded={isExpanded}
              onNodeClick={onNodeClick}
              oldItemMap={oldItemMap}
            />
          ))}
        </div>
      )}
    </div>
  );
}
