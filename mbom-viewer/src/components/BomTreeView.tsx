import { useState } from 'react';
import type { BomNode, Item } from '../types';
import { TreeNode } from './TreeNode';

type Props = {
  rootNode: BomNode;
  selectedItem: Item;
  onBack: () => void;
};

/**
 * BOM ツリー全体を管理するコンテナコンポーネント。
 * パンくずリスト・全展開/全折りたたみ・印刷ボタンを提供し、
 * TreeNode を再帰的に表示する。
 */
export function BomTreeView({ rootNode, selectedItem, onBack }: Props) {
  /**
   * TreeNode の isExpanded に渡す値。
   * - true/false: 全展開/全折りたたみ操作中（全ノードに一括適用）
   * - undefined:  個別ノードの内部 state に委ねる
   *
   * 全展開/折りたたみ後に個別ノードをクリックすると undefined にリセットされ、
   * 以降は各ノードが自分の state で展開状態を管理する。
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
  function handleNodeClick(_node: BomNode) {
    setIsExpandedProp(undefined);
    setActiveMode(null);
  }

  function handlePrint() {
    window.print();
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
      <nav aria-label="パンくず" className="mb-4 flex items-center gap-1.5 text-sm print:hidden-back">
        <button
          type="button"
          onClick={onBack}
          className="text-blue-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 print:hidden"
        >
          検索に戻る
        </button>
        <span className="text-gray-400" aria-hidden="true">›</span>
        <span className="font-bold text-gray-800">{selectedItem.code}</span>
        <span className="text-gray-500">{selectedItem.name}</span>
      </nav>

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

      {/* ======== ツリー本体 ======== */}
      <div
        data-bom-tree
        className="rounded-xl bg-white p-4 shadow ring-1 ring-gray-200 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]"
      >
        <div role="tree" className="relative overflow-x-auto">
          <TreeNode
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
