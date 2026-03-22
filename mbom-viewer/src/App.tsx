import { useState } from 'react';
import { FileUploadPanel } from './components/FileUploadPanel';
import { ItemSearchBox } from './components/ItemSearchBox';
import { BomTreeView } from './components/BomTreeView';
import { BopTreeView } from './components/BopTreeView';
import { WhereUsedView } from './components/WhereUsedView';
import { buildBomTree } from './lib/bomBuilder';
import { buildBopTree } from './lib/bopBuilder';
import { buildWhereUsedTree } from './lib/whereUsedBuilder';
import type { BomNode, BopNode, Item, ParsedData, WhereUsedResult } from './types';

type AppState = 'upload' | 'search' | 'tree' | 'whereused';
type SearchTab = 'bom' | 'whereused';
type TreeTab = 'bom' | 'bop';

export default function App() {
  const [appState, setAppState]           = useState<AppState>('upload');
  const [parsedData, setParsedData]       = useState<ParsedData | null>(null);
  const [selectedItem, setSelectedItem]   = useState<Item | null>(null);
  const [bomTree, setBomTree]             = useState<BomNode | null>(null);
  const [bopNode, setBopNode]             = useState<BopNode | null>(null);
  const [whereUsedResult, setWhereUsedResult] = useState<WhereUsedResult | null>(null);
  const [errorBanner, setErrorBanner]     = useState<string | null>(null);
  const [activeTab, setActiveTab]         = useState<SearchTab>('bom');
  const [treeTab, setTreeTab]             = useState<TreeTab>('bom');

  function handleLoadComplete(data: ParsedData) {
    setParsedData(data);
    setAppState('search');
    setErrorBanner(null);
  }

  function handleError(message: string) {
    setErrorBanner(message);
  }

  /** BOM展開タブ: 品目選択 → BOM / BOP ツリーを構築して tree 状態へ */
  function handleBomSelect(item: Item) {
    if (!parsedData) return;
    const tree = buildBomTree(item.code, parsedData.items, parsedData.bomRecords);
    setSelectedItem(item);
    setBomTree(tree);

    // BOP データが両方揃っている場合は BOP ツリーも構築する
    if (parsedData.processes && parsedData.bopRecords) {
      const bop = buildBopTree(
        item.code,
        parsedData.items,
        parsedData.bomRecords,
        parsedData.bopRecords,
        parsedData.processes,
      );
      setBopNode(bop);
    } else {
      setBopNode(null);
    }

    setTreeTab('bom'); // 新しい品目を選択したら BOM タブに戻す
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

  /** ツリー画面の「検索に戻る」→ BOM展開タブをアクティブにして search 状態へ */
  function handleBackToSearch() {
    setAppState('search');
    setSelectedItem(null);
    setBomTree(null);
    setBopNode(null);
    setTreeTab('bom');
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

  // BOP タブを使えるか（BOP データ読み込み済み かつ bopNode が構築済み）
  const hasBopTab = bopNode !== null;

  // 検索タブのスタイルを計算するヘルパー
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

  // ツリータブのスタイルを計算するヘルパー
  function treeTabClass(tab: TreeTab) {
    const isActive = treeTab === tab;
    const isDisabled = tab === 'bop' && !hasBopTab;
    return [
      'px-4 py-2 text-sm transition-colors',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400',
      isDisabled
        ? 'cursor-not-allowed text-gray-300'
        : isActive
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
                {parsedData.processes && (
                  <span> ／ 工程マスタ {parsedData.processes.length} 件</span>
                )}
                {parsedData.bopRecords && (
                  <span> ／ BOP {parsedData.bopRecords.length} 件</span>
                )}
              </p>
            )}
          </header>

          {/* 検索タブ + 検索ボックス */}
          {parsedData && (
            <div className="mb-6">
              {/* 検索タブ */}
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

          {/* ======== BOM / BOP ツリー画面 ======== */}
          {appState === 'tree' && (
            <>
              {bomTree && selectedItem ? (
                <>
                  {/* 共通パンくずリスト */}
                  <nav
                    aria-label="パンくず"
                    className="mb-3 flex items-center gap-1.5 text-sm print:hidden"
                  >
                    <button
                      type="button"
                      onClick={handleBackToSearch}
                      className="text-blue-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                    >
                      検索に戻る
                    </button>
                    <span className="text-gray-400" aria-hidden="true">›</span>
                    <span className="font-bold text-gray-800">{selectedItem.code}</span>
                    <span className="text-gray-500">{selectedItem.name}</span>
                  </nav>

                  {/* ツリータブ（BOM / BOP） */}
                  <div
                    role="tablist"
                    aria-label="ツリー表示モード"
                    className="mb-4 flex border-b border-gray-200"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={treeTab === 'bom'}
                      onClick={() => setTreeTab('bom')}
                      className={treeTabClass('bom')}
                    >
                      📦 部品構成（M-BOM）
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={treeTab === 'bop'}
                      disabled={!hasBopTab}
                      title={
                        !hasBopTab
                          ? '工程マスタとBOPファイルを読み込むと利用できます'
                          : undefined
                      }
                      onClick={() => {
                        if (hasBopTab) setTreeTab('bop');
                      }}
                      className={treeTabClass('bop')}
                    >
                      ⚙️ 工程・L/T（BOP）
                    </button>
                  </div>

                  {/* タブコンテンツ */}
                  {treeTab === 'bom' && (
                    <BomTreeView rootNode={bomTree} />
                  )}
                  {treeTab === 'bop' && (
                    bopNode ? (
                      <BopTreeView rootNode={bopNode} />
                    ) : (
                      <p className="py-8 text-center text-sm text-gray-400">
                        BOPデータが登録されていません
                      </p>
                    )
                  )}
                </>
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
