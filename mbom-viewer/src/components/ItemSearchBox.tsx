import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { Item, ItemType } from '../types';

type Props = {
  items: Item[];
  onSelect: (item: Item) => void;
};

const MAX_RESULTS = 20;

/** 品目タイプバッジの色クラスマップ */
const TYPE_BADGE: Record<ItemType, { bg: string; label: string }> = {
  FG:  { bg: 'bg-blue-600',   label: 'FG'  },
  WIP: { bg: 'bg-orange-500', label: 'WIP' },
  RAW: { bg: 'bg-green-600',  label: 'RAW' },
  Etc: { bg: 'bg-gray-500',   label: 'Etc' },
};

/** 大文字小文字・全半角を無視した部分一致検索用に正規化する */
function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFKC'); // 全角英数 → 半角
}

/** items を query でフィルタリングして最大 MAX_RESULTS 件返す */
function search(items: Item[], query: string): Item[] {
  const q = normalize(query.trim());
  if (!q) return [];
  return items
    .filter(
      (item) =>
        normalize(item.code).includes(q) || normalize(item.name).includes(q),
    )
    .slice(0, MAX_RESULTS);
}

/** 品目タイプバッジ */
function TypeBadge({ type }: { type: ItemType }) {
  const { bg, label } = TYPE_BADGE[type];
  return (
    <span
      className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-white ${bg}`}
    >
      {label}
    </span>
  );
}

/** 品目コードまたは品名でインクリメンタルサーチし、品目を選択するコンポーネント */
export function ItemSearchBox({ items, onSelect }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Item[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // クエリ変化時に検索実行
  useEffect(() => {
    const found = search(items, query);
    setResults(found);
    setActiveIndex(-1);
    setIsOpen(query.trim().length > 0);
  }, [query, items]);

  // アクティブ候補が変わったらリストをスクロールして表示
  useEffect(() => {
    if (activeIndex < 0 || !listRef.current) return;
    const el = listRef.current.children[activeIndex] as HTMLElement | undefined;
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  // コンテナ外クリックでドロップダウンを閉じる
  useEffect(() => {
    function handlePointerDown(e: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  function handleSelect(item: Item) {
    onSelect(item);
    setQuery('');
    setIsOpen(false);
    inputRef.current?.focus();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!isOpen) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActiveIndex((i) => Math.min(i + 1, results.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
        break;
      case 'Enter':
        e.preventDefault();
        if (activeIndex >= 0 && activeIndex < results.length) {
          handleSelect(results[activeIndex]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setIsOpen(false);
        setActiveIndex(-1);
        break;
    }
  }

  const showDropdown = isOpen;

  return (
    <div ref={containerRef} className="relative w-full">
      {/* 検索入力ボックス */}
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        data-testid="search-input"
        aria-expanded={showDropdown}
        aria-autocomplete="list"
        aria-controls="item-search-listbox"
        aria-activedescendant={activeIndex >= 0 ? `item-option-${activeIndex}` : undefined}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={() => {
          if (query.trim().length > 0) setIsOpen(true);
        }}
        placeholder="品目コードまたは品名で検索..."
        className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-800 shadow-sm outline-none transition-colors focus:border-blue-500 focus:ring-2 focus:ring-blue-200 placeholder:text-gray-400"
      />

      {/* ドロップダウンリスト */}
      {showDropdown && (
        <ul
          ref={listRef}
          id="item-search-listbox"
          role="listbox"
          className="absolute z-50 mt-1 max-h-80 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg"
        >
          {results.length > 0 ? (
            results.map((item, index) => {
              const isActive = index === activeIndex;
              return (
                <li
                  key={item.id}
                  id={`item-option-${index}`}
                  role="option"
                  aria-selected={isActive}
                  data-testid="search-option"
                  onPointerDown={(e) => {
                    // onBlur より先に発火させるため pointerdown で処理
                    e.preventDefault();
                    handleSelect(item);
                  }}
                  className={`flex cursor-pointer items-center gap-2 px-3 py-2 text-sm transition-colors ${
                    isActive ? 'bg-blue-50' : 'hover:bg-blue-50'
                  }`}
                >
                  <TypeBadge type={item.type} />
                  <span className="font-mono text-xs text-gray-500 shrink-0">{item.code}</span>
                  <span className="truncate text-gray-800">{item.name}</span>
                </li>
              );
            })
          ) : (
            <li className="px-4 py-3 text-sm text-gray-400" role="option" aria-selected={false}>
              該当する品目が見つかりません
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
