import { useRef, useState } from 'react';
import type { DragEvent, ChangeEvent } from 'react';
import {
  parseItemsCsv,
  parseBomCsv,
  parseProcessesCsv,
  parseBopCsv,
  parseEquipmentsCsv,
  parseSkillsCsv,
  parseProcessResourcesCsv,
} from '../lib/csvParser';
import type { ParsedData, CompareData } from '../types';

type Props = {
  onLoadComplete: (data: ParsedData) => void;
  onError: (message: string) => void;
  onCompareComplete?: (data: CompareData) => void;
};

type UploadMode = 'normal' | 'compare';

type DropZoneProps = {
  icon: string;
  label: string;
  file: File | null;
  onFile: (file: File) => void;
  disabled: boolean;
  testId?: string;
};

// ---- ヘルパー ----

/** ファイルが .csv かどうかを確認する */
function isCsvFile(file: File): boolean {
  return file.name.toLowerCase().endsWith('.csv') || file.type === 'text/csv';
}

// ---- サブコンポーネント ----

/** 個別のファイルドロップゾーン */
function DropZone({ icon, label, file, onFile, disabled, testId }: DropZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!disabled) setIsDragOver(true);
  }

  function handleDragLeave(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragOver(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragOver(false);
    if (disabled) return;
    const dropped = e.dataTransfer.files[0];
    if (dropped) onFile(dropped);
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];
    if (selected) onFile(selected);
    // 同じファイルを再選択できるようにリセット
    e.target.value = '';
  }

  const baseClasses =
    'flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 transition-colors duration-150 select-none';
  const stateClasses = disabled
    ? 'cursor-not-allowed border-gray-200 bg-gray-50 opacity-60'
    : isDragOver
      ? 'cursor-copy border-blue-400 bg-blue-50'
      : file
        ? 'cursor-pointer border-green-400 bg-green-50 hover:bg-green-100'
        : 'cursor-pointer border-gray-300 bg-gray-50 hover:border-blue-300 hover:bg-blue-50';

  return (
    <div
      className={`${baseClasses} ${stateClasses}`}
      onClick={() => !disabled && inputRef.current?.click()}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      role="button"
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      aria-label={`${label} ファイル選択`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv"
        className="hidden"
        onChange={handleChange}
        disabled={disabled}
        data-testid={testId}
      />
      <span className="text-3xl" aria-hidden="true">{icon}</span>
      <span className="text-sm font-semibold text-gray-600">{label}</span>
      {file ? (
        <span className="flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-medium text-green-700 shadow-sm ring-1 ring-green-200">
          <span>✓</span>
          <span className="max-w-[180px] truncate">{file.name}</span>
        </span>
      ) : (
        <span className="text-xs text-gray-400">
          ファイルを選択またはドロップ
        </span>
      )}
    </div>
  );
}

