import { useMemo, useState } from 'react';
import type { BomCompareResult, Item } from '../types';
import { DiffBadge } from './DiffBadge';
import { DiffTreeNode } from './DiffTreeNode';
import { DiffList } from './DiffList';

type Props = {
  result: BomCompareResult;
  /** moved 時の旧親品名解決用 */
  oldItems: Item[];
  /** 品名解決用（DiffBomNode.item に解決済みのため現在は予約） */
  newItems: Item[];
  onBack: () => void;
};

type Tab = 'tree' | 'list';

/**
 * 差分比較結果全体を表示するコンテナコンポーネント。
 *
 * - パンくずリスト・サマリーカード・凡例・タブ切り替えを提供する
 * - ツリービュータブでは全展開/全折りたたみ・印刷ボタンを提供する
 * - 変更一覧タブでは DiffList を表示する
 * - 印刷時はサマリーカード・凡例・変更一覧テーブルを対象にし、
 *   ツールバー・タブは非表示にする
 */
export function BomCompareView({ result, oldItems, onBack }: Props) {
  const [tab, setTab] = useState<Tab>('tree');

  /**
   * DiffTreeNode の isExpanded に渡す値。
   * - true/false: 全展開/全折りたたみ操作中（全ノードに一括適用）
   * - undefined:  個別ノードの内部 state に委ねる
   */
  const [isExpandedProp, setIsExpandedProp] = useState<boolean | undefined>(undefined);

  /** ツールバーのアクティブボタン表示用 */
  const [activeMode, setActiveMode] = useState<'expand' | 'collapse' | null>(null);

  /** moved ノードの旧親品名解決用マップ */
  const oldItemMap = useMemo(() => {
    const map = new Map<string, Item>();
    for (const item of oldItems) map.set(item.code, item);
    return map;
  }, [oldItems]);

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

  const {
    targetCode,
    totalDiffs,
    addedCount,
    removedCount,
    modifiedCount,
    movedCount,
    diffTree,
    diffList,
  } = result;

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
          比較に戻る
        </button>
        <span className="text-gray-400" aria-hidden="true">›</span>
        <span className="text-gray-700">差分比較：</span>
        <span className="font-mono font-bold text-gray-800">{targetCode}</span>
      </nav>

      {/* ======== サマリーカード ======== */}
      <div className="mb-4 rounded-xl bg-white px-5 py-4 shadow ring-1 ring-gray-200 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]" data-testid="compare-summary">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          {/* 追加 */}
          <div className="flex items-center gap-1.5">
            <span aria-hidden="true">🟢</span>
            <span className="text-sm text-gray-500">追加：</span>
            <span className="text-xl font-bold text-green-600">{addedCount}</span>
            <span className="text-sm text-gray-500">件</span>
          </div>

          <div className="h-5 w-px bg-gray-200" aria-hidden="true" />

          {/* 削除 */}
          <div className="flex items-center gap-1.5">
            <span aria-hidden="true">🔴</span>
            <span className="text-sm text-gray-500">削除：</span>
            <span className="text-xl font-bold text-red-600">{removedCount}</span>
            <span className="text-sm text-gray-500">件</span>
          </div>

          <div className="h-5 w-px bg-gray-200" aria-hidden="true" />

          {/* 変更 */}
          <div className="flex items-center gap-1.5">
            <span aria-hidden="true">🟠</span>
            <span className="text-sm text-gray-500">変更：</span>
            <span className="text-xl font-bold text-orange-600">{modifiedCount}</span>
            <span className="text-sm text-gray-500">件</span>
          </div>

          <div className="h-5 w-px bg-gray-200" aria-hidden="true" />

          {/* 移動 */}
          <div className="flex items-center gap-1.5">
            <span aria-hidden="true">🟣</span>
            <span className="text-sm text-gray-500">移動：</span>
            <span className="text-xl font-bold text-purple-600">{movedCount}</span>
            <span className="text-sm text-gray-500">件</span>
          </div>

          <div className="h-5 w-px bg-gray-200" aria-hidden="true" />

          {/* 合計 */}
          <div className="flex items-center gap-1.5">
            <span className="text-sm text-gray-500">合計変更：</span>
            {totalDiffs === 0 ? (
              <span className="font-bold text-green-600">✅ 変更なし</span>
            ) : (
              <>
                <span className="text-xl font-bold text-gray-800">{totalDiffs}</span>
                <span className="text-sm text-gray-500">件</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ======== 凡例 ======== */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <DiffBadge diffType="added"    size="md" />
        <DiffBadge diffType="removed"  size="md" />
        <DiffBadge diffType="modified" size="md" />
        <DiffBadge diffType="moved"    size="md" />
        <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-gray-500 px-2 py-1 text-xs font-bold tracking-wide text-white">
          ⚪ 変化なし
        </span>
      </div>

      {/* ======== タブ ======== */}
      <div className="mb-4 border-b border-gray-200 print:hidden" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'tree'}
          onClick={() => setTab('tree')}
          data-testid="tab-compare-tree"
          className={`px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400 ${
            tab === 'tree'
              ? 'border-b-2 border-blue-600 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          🌳 ツリービュー
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'list'}
          onClick={() => setTab('list')}
          data-testid="tab-compare-list"
          className={`px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400 ${
            tab === 'list'
              ? 'border-b-2 border-blue-600 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          📋 変更一覧
        </button>
      </div>

      {/* ======== ツリービュー用ツールバー ======== */}
      {tab === 'tree' && (
        <div className="mb-3 flex items-center justify-end gap-2 print:hidden">
          <button
            type="button"
            onClick={expandAll}
            data-testid="btn-expand-all"
            className={`${btnBase} ${activeMode === 'expand' ? btnActive : btnDefault}`}
            aria-pressed={activeMode === 'expand'}
          >
            全展開
          </button>
          <button
            type="button"
            onClick={collapseAll}
            data-testid="btn-collapse-all"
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
      )}

      {/* ======== コンテンツ ======== */}
      {tab === 'tree' ? (
        <div className="rounded-xl bg-white p-4 shadow ring-1 ring-gray-200 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
          {diffTree === null ? (
            <p className="py-6 text-center text-sm text-gray-400">
              ツリーを構築できませんでした
            </p>
          ) : (
            <div role="tree" className="relative overflow-x-auto">
              <DiffTreeNode
                node={diffTree}
                depth={0}
                isExpanded={isExpandedProp}
                onNodeClick={handleNodeClick}
                oldItemMap={oldItemMap}
              />
            </div>
          )}
        </div>
      ) : (
        <DiffList diffList={diffList} />
      )}
    </div>
  );
}
