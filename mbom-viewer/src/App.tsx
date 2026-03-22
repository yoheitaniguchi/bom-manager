import { useState } from 'react';
import { FileUploadPanel } from './components/FileUploadPanel';
import { ItemSearchBox } from './components/ItemSearchBox';
import { BomTreeView } from './components/BomTreeView';
import { WhereUsedView } from './components/WhereUsedView';
import { buildBomTree } from './lib/bomBuilder';
import { buildWhereUsedTree } from './lib/whereUsedBuilder';
import type { BomNode, Item, ParsedData, WhereUsedResult } from './types';

type AppState = 'upload' | 'search' | 'tree' | 'whereused';
type SearchTab = 'bom' | 'whereused';

export default function App() {
  const [appState, setAppState] = useState<AppState>('upload');
  const [parsedData, setParsedData] = useState<ParsedData | null>(null);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [bomTree, setBomTree] = useState<BomNode | null>(null);
  const [whereUsedResult, setWhereUsedResult] = useState<WhereUsedResult | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<SearchTab>('bom');

  function handleLoadComplete(data: ParsedData) {
    setParsedData(data);
    setAppState('search');
    setErrorBanner(null);
  }

  function handleError(message: string) {
    setErrorBanner(message);
  }

  /** BOM展開タブ: 品目選択 → BOM ツリーを構築して tree 状態へ */
  function handleBomSelect(item: Item) {
    if (!parsedData) return;
    const tree = buildBomTree(item.code, parsedData.items, parsedData.bomRecords);
    setSelectedItem(item);
    setBomTree(tree);
    setAppState('tree');
    setErrorBanner(null);
  }

  /** Where-Used タブ: 品目選択 → Where-Used ツリーを構築して whereused 状態へ */
  function handleWhereUsedSelect(item: Item) {
    if (!parsedData) return;
    const result = buildWhereUsedTree(item.code, parsedData.items, parsedData.bomRecords);
    setWhereUsedResult(result);
    setAppState('whereused');
    setErrorBanner(null);
  }

  /** BomTreeView の「検索に戻る」→ BOM展開タブをアクティブにして search 状態へ */
  function handleBackToSearch() {
    setAppState('search');
    setSelectedItem(null);
    setBomTree(null);
    setActiveTab('bom');
  }

  /** WhereUsedView の「検索に戻る」→ Where-Used タブをアクティブにして search 状態へ */
  function handleBackFromWhereUsed() {
    setAppState('search');
    setWhereUsedResult(null);
    setActiveTab('whereused');
  }

  /** タブ切り替え（各タブの ItemSearchBox は key で強制リマウントしてリセット） */
  function handleTabChange(tab: SearchTab) {
    setActiveTab(tab);
  }

  // BOM展開タブ: FG のみ候補に表示
  const bomItems = parsedData?.items.filter((i) => i.type === 'FG') ?? [];
  // Where-Used タブ: WIP・RAW のみ候補に表示
  const whereUsedItems =
    parsedData?.items.filter((i) => i.type === 'WIP' || i.type === 'RAW') ?? [];

  // 検索エリア（タブ+検索ボックス）を表示するか
  const showSearchArea = appState === 'search' || appState === 'tree';

  // タブのスタイルを計算するヘルパー
  function tabClass(tab: SearchTab) {
    const isActive = activeTab === tab;
    return [
      'px-4 py-2 text-sm transition-colors',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400',
      isActive
        ? 'border-b-2 border-blue-600 font-bold text-blue-600'
        : 'font-medium text-gray-500 hover:text-gray-700',
    ].join(' ');
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* ======== エラーバナー ======== */}
      {errorBanner && (
        <div
          role="alert"
          className="flex items-start gap-3 bg-red-600 px-4 py-3 text-sm text-white shadow"
        >
          <span className="flex-1">{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="shrink-0 rounded p-0.5 hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label="エラーを閉じる"
          >
            ✕
          </button>
        </div>
      )}

      {/* ======== アップロード画面 ======== */}
      {appState === 'upload' && (
        <FileUploadPanel onLoadComplete={handleLoadComplete} onError={handleError} />
      )}

      {/* ======== 検索・BOMツリー画面 ======== */}
      {showSearchArea && (
        <div className="mx-auto max-w-4xl px-4 py-8">
          {/* ヘッダー */}
          <header className="mb-6">
            <h1 className="text-2xl font-bold text-gray-800">M-BOM ツリービューアー</h1>
            {parsedData && (
              <p className="mt-1 text-sm text-gray-500">
                品目マスタ {parsedData.items.length} 件 ／ BOM {parsedData.bomRecords.length} 件
              </p>
            )}
          </header>

          {/* タブ + 検索ボックス */}
          {parsedData && (
            <div className="mb-6">
              {/* タブ */}
              <div
                role="tablist"
                aria-label="検索モード"
                className="mb-3 flex border-b border-gray-200"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'bom'}
                  onClick={() => handleTabChange('bom')}
                  className={tabClass('bom')}
                >
                  🔽 BOM展開
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'whereused'}
                  onClick={() => handleTabChange('whereused')}
                  className={tabClass('whereused')}
                >
                  🔍 Where-Used
                </button>
              </div>

              {/* 検索ボックス
                  タブごとに key を変えることで ItemSearchBox を強制リマウントし、
                  内部の入力状態をリセットする */}
              {activeTab === 'bom' ? (
                <ItemSearchBox
                  key="bom-search"
                  items={bomItems}
                  onSelect={handleBomSelect}
                />
              ) : (
                <ItemSearchBox
                  key="whereused-search"
                  items={whereUsedItems}
                  onSelect={handleWhereUsedSelect}
                />
              )}
            </div>
          )}

          {/* BOM ツリー表示 */}
          {appState === 'tree' && (
            <>
              {bomTree && selectedItem ? (
                <BomTreeView
                  rootNode={bomTree}
                  selectedItem={selectedItem}
                  onBack={handleBackToSearch}
                />
              ) : (
                <p className="py-8 text-center text-sm text-gray-400">
                  BOM データが見つかりません
                </p>
              )}
            </>
          )}

          {/* 検索画面の初期ガイド */}
          {appState === 'search' && activeTab === 'bom' && (
            <div className="rounded-xl border-2 border-dashed border-gray-200 py-16 text-center text-sm text-gray-400">
              上の検索ボックスから品目を選択するとBOMツリーを表示します
            </div>
          )}
          {appState === 'search' && activeTab === 'whereused' && (
            <div className="rounded-xl border-2 border-dashed border-gray-200 py-16 text-center text-sm text-gray-400">
              上の検索ボックスからWIP・RAW品目を選択するとWhere-Used結果を表示します
            </div>
          )}
        </div>
      )}

      {/* ======== Where-Used 結果画面 ======== */}
      {appState === 'whereused' && whereUsedResult && (
        <div className="mx-auto max-w-4xl px-4 py-8">
          <header className="mb-6">
            <h1 className="text-2xl font-bold text-gray-800">M-BOM ツリービューアー</h1>
            {parsedData && (
              <p className="mt-1 text-sm text-gray-500">
                品目マスタ {parsedData.items.length} 件 ／ BOM {parsedData.bomRecords.length} 件
              </p>
            )}
          </header>
          <WhereUsedView result={whereUsedResult} onBack={handleBackFromWhereUsed} />
        </div>
      )}
    </div>
  );
}
