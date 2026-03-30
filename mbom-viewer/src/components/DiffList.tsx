import { useState } from 'react';
import type { BomDiff, DiffType } from '../types';
import { DiffBadge } from './DiffBadge';

type Props = {
  diffList: BomDiff[];
};

type FilterKey = 'all' | DiffType;

// ---- 定数 ----

const FILTER_OPTIONS: Array<{
  key: FilterKey;
  label: string;
  diffType?: DiffType;
}> = [
  { key: 'all',      label: '全て'     },
  { key: 'added',    label: '追加のみ', diffType: 'added'    },
  { key: 'removed',  label: '削除のみ', diffType: 'removed'  },
  { key: 'modified', label: '変更のみ', diffType: 'modified' },
  { key: 'moved',    label: '移動のみ', diffType: 'moved'    },
];

/** アクティブ時のボタン背景 */
const ACTIVE_CLASS: Record<FilterKey, string> = {
  all:       'border-gray-400 bg-gray-100 text-gray-800',
  added:     'border-green-300 bg-green-100 text-green-800',
  removed:   'border-red-300 bg-red-100 text-red-800',
  modified:  'border-orange-300 bg-orange-100 text-orange-800',
  moved:     'border-purple-300 bg-purple-100 text-purple-800',
  unchanged: 'border-gray-300 bg-gray-100 text-gray-700',
};

// ---- サブコンポーネント ----

/** 変更内容セルの中身 */
function ChangeContent({ diff }: { diff: BomDiff }) {
  const { diffType, oldQuantity, oldUnit, oldYield, newQuantity, newUnit, newYield } = diff;

  if (diffType === 'added') {
    return (
      <span className="text-green-700">
        数量：{newQuantity} {newUnit}
        {newYield !== undefined && newYield !== 1.0 && <span>　歩留：{newYield}</span>}
      </span>
    );
  }

  if (diffType === 'removed') {
    return (
      <span className="text-gray-400">
        数量：{oldQuantity} {oldUnit}
        {oldYield !== undefined && oldYield !== 1.0 && <span>　歩留：{oldYield}</span>}
      </span>
    );
  }

  if (diffType === 'modified') {
    const qtyChanged = oldQuantity !== newQuantity || oldUnit !== newUnit;
    const yieldChanged = oldYield !== newYield;
    return (
      <span className="flex flex-wrap gap-2 text-sm text-gray-700">
        {qtyChanged && (
          <span>
            数量：
            <span className="text-gray-400 line-through">
              {oldQuantity} {oldUnit}
            </span>
            {' → '}
            {newQuantity} {newUnit}
          </span>
        )}
        {yieldChanged && (
          <span>
            歩留：
            <span className="text-gray-400 line-through">{oldYield}</span>
            {' → '}
            {newYield}
          </span>
        )}
      </span>
    );
  }

  if (diffType === 'moved') {
    return <span className="text-purple-700">親品目が変更されました</span>;
  }

  return null;
}

// ---- メインコンポーネント ----

/**
 * BomDiff[] を受け取って変更一覧をテーブル表示するコンポーネント。
 *
 * - diffType による絞り込みボタンを上部に配置する
 * - diffList が空の場合は「変更はありませんでした ✅」を表示する
 * - テーブルは最大高さ 600px でスクロール対応
 * - 印刷時にテーブルが正しく表示される（背景色保持）
 */
export function DiffList({ diffList }: Props) {
  const [filter, setFilter] = useState<FilterKey>('all');

  const filtered =
    filter === 'all' ? diffList : diffList.filter((d) => d.diffType === filter);

  const btnBase =
    'flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400';
  const btnDefault = 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50';

  return (
    <div>
      {/* ======== 絞り込みボタン ======== */}
      <div className="mb-3 flex flex-wrap gap-2 print:hidden">
        {FILTER_OPTIONS.map(({ key, label, diffType }) => {
          const isActive = filter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              data-testid={`filter-${key}`}
              className={`${btnBase} ${isActive ? ACTIVE_CLASS[key] : btnDefault}`}
              aria-pressed={isActive}
            >
              {diffType && <DiffBadge diffType={diffType} size="sm" />}
              {label}
            </button>
          );
        })}
      </div>

      {/* ======== 空状態 ======== */}
      {diffList.length === 0 ? (
        <div className="py-12 text-center text-base font-medium text-green-600">
          変更はありませんでした ✅
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-8 text-center text-sm text-gray-400">
          該当する変更はありません
        </div>
      ) : (
        /* ======== テーブル ======== */
        <div
          className="overflow-auto rounded-xl ring-1 ring-gray-200 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]"
          style={{ maxHeight: '600px' }}
        >
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 z-10 bg-gray-50">
              <tr>
                <th className="border-b border-gray-200 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  変更種別
                </th>
                <th className="border-b border-gray-200 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  子品目コード
                </th>
                <th className="border-b border-gray-200 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  品名
                </th>
                <th className="border-b border-gray-200 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  親品目
                </th>
                <th className="border-b border-gray-200 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  変更内容
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((diff, idx) => (
                <tr
                  key={`${diff.diffType}-${diff.childCode}-${diff.parentCode}-${idx}`}
                  className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}
                >
                  {/* 変更種別 */}
                  <td className="px-3 py-2">
                    <DiffBadge diffType={diff.diffType} size="md" />
                  </td>

                  {/* 子品目コード */}
                  <td className="px-3 py-2 font-mono text-sm font-bold text-gray-800">
                    {diff.childCode}
                  </td>

                  {/* 品名 */}
                  <td className="px-3 py-2 text-gray-600">{diff.childItem.name}</td>

                  {/* 親品目 */}
                  <td className="px-3 py-2 font-mono text-sm text-gray-600">
                    {diff.diffType === 'moved' ? (
                      <span className="flex items-center gap-1">
                        <span className="text-gray-400 line-through">{diff.oldParentCode}</span>
                        <span className="text-gray-400">→</span>
                        <span>{diff.newParentCode}</span>
                      </span>
                    ) : (
                      diff.parentCode
                    )}
                  </td>

                  {/* 変更内容 */}
                  <td className="px-3 py-2">
                    <ChangeContent diff={diff} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
