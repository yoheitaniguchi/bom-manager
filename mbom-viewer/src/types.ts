/** 品目タイプ: FG=完成品 / WIP=半製品・仕掛品 / RAW=原材料 / Etc=その他 */
export type ItemType = 'FG' | 'WIP' | 'RAW' | 'Etc';

/** 品目マスタ 1レコード */
export interface Item {
  id: string;
  code: string;
  name: string;
  type: ItemType;
}

/** M-BOM フラット 1レコード（CSVから読み込んだ生データ） */
export interface BomRecord {
  id: string;
  parentCode: string;
  childCode: string;
  quantity: number;
  unit: string;
  /** 歩留: 1.0 = ロスなし、1.05 = 5%ロスあり */
  yield: number;
}

/** ツリー表示用ノード（再帰構造） */
export interface BomNode {
  /** 対応する品目マスタ情報 */
  item: Item;
  /** 親から見た使用数量 */
  quantity: number;
  /** 数量の単位 */
  unit: string;
  /** 歩留（ルートノードは 1.0） */
  yield: number;
  /** 子ノード一覧（葉ノードは空配列） */
  children: BomNode[];
}

/** CSVパース後の全データをまとめた型 */
export interface ParsedData {
  items: Item[];
  bomRecords: BomRecord[];
}

/**
 * Where-Used ツリーの1ノード。
 * 「この品目は、この親品目に使われており、
 *   さらにその親は...という経路でFGに到達する」を表現する。
 */
export type WhereUsedNode = {
  /** 親品目 */
  item: Item;
  /** この親品目における使用数量 */
  quantity: number;
  /** 単位 */
  unit: string;
  /** 歩留 */
  yield: number;
  /** さらに上位の使用箇所（再帰。FGに到達したら空配列） */
  parents: WhereUsedNode[];
};

/** buildWhereUsedTree の戻り値 */
export type WhereUsedResult = {
  /** 検索対象の品目 */
  targetItem: Item;
  /** 使用箇所のツリー（複数のFGに到達する可能性あり） */
  usages: WhereUsedNode[];
  /** 使用箇所の総数（ツリー全体のユニークな親品目コード数） */
  totalUsageCount: number;
};
