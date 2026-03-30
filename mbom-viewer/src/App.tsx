import { useState } from 'react';
import { FileUploadPanel } from './components/FileUploadPanel';
import { ItemSearchBox } from './components/ItemSearchBox';
import { BomTreeView } from './components/BomTreeView';
import { BopTreeView } from './components/BopTreeView';
import { WhereUsedView } from './components/WhereUsedView';
import { BomCompareView } from './components/BomCompareView';
import { buildBomTree } from './lib/bomBuilder';
import { buildBopTree } from './lib/bopBuilder';
import { buildResourceMap } from './lib/resourceResolver';
import { buildWhereUsedTree } from './lib/whereUsedBuilder';
import { compareBom } from './lib/bomDiffBuilder';
import type {
  BomNode,
  BopNode,
  BomCompareResult,
  CompareData,
  Item,
  ParsedData,
  WhereUsedResult,
} from './types';

type AppState = 'upload' | 'search' | 'tree' | 'whereused' | 'compare';
type SearchTab = 'bom' | 'whereused';
type TreeTab = 'bom' | 'bop';

export default function App() {
  // ======== 通常モード state ========
  const [appState, setAppState]               = useState<AppState>('upload');
  const [parsedData, setParsedData]           = useState<ParsedData | null>(null);
  const [selectedItem, setSelectedItem]       = useState<Item | null>(null);
  const [bomTree, setBomTree]                 = useState<BomNode | null>(null);
  const [bopNode, setBopNode]                 = useState<BopNode | null>(null);
  const [whereUsedResult, setWhereUsedResult] = useState<WhereUsedResult | null>(null);
  const [errorBanner, setErrorBanner]         = useState<string | null>(null);
  const [activeTab, setActiveTab]             = useState<SearchTab>('bom');
  const [treeTab, setTreeTab]                 = useState<TreeTab>('bom');

  // ======== 比較モード state ========
  const [compareData, setCompareData]               = useState<CompareData | null>(null);
  const [compareResult, setCompareResult]           = useState<BomCompareResult | null>(null);
  const [compareTargetItem, setCompareTargetItem]   = useState<Item | null>(null);

  // 比較モード中かどうか
  const isCompareMode = compareData !== null;

  // ======== 全リセット ========
  function handleReset() {
    setParsedData(null);
    setCompareData(null);
    setCompareResult(null);
    setCompareTargetItem(null);
    setSelectedItem(null);
    setBomTree(null);
    setBopNode(null);
    setWhereUsedResult(null);
    setErrorBanner(null);
    setActiveTab('bom');
    setTreeTab('bom');
    setAppState('upload');
  }

  // ======== 通常モード ハンドラ ========

  function handleLoadComplete(data: ParsedData) {
    setParsedData(data);
    setCompareData(null);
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

    if (parsedData.processes && parsedData.bopRecords) {
      const resourceMap =
        parsedData.equipments && parsedData.skills && parsedData.processResources
          ? buildResourceMap(
              parsedData.processResources,
              parsedData.equipments,
              parsedData.skills,
            )
          : undefined;

      const bop = buildBopTree(
        item.code,
        parsedData.items,
        parsedData.bomRecords,
        parsedData.bopRecords,
        parsedData.processes,
        resourceMap,
      );
      setBopNode(bop);
    } else {
      setBopNode(null);
    }

    setTreeTab('bom');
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

  function handleTabChange(tab: SearchTab) {
    setActiveTab(tab);
  }

  // ======== 比較モード ハンドラ ========

  function handleCompareComplete(data: CompareData) {
    setCompareData(data);
    setParsedData(null);
    setAppState('search');
    setErrorBanner(null);
  }

  /** 比較モードで FG 選択 → compareBom を実行して 'compare' 状態へ */
  function handleCompareSelect(item: Item) {
    if (!compareData) return;
    try {
      const result = compareBom(item.code, {
        oldItems: compareData.oldParsedData.items,
        oldBomRecords: compareData.oldParsedData.bomRecords,
        newItems: compareData.newParsedData.items,
        newBomRecords: compareData.newParsedData.bomRecords,
      });
      if (!result) {
        setErrorBanner(
          `${item.code}（${item.name}）の比較データが見つかりませんでした。旧BOMまたは新BOMに品目が存在するか確認してください。`,
        );
        return;
      }
      setCompareResult(result);
      setCompareTargetItem(item);
      setAppState('compare');
      setErrorBanner(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '比較中に予期しないエラーが発生しました';
      setErrorBanner(msg);
    }
  }

  /** BomCompareView の「比較に戻る」→ 比較モードの search 状態へ */
  function handleBackFromCompare() {
    setAppState('search');
    setCompareResult(null);
    setCompareTargetItem(null);
  }

  // ======== 派生値 ========

  // 通常モードの BOM展開用 FG 品目
  const bomItems = parsedData?.items.filter((i) => i.type === 'FG') ?? [];
  // 通常モードの Where-Used 用 WIP・RAW 品目
  const whereUsedItems =
    parsedData?.items.filter((i) => i.type === 'WIP' || i.type === 'RAW') ?? [];
  // 比較モード用: 新BOM の FG 品目
  const compareItems =
    compareData?.newParsedData.items.filter((i) => i.type === 'FG') ?? [];

  // 通常モードの検索・ツリーエリアを表示するか
  const showNormalSearchArea =
    (appState === 'search' || appState === 'tree') && !isCompareMode;

  // BOP タブを使えるか（BOP データ読み込み済み かつ bopNode が構築済み）
  const hasBopTab = bopNode !== null;

  // リソースデータが読み込まれているか
  const hasResourceData =
    parsedData?.equipments != null &&
    parsedData?.skills != null &&
    parsedData?.processResources != null;

  // ======== スタイルヘルパー ========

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

  const btnReset =
    'rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 active:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400';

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
        <FileUploadPanel
          onLoadComplete={handleLoadComplete}
          onError={handleError}
          onCompareComplete={handleCompareComplete}
        />
      )}

      {/* ======== 通常モード：検索・BOMツリー画面 ======== */}
      {showNormalSearchArea && (
        <div className="mx-auto max-w-4xl px-4 py-8">
          {/* ヘッダー */}
          <header className="mb-6">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-2xl font-bold text-gray-800">M-BOM ツリービューアー</h1>
                {parsedData && (
                  <p className="mt-1 text-sm text-gray-500" data-testid="data-summary">
                    品目マスタ {parsedData.items.length} 件 ／ BOM {parsedData.bomRecords.length} 件
                    {parsedData.processes && (
                      <span> ／ 工程マスタ {parsedData.processes.length} 件</span>
                    )}
                    {parsedData.bopRecords && (
                      <span> ／ BOP {parsedData.bopRecords.length} 件</span>
                    )}
                  </p>
                )}
              </div>
              <button type="button" onClick={handleReset} className={btnReset} data-testid="btn-reset">
                最初からやり直す
              </button>
            </div>
          </header>

          {/* 検索タブ + 検索ボックス */}
          {parsedData && (
            <div className="mb-6">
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
                  data-testid="tab-bom"
                  className={tabClass('bom')}
                >
                  🔽 BOM展開
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'whereused'}
                  onClick={() => handleTabChange('whereused')}
                  data-testid="tab-whereused"
                  className={tabClass('whereused')}
                >
                  🔍 Where-Used
                </button>
              </div>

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

          {/* BOM / BOP ツリー */}
          {appState === 'tree' && (
            <>
              {bomTree && selectedItem ? (
                <>
                  <nav
                    aria-label="パンくず"
                    className="mb-3 flex items-center gap-1.5 text-sm print:hidden"
                  >
                    <button
                      type="button"
                      onClick={handleBackToSearch}
                      data-testid="btn-back-to-search"
                      className="text-blue-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                    >
                      検索に戻る
                    </button>
                    <span className="text-gray-400" aria-hidden="true">›</span>
                    <span className="font-bold text-gray-800">{selectedItem.code}</span>
                    <span className="text-gray-500">{selectedItem.name}</span>
                  </nav>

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
                      <span className="flex items-center gap-2">
                        <span>⚙️ 工程・L/T（BOP）</span>
                        {treeTab === 'bop' && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              hasResourceData
                                ? 'bg-green-100 text-green-700'
                                : 'bg-gray-100 text-gray-400'
                            }`}
                          >
                            {hasResourceData ? '🏭 リソースあり' : '🏭 リソースなし'}
                          </span>
                        )}
                      </span>
                    </button>
                  </div>

                  {treeTab === 'bom' && <BomTreeView rootNode={bomTree} />}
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

      {/* ======== 通常モード：Where-Used 結果画面 ======== */}
      {appState === 'whereused' && whereUsedResult && !isCompareMode && (
        <div className="mx-auto max-w-4xl px-4 py-8">
          <header className="mb-6">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-2xl font-bold text-gray-800">M-BOM ツリービューアー</h1>
                {parsedData && (
                  <p className="mt-1 text-sm text-gray-500">
                    品目マスタ {parsedData.items.length} 件 ／ BOM {parsedData.bomRecords.length} 件
                  </p>
                )}
              </div>
              <button type="button" onClick={handleReset} className={btnReset}>
                最初からやり直す
              </button>
            </div>
          </header>
          <WhereUsedView result={whereUsedResult} onBack={handleBackFromWhereUsed} />
        </div>
      )}

      {/* ======== 比較モード：品番選択画面 ======== */}
      {appState === 'search' && isCompareMode && (
        <div className="mx-auto max-w-4xl px-4 py-8">
          {/* ヘッダー */}
          <header className="mb-6">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-2xl font-bold text-gray-800">M-BOM ツリービューアー</h1>
                {compareData && (
                  <p className="mt-1 text-sm text-gray-500">
                    新BOM：品目マスタ {compareData.newParsedData.items.length} 件 ／
                    BOM {compareData.newParsedData.bomRecords.length} 件
                  </p>
                )}
              </div>
              <button type="button" onClick={handleReset} className={btnReset}>
                最初からやり直す
              </button>
            </div>
          </header>

          {/* 比較モードバッジ + タイトル */}
          <div className="mb-5 flex items-center gap-3">
            <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-700">
              🔄 比較モード
            </span>
            <h2 className="text-lg font-semibold text-gray-700">比較する品番を選択</h2>
          </div>

          {/* 検索ボックス（新BOM の FGのみ） */}
          <div className="mb-6">
            <ItemSearchBox
              key="compare-search"
              items={compareItems}
              onSelect={handleCompareSelect}
            />
          </div>

          {/* ガイド */}
          <div className="rounded-xl border-2 border-dashed border-gray-200 py-16 text-center text-sm text-gray-400">
            上の検索ボックスからFG品目を選択すると差分比較を行います
          </div>
        </div>
      )}

      {/* ======== 比較モード：差分比較結果画面 ======== */}
      {appState === 'compare' && compareResult && compareData && (
        <div className="mx-auto max-w-4xl px-4 py-8">
          {/* ヘッダー */}
          <header className="mb-6">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-2xl font-bold text-gray-800">M-BOM ツリービューアー</h1>
                {compareTargetItem && (
                  <p className="mt-1 text-sm text-gray-500">
                    <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">
                      🔄 比較モード
                    </span>
                    {' '}
                    {compareTargetItem.code} {compareTargetItem.name}
                  </p>
                )}
              </div>
              <button type="button" onClick={handleReset} className={btnReset}>
                最初からやり直す
              </button>
            </div>
          </header>

          <BomCompareView
            result={compareResult}
            oldItems={compareData.oldParsedData.items}
            newItems={compareData.newParsedData.items}
            onBack={handleBackFromCompare}
          />
        </div>
      )}
    </div>
  );
}
