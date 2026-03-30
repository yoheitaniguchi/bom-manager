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
  /** 工程マスタ（BOPファイル未読み込み時は undefined） */
  processes?: Process[];
  /** BOP レコード一覧（BOPファイル未読み込み時は undefined） */
  bopRecords?: BopRecord[];
  /** 設備マスタ（リソースファイル未読み込み時は undefined） */
  equipments?: Equipment[];
  /** スキルマスタ（リソースファイル未読み込み時は undefined） */
  skills?: Skill[];
  /** 工程リソース紐づけ（リソースファイル未読み込み時は undefined） */
  processResources?: ProcessResource[];
}

// ===== BOP (Bill of Process) 関連型 =====

/** 工程タイプ */
export type ProcessType = 'MFGT' | 'INSP' | 'PACK' | 'Etc';

/** 工程マスタ 1レコード */
export type Process = {
  id: string;
  code: string;
  name: string;
  type: ProcessType;
};

/** BOP 1レコード（フラット） */
export type BopRecord = {
  id: string;
  /** WIPの品目コード（品目マスタを参照） */
  itemCode: string;
  /** 工程コード（工程マスタを参照） */
  processCode: string;
  /** 工程順序（1, 2, 3...） */
  sequence: number;
  /** 作業時間 */
  leadTime: number;
  /** 単位（1day = 8hour で換算） */
  leadTimeUnit: 'day' | 'hour';
};

/** 工程1件（表示用・日換算済み） */
export type BopProcess = {
  process: Process;
  sequence: number;
  leadTime: number;
  leadTimeUnit: 'day' | 'hour';
  /** 日換算値（hourの場合は÷8） */
  leadTimeInDays: number;
  /** この工程に紐づくリソース（リソース未読み込み時は空配列） */
  resources: ResolvedResource[];
};

/** BOPツリーノード（表示用） */
export type BopNode = {
  /** 品目（WIPまたはFG） */
  item: Item;
  /** この品目に紐づく工程一覧（sequence昇順） */
  processes: BopProcess[];
  /** この品目の工程合計L/T（日換算・小数点2位） */
  totalLeadTime: number;
  /** 下位WIPのL/Tを含む累積L/T（日換算） */
  cumulativeLeadTime: number;
  /** 下位のWIPノード */
  children: BopNode[];
};

// ===== リソース管理関連型 =====

/** 設備タイプ */
export type EquipmentType = 'MACHINE' | 'LINE' | 'JIG' | 'Etc';

/** 設備マスタ 1レコード */
export type Equipment = {
  id: string;
  code: string;
  name: string;
  type: EquipmentType;
  /** 1日の稼働時間（hour） */
  dailyCapacity: number;
};

/** スキルマスタ 1レコード */
export type Skill = {
  id: string;
  code: string;
  name: string;
  /** 例）'溶接'・'塗装'・'組立' */
  category: string;
};

/** 工程リソース紐づけ 1レコード（フラット） */
export type ProcessResource = {
  id: string;
  processCode: string;
  resourceType: 'equipment' | 'skill';
  resourceCode: string;
  quantity: number;
};

/** 表示用リソース（解決済み） */
export type ResolvedResource = {
  resourceType: 'equipment' | 'skill';
  resource: Equipment | Skill;
  quantity: number;
};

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

/** 比較モード用の読み込みデータ */
export type CompareData = {
  /** 旧BOM */
  oldParsedData: ParsedData;
  /** 新BOM */
  newParsedData: ParsedData;
};

// ===== BOM差分比較関連型 =====

/** 差分タイプ */
export type DiffType = 'added' | 'removed' | 'modified' | 'moved' | 'unchanged';

/** BOMレコード単位の差分（変更一覧リスト用） */
export type BomDiff = {
  diffType: DiffType;
  parentCode: string;
  childCode: string;
  /** 新BOM優先・なければ旧BOMのItemを使用 */
  childItem: Item;
  /** 旧値（removed・modified・moved の場合に設定） */
  oldQuantity?: number;
  oldUnit?: string;
  oldYield?: number;
  /** moved の場合に設定 */
  oldParentCode?: string;
  /** 新値（added・modified・moved の場合に設定） */
  newQuantity?: number;
  newUnit?: string;
  newYield?: number;
  /** moved の場合に設定 */
  newParentCode?: string;
};

/** ツリーノード（差分情報付き） */
export type DiffBomNode = {
  item: Item;
  diffType: DiffType;
  /** 新BOM優先・削除の場合は旧BOMの値 */
  quantity: number;
  unit: string;
  yield: number;
  /** modified の場合に設定 */
  oldQuantity?: number;
  /** modified の場合に設定 */
  oldUnit?: string;
  /** modified の場合に設定 */
  oldYield?: number;
  /** moved の場合に設定（旧BOMでの親コード） */
  oldParentCode?: string;
  children: DiffBomNode[];
};

/** 比較結果全体 */
export type BomCompareResult = {
  /** 比較対象の品目コード */
  targetCode: string;
  /** 変化ありの合計件数 */
  totalDiffs: number;
  addedCount: number;
  removedCount: number;
  modifiedCount: number;
  movedCount: number;
  /** ツリービュー用 */
  diffTree: DiffBomNode | null;
  /** 変更一覧リスト用（unchangedは含まない） */
  diffList: BomDiff[];
};

/** 比較用の入力データ */
export type CompareInput = {
  oldItems: Item[];
  oldBomRecords: BomRecord[];
  newItems: Item[];
  newBomRecords: BomRecord[];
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
