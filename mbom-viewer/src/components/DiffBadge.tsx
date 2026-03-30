import type { DiffType } from '../types';

type Props = {
  diffType: DiffType;
  /** バッジのサイズ。デフォルト 'sm' */
  size?: 'sm' | 'md';
};

type DiffConfig = {
  label: string;
  icon: string;
  bg: string;
};

/**
 * DiffType に応じた差分バッジを表示するコンポーネント。
 * unchanged の場合はレンダリングしない（null を返す）。
 *
 * | diffType  | ラベル | アイコン | 背景色          |
 * |-----------|--------|----------|-----------------|
 * | added     | 追加   | ＋       | green-500       |
 * | removed   | 削除   | －       | red-500         |
 * | modified  | 変更   | ✎        | orange-500      |
 * | moved     | 移動   | ↕        | purple-500      |
 * | unchanged | -      | -        | 非表示          |
 */
export function DiffBadge({ diffType, size = 'sm' }: Props) {
  const CONFIG: Partial<Record<DiffType, DiffConfig>> = {
    added:    { label: '追加', icon: '＋', bg: 'bg-green-500'  },
    removed:  { label: '削除', icon: '－', bg: 'bg-red-500'    },
    modified: { label: '変更', icon: '✎',  bg: 'bg-orange-500' },
    moved:    { label: '移動', icon: '↕',  bg: 'bg-purple-500' },
  };

  const config = CONFIG[diffType];
  if (!config) return null;

  const { label, icon, bg } = config;
  const textSize = size === 'sm' ? 'text-[11px]' : 'text-xs';
  const padding  = size === 'sm' ? 'px-1.5 py-0.5' : 'px-2 py-1';

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-0.5 rounded ${padding} ${textSize} font-bold tracking-wide text-white ${bg}`}
    >
      <span aria-hidden="true">{icon}</span>
      <span>{label}</span>
    </span>
  );
}
