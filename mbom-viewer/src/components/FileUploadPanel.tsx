import { useRef, useState } from 'react';
import type { DragEvent, ChangeEvent } from 'react';
import { parseItemsCsv, parseBomCsv } from '../lib/csvParser';
import type { ParsedData } from '../types';

type Props = {
  onLoadComplete: (data: ParsedData) => void;
  onError: (message: string) => void;
};

type DropZoneProps = {
  icon: string;
  label: string;
  file: File | null;
  onFile: (file: File) => void;
  disabled: boolean;
};

/** ファイルが .csv かどうかを確認する */
function isCsvFile(file: File): boolean {
  return file.name.toLowerCase().endsWith('.csv') || file.type === 'text/csv';
}

/** 個別のファイルドロップゾーン */
function DropZone({ icon, label, file, onFile, disabled }: DropZoneProps) {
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

/** 品目マスタ・M-BOM の2ファイルをアップロードするパネル */
export function FileUploadPanel({ onLoadComplete, onError }: Props) {
  const [itemsFile, setItemsFile] = useState<File | null>(null);
  const [bomFile, setBomFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleItemsFile(file: File) {
    setErrorMessage(null);
    if (!isCsvFile(file)) {
      const msg = `品目マスタには .csv ファイルを選択してください（選択されたファイル: ${file.name}）`;
      setErrorMessage(msg);
      onError(msg);
      return;
    }
    setItemsFile(file);
  }

  function handleBomFile(file: File) {
    setErrorMessage(null);
    if (!isCsvFile(file)) {
      const msg = `M-BOM には .csv ファイルを選択してください（選択されたファイル: ${file.name}）`;
      setErrorMessage(msg);
      onError(msg);
      return;
    }
    setBomFile(file);
  }

  async function handleLoad() {
    if (!itemsFile || !bomFile) return;

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const [items, bomRecords] = await Promise.all([
        parseItemsCsv(itemsFile),
        parseBomCsv(bomFile),
      ]);
      onLoadComplete({ items, bomRecords });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '読み込み中に予期しないエラーが発生しました';
      setErrorMessage(msg);
      onError(msg);
    } finally {
      setIsLoading(false);
    }
  }

  const canLoad = itemsFile !== null && bomFile !== null && !isLoading;

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg ring-1 ring-gray-200">
        {/* ヘッダー */}
        <div className="mb-6 text-center">
          <h1 className="text-xl font-bold text-gray-800">M-BOM ツリービューアー</h1>
          <p className="mt-1 text-sm text-gray-500">
            2つのCSVファイルを読み込んでツリーを表示します
          </p>
        </div>

        {/* ファイル選択エリア */}
        <div className="flex flex-col gap-4">
          <DropZone
            icon="📋"
            label="品目マスタ CSV"
            file={itemsFile}
            onFile={handleItemsFile}
            disabled={isLoading}
          />
          <DropZone
            icon="🔗"
            label="M-BOM CSV"
            file={bomFile}
            onFile={handleBomFile}
            disabled={isLoading}
          />
        </div>

        {/* エラーメッセージ */}
        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 ring-1 ring-red-200"
          >
            <span className="mr-1 font-semibold">エラー:</span>
            {errorMessage}
          </div>
        )}

        {/* 読み込みボタン */}
        <button
          type="button"
          onClick={handleLoad}
          disabled={!canLoad}
          className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-colors duration-150 ${
            canLoad
              ? 'bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800'
              : 'cursor-not-allowed bg-gray-200 text-gray-400'
          }`}
        >
          {isLoading ? (
            <>
              {/* スピナー */}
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
              読み込み中...
            </>
          ) : (
            '読み込む'
          )}
        </button>
      </div>
    </div>
  );
}