/** 読み込みスピナー */
function Spinner() {
  return (
    <svg
      className="h-4 w-4 animate-spin"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

// ---- メインコンポーネント ----

/**
 * 品目マスタ・M-BOM（必須）、工程マスタ・BOP（任意）、リソース管理（任意）を
 * アップロードするパネル。
 *
 * モード切り替えトグルで「通常モード」と「比較モード」を切り替えられる。
 * - 通常モード: 既存機能（BOM展開・Where-Used・BOP・リソース管理）
 * - 比較モード: 旧BOM・新BOM の4ファイルを読み込んで差分比較
 */
export function FileUploadPanel({ onLoadComplete, onError, onCompareComplete }: Props) {
  const [mode, setMode] = useState<UploadMode>('normal');

  // ======== 通常モード用ファイル ========
  const [itemsFile, setItemsFile]                       = useState<File | null>(null);
  const [bomFile, setBomFile]                           = useState<File | null>(null);
  const [processesFile, setProcessesFile]               = useState<File | null>(null);
  const [bopFile, setBopFile]                           = useState<File | null>(null);
  const [equipmentsFile, setEquipmentsFile]             = useState<File | null>(null);
  const [skillsFile, setSkillsFile]                     = useState<File | null>(null);
  const [processResourcesFile, setProcessResourcesFile] = useState<File | null>(null);
  const [isBopOpen, setIsBopOpen]                       = useState(false);
  const [isResourceOpen, setIsResourceOpen]             = useState(false);

  // ======== 比較モード用ファイル ========
  const [oldItemsFile, setOldItemsFile] = useState<File | null>(null);
  const [oldBomFile, setOldBomFile]     = useState<File | null>(null);
  const [newItemsFile, setNewItemsFile] = useState<File | null>(null);
  const [newBomFile, setNewBomFile]     = useState<File | null>(null);

  // ======== 共通 ========
  const [isLoading, setIsLoading]         = useState(false);
  const [errorMessage, setErrorMessage]   = useState<string | null>(null);

  // ---- 通常モードの状態計算 ----
  const hasBopFiles       = processesFile !== null && bopFile !== null;
  const hasPartialBop     = (processesFile !== null) !== (bopFile !== null);
  const resourceFileCount = [equipmentsFile, skillsFile, processResourcesFile].filter(Boolean).length;
  const hasPartialResource = resourceFileCount > 0 && resourceFileCount < 3;
  const isResourceDisabled = !hasBopFiles || isLoading;

  // ---- モード切り替え（全ファイルリセット） ----
  function handleModeChange(newMode: UploadMode) {
    if (newMode === mode) return;
    setItemsFile(null);
    setBomFile(null);
    setProcessesFile(null);
    setBopFile(null);
    setEquipmentsFile(null);
    setSkillsFile(null);
    setProcessResourcesFile(null);
    setOldItemsFile(null);
    setOldBomFile(null);
    setNewItemsFile(null);
    setNewBomFile(null);
    setIsBopOpen(false);
    setIsResourceOpen(false);
    setErrorMessage(null);
    setMode(newMode);
  }

  // ---- CSV バリデーション付きハンドラ生成 ----
  function makeCsvHandler(
    label: string,
    setter: (f: File) => void,
  ): (file: File) => void {
    return (file: File) => {
      setErrorMessage(null);
      if (!isCsvFile(file)) {
        const msg = `${label}には .csv ファイルを選択してください（選択されたファイル: ${file.name}）`;
        setErrorMessage(msg);
        onError(msg);
        return;
      }
      setter(file);
    };
  }

  // ---- 通常モード ハンドラ ----
  const handleItemsFile            = makeCsvHandler('品目マスタ', setItemsFile);
  const handleBomFile              = makeCsvHandler('M-BOM', setBomFile);
  const handleProcessesFile        = makeCsvHandler('工程マスタ', setProcessesFile);
  const handleBopFile              = makeCsvHandler('BOP', setBopFile);
  const handleEquipmentsFile       = makeCsvHandler('設備マスタ', setEquipmentsFile);
  const handleSkillsFile           = makeCsvHandler('スキルマスタ', setSkillsFile);
  const handleProcessResourcesFile = makeCsvHandler('工程リソース紐づけ', setProcessResourcesFile);

  // ---- 比較モード ハンドラ ----
  const handleOldItemsFile = makeCsvHandler('品目マスタ（旧）', setOldItemsFile);
  const handleOldBomFile   = makeCsvHandler('M-BOM（旧）', setOldBomFile);
  const handleNewItemsFile = makeCsvHandler('品目マスタ（新）', setNewItemsFile);
  const handleNewBomFile   = makeCsvHandler('M-BOM（新）', setNewBomFile);

  // ---- 通常モード：読み込み ----
  async function handleLoad() {
    if (!itemsFile || !bomFile) return;

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const [items, bomRecords] = await Promise.all([
        parseItemsCsv(itemsFile),
        parseBomCsv(bomFile),
      ]);

      const parsed: ParsedData = { items, bomRecords };

      if (processesFile && bopFile) {
        const [processes, bopRecords] = await Promise.all([
          parseProcessesCsv(processesFile),
          parseBopCsv(bopFile),
        ]);
        parsed.processes = processes;
        parsed.bopRecords = bopRecords;

        if (equipmentsFile && skillsFile && processResourcesFile) {
          const [equipments, skills, processResources] = await Promise.all([
            parseEquipmentsCsv(equipmentsFile),
            parseSkillsCsv(skillsFile),
            parseProcessResourcesCsv(processResourcesFile),
          ]);
          parsed.equipments = equipments;
          parsed.skills = skills;
          parsed.processResources = processResources;
        }
      }

      onLoadComplete(parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '読み込み中に予期しないエラーが発生しました';
      setErrorMessage(msg);
      onError(msg);
    } finally {
      setIsLoading(false);
    }
  }

  // ---- 比較モード：読み込み ----
  async function handleCompare() {
    if (!oldItemsFile || !oldBomFile || !newItemsFile || !newBomFile) return;

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const [oldItems, oldBomRecords, newItems, newBomRecords] = await Promise.all([
        parseItemsCsv(oldItemsFile),
        parseBomCsv(oldBomFile),
        parseItemsCsv(newItemsFile),
        parseBomCsv(newBomFile),
      ]);

      const oldParsedData: ParsedData = { items: oldItems, bomRecords: oldBomRecords };
      const newParsedData: ParsedData = { items: newItems, bomRecords: newBomRecords };

      onCompareComplete?.({ oldParsedData, newParsedData });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '読み込み中に予期しないエラーが発生しました';
      setErrorMessage(msg);
      onError(msg);
    } finally {
      setIsLoading(false);
    }
  }

  const canLoad    = itemsFile !== null && bomFile !== null && !isLoading && !hasPartialBop && !hasPartialResource;
  const canCompare = oldItemsFile !== null && oldBomFile !== null && newItemsFile !== null && newBomFile !== null && !isLoading;

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg ring-1 ring-gray-200">

        {/* ======== ヘッダー ======== */}
        <div className="mb-5 text-center">
          <h1 className="text-xl font-bold text-gray-800">M-BOM ツリービューアー</h1>
          <p className="mt-1 text-sm text-gray-500">
            {mode === 'normal'
              ? 'CSVファイルを読み込んでツリーを表示します'
              : '旧BOMと新BOMを比較して差分を表示します'}
          </p>
        </div>

        {/* ======== モード切り替えトグル ======== */}
        <div
          className="mb-6 flex rounded-lg border border-gray-200 bg-gray-100 p-1"
          role="group"
          aria-label="表示モード"
        >
          <button
            type="button"
            onClick={() => handleModeChange('normal')}
            data-testid="mode-normal"
            className={`flex flex-1 items-center justify-center rounded-md py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
              mode === 'normal'
                ? 'bg-white text-gray-800 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
            aria-pressed={mode === 'normal'}
          >
            通常モード
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('compare')}
            data-testid="mode-compare"
            className={`flex flex-1 items-center justify-center gap-1 rounded-md py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
              mode === 'compare'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
            aria-pressed={mode === 'compare'}
          >
            🔄 比較モード
          </button>
        </div>

        {/* ======== 通常モード UI ======== */}
        {mode === 'normal' && (
          <div className="flex flex-col gap-5">
            {/* 必須グループ */}
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                必須
              </p>
              <div className="flex flex-col gap-3">
                <DropZone
                  icon="📋"
                  label="品目マスタ CSV"
                  file={itemsFile}
                  onFile={handleItemsFile}
                  disabled={isLoading}
                  testId="upload-items"
                />
                <DropZone
                  icon="🔗"
                  label="M-BOM CSV"
                  file={bomFile}
                  onFile={handleBomFile}
                  disabled={isLoading}
                  testId="upload-bom"
                />
              </div>
            </div>

            {/* BOP管理グループ（折りたたみ） */}
            <div>
              <button
                type="button"
                onClick={() => setIsBopOpen((prev) => !prev)}
                className="flex w-full items-center justify-between rounded-lg border border-dashed border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-500 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                aria-expanded={isBopOpen}
              >
                <span>⚙️ BOP管理機能を追加する</span>
                <span
                  className={`transition-transform duration-200 ${isBopOpen ? 'rotate-180' : 'rotate-0'}`}
                  aria-hidden="true"
                >
                  ▼
                </span>
              </button>

              {isBopOpen && (
                <div className="mt-3 flex flex-col gap-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    オプション
                  </p>
                  <DropZone
                    icon="⚙️"
                    label="工程マスタ CSV（任意）"
                    file={processesFile}
                    onFile={handleProcessesFile}
                    disabled={isLoading}
                  />
                  <DropZone
                    icon="📋"
                    label="BOP CSV（任意）"
                    file={bopFile}
                    onFile={handleBopFile}
                    disabled={isLoading}
                  />
                </div>
              )}
            </div>

            {/* リソース管理グループ（折りたたみ） */}
            <div className={isResourceDisabled ? 'opacity-60' : ''}>
              <button
                type="button"
                onClick={() => !isResourceDisabled && setIsResourceOpen((prev) => !prev)}
                disabled={isResourceDisabled}
                className={`flex w-full items-center justify-between rounded-lg border border-dashed px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                  isResourceDisabled
                    ? 'cursor-not-allowed border-gray-200 text-gray-400'
                    : 'border-gray-300 text-gray-500 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600'
                }`}
                aria-expanded={isResourceOpen}
              >
                <span className="flex flex-col items-start gap-0.5 text-left">
                  <span>🏭 リソース管理機能を追加する</span>
                  {isResourceDisabled && (
                    <span className="text-[11px] font-normal text-gray-400">
                      BOP管理ファイルを先に読み込んでください
                    </span>
                  )}
                </span>
                <span
                  className={`ml-2 shrink-0 transition-transform duration-200 ${isResourceOpen ? 'rotate-180' : 'rotate-0'}`}
                  aria-hidden="true"
                >
                  ▼
                </span>
              </button>

              {isResourceOpen && !isResourceDisabled && (
                <div className="mt-3 flex flex-col gap-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    オプション
                  </p>
                  <DropZone
                    icon="🏭"
                    label="設備マスタ CSV（任意）"
                    file={equipmentsFile}
                    onFile={handleEquipmentsFile}
                    disabled={isLoading}
                  />
                  <DropZone
                    icon="👤"
                    label="スキルマスタ CSV（任意）"
                    file={skillsFile}
                    onFile={handleSkillsFile}
                    disabled={isLoading}
                  />
                  <DropZone
                    icon="🔗"
                    label="工程リソース紐づけ CSV（任意）"
                    file={processResourcesFile}
                    onFile={handleProcessResourcesFile}
                    disabled={isLoading}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======== 比較モード UI ======== */}
        {mode === 'compare' && (
          <div className="flex flex-col gap-5">
            {/* 旧BOMグループ */}
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                旧BOM（Before）
              </p>
              <div className="flex flex-col gap-3">
                <DropZone
                  icon="📋"
                  label="品目マスタ（旧）"
                  file={oldItemsFile}
                  onFile={handleOldItemsFile}
                  disabled={isLoading}
                  testId="upload-old-items"
                />
                <DropZone
                  icon="🔗"
                  label="M-BOM（旧）"
                  file={oldBomFile}
                  onFile={handleOldBomFile}
                  disabled={isLoading}
                  testId="upload-old-bom"
                />
              </div>
            </div>

            {/* 新BOMグループ */}
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                新BOM（After）
              </p>
              <div className="flex flex-col gap-3">
                <DropZone
                  icon="📋"
                  label="品目マスタ（新）"
                  file={newItemsFile}
                  onFile={handleNewItemsFile}
                  disabled={isLoading}
                  testId="upload-new-items"
                />
                <DropZone
                  icon="🔗"
                  label="M-BOM（新）"
                  file={newBomFile}
                  onFile={handleNewBomFile}
                  disabled={isLoading}
                  testId="upload-new-bom"
                />
              </div>
            </div>
          </div>
        )}

        {/* ======== 警告・エラー（通常モードのみ） ======== */}
        {mode === 'normal' && hasPartialBop && (
          <div
            role="alert"
            className="mt-4 rounded-lg bg-yellow-50 px-4 py-3 text-sm text-yellow-700 ring-1 ring-yellow-200"
          >
            <span className="mr-1">⚠️</span>
            工程マスタとBOPは両方アップロードしてください
          </div>
        )}

        {mode === 'normal' && hasPartialResource && (
          <div
            role="alert"
            className="mt-4 rounded-lg bg-yellow-50 px-4 py-3 text-sm text-yellow-700 ring-1 ring-yellow-200"
          >
            <span className="mr-1">⚠️</span>
            設備マスタ・スキルマスタ・工程リソース紐づけは3ファイルまとめてアップロードしてください
          </div>
        )}

        {/* ======== エラーメッセージ ======== */}
        {errorMessage && (
          <div
            role="alert"
            data-testid="upload-error"
            className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 ring-1 ring-red-200"
          >
            <span className="mr-1 font-semibold">エラー:</span>
            {errorMessage}
          </div>
        )}

        {/* ======== アクションボタン ======== */}
        {mode === 'normal' ? (
          <button
            type="button"
            onClick={handleLoad}
            disabled={!canLoad}
            data-testid="btn-load"
            className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-colors duration-150 ${
              canLoad
                ? 'bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800'
                : 'cursor-not-allowed bg-gray-200 text-gray-400'
            }`}
          >
            {isLoading ? (
              <>
                <Spinner />
                読み込み中...
              </>
            ) : (
              '読み込む'
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCompare}
            disabled={!canCompare}
            data-testid="btn-compare"
            className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-colors duration-150 ${
              canCompare
                ? 'bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800'
                : 'cursor-not-allowed bg-gray-200 text-gray-400'
            }`}
          >
            {isLoading ? (
              <>
                <Spinner />
                読み込み中...
              </>
            ) : (
              '比較する'
            )}
          </button>
        )}
      </div>
    </div>
  );
}
