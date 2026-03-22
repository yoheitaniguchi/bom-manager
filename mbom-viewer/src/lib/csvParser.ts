import Papa from 'papaparse';
import type { Item, BomRecord, ItemType, Process, ProcessType, BopRecord } from '../types';

const ITEM_TYPES: readonly ItemType[] = ['FG', 'WIP', 'RAW', 'Etc'];
const PROCESS_TYPES: readonly ProcessType[] = ['MFGT', 'INSP', 'PACK', 'Etc'];
const LEAD_TIME_UNITS = ['day', 'hour'] as const;

function isProcessType(value: string): value is ProcessType {
  return (PROCESS_TYPES as readonly string[]).includes(value);
}

function isLeadTimeUnit(value: string): value is 'day' | 'hour' {
  return (LEAD_TIME_UNITS as readonly string[]).includes(value);
}

function isItemType(value: string): value is ItemType {
  return (ITEM_TYPES as readonly string[]).includes(value);
}

/** パース済み行に U+FFFD（文字化け置換文字）が含まれているか判定する */
function hasGarbledText(rows: Record<string, string>[]): boolean {
  return rows.some((row) =>
    Object.values(row).some((val) => typeof val === 'string' && val.includes('\uFFFD')),
  );
}

function parseFile(
  file: File,
  encoding: string,
): Promise<Papa.ParseResult<Record<string, string>>> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      encoding,
      complete: resolve,
      error: (err) => reject(new Error(err.message)),
    });
  });
}

/**
 * UTF-8 で読み込み、文字化けを検出した場合は Shift-JIS でリトライして
 * パース済み行の配列を返す。
 */
async function parseFileWithEncodingFallback(file: File): Promise<Record<string, string>[]> {
  const result = await parseFile(file, 'UTF-8');
  if (hasGarbledText(result.data)) {
    const fallback = await parseFile(file, 'Shift_JIS');
    return fallback.data;
  }
  return result.data;
}

/**
 * 品目マスタ CSV を読み込んで Item[] を返す。
 * UTF-8 で読み込み、文字化けを検出した場合は Shift-JIS でリトライする。
 *
 * @throws 必須フィールドの欠落・不正な type 値が含まれる場合
 */
export async function parseItemsCsv(file: File): Promise<Item[]> {
  const rows = await parseFileWithEncodingFallback(file);

  return rows.map((row, index) => {
    const lineNo = index + 2; // ヘッダー行を 1 行目とした場合の行番号
    const { id, code, name, type } = row;

    if (!id)   throw new Error(`品目マスタの id が欠けています (行 ${lineNo})`);
    if (!code) throw new Error(`品目マスタの code が欠けています (行 ${lineNo})`);
    if (!name) throw new Error(`品目マスタの name が欠けています (行 ${lineNo})`);
    if (!type) throw new Error(`品目マスタの type が欠けています (行 ${lineNo})`);
    if (!isItemType(type)) {
      throw new Error(`品目マスタの type が不正です: ${type} (行 ${lineNo})`);
    }

    return { id, code, name, type };
  });
}

/**
 * M-BOM CSV を読み込んで BomRecord[] を返す。
 * UTF-8 で読み込み、文字化けを検出した場合は Shift-JIS でリトライする。
 *
 * @throws 必須フィールドの欠落・quantity/yield が数値でない場合
 */
export async function parseBomCsv(file: File): Promise<BomRecord[]> {
  const rows = await parseFileWithEncodingFallback(file);

  return rows.map((row, index) => {
    const lineNo = index + 2;
    const { id, parentCode, childCode, quantity, unit } = row;
    const yieldStr = row['yield'];

    if (!id)          throw new Error(`M-BOM の id が欠けています (行 ${lineNo})`);
    if (!parentCode)  throw new Error(`M-BOM の parentCode が欠けています (行 ${lineNo})`);
    if (!childCode)   throw new Error(`M-BOM の childCode が欠けています (行 ${lineNo})`);
    if (!unit)        throw new Error(`M-BOM の unit が欠けています (行 ${lineNo})`);
    if (quantity === undefined || quantity === '') {
      throw new Error(`M-BOM の quantity が欠けています (行 ${lineNo})`);
    }
    if (yieldStr === undefined || yieldStr === '') {
      throw new Error(`M-BOM の yield が欠けています (行 ${lineNo})`);
    }

    const quantityNum = parseFloat(quantity);
    if (isNaN(quantityNum)) {
      throw new Error(`M-BOM の quantity が数値ではありません: "${quantity}" (行 ${lineNo})`);
    }
    const yieldNum = parseFloat(yieldStr);
    if (isNaN(yieldNum)) {
      throw new Error(`M-BOM の yield が数値ではありません: "${yieldStr}" (行 ${lineNo})`);
    }

    return { id, parentCode, childCode, quantity: quantityNum, unit, yield: yieldNum };
  });
}

/**
 * 工程マスタ CSV を読み込んで Process[] を返す。
 * UTF-8 で読み込み、文字化けを検出した場合は Shift-JIS でリトライする。
 *
 * 列構成: id, code, name, type
 *
 * @throws 必須フィールドの欠落・不正な type 値が含まれる場合
 */
export async function parseProcessesCsv(file: File): Promise<Process[]> {
  const rows = await parseFileWithEncodingFallback(file);

  return rows.map((row, index) => {
    const lineNo = index + 2;
    const { id, code, name, type } = row;

    if (!id)   throw new Error(`工程マスタの id が欠けています (行 ${lineNo})`);
    if (!code) throw new Error(`工程マスタの code が欠けています (行 ${lineNo})`);
    if (!name) throw new Error(`工程マスタの name が欠けています (行 ${lineNo})`);
    if (!type) throw new Error(`工程マスタの type が欠けています (行 ${lineNo})`);
    if (!isProcessType(type)) {
      throw new Error(`工程マスタの type が不正です: ${type} (行 ${lineNo})`);
    }

    return { id, code, name, type };
  });
}

/**
 * BOP CSV を読み込んで BopRecord[] を返す。
 * UTF-8 で読み込み、文字化けを検出した場合は Shift-JIS でリトライする。
 *
 * 列構成: id, itemCode, processCode, sequence, leadTime, leadTimeUnit
 *
 * @throws 必須フィールドの欠落・sequence/leadTime が数値でない場合・leadTimeUnit が不正な場合
 */
export async function parseBopCsv(file: File): Promise<BopRecord[]> {
  const rows = await parseFileWithEncodingFallback(file);

  return rows.map((row, index) => {
    const lineNo = index + 2;
    const { id, itemCode, processCode, sequence, leadTime, leadTimeUnit } = row;

    if (!id)           throw new Error(`BOP の id が欠けています (行 ${lineNo})`);
    if (!itemCode)     throw new Error(`BOP の itemCode が欠けています (行 ${lineNo})`);
    if (!processCode)  throw new Error(`BOP の processCode が欠けています (行 ${lineNo})`);
    if (sequence === undefined || sequence === '') {
      throw new Error(`BOP の sequence が欠けています (行 ${lineNo})`);
    }
    if (leadTime === undefined || leadTime === '') {
      throw new Error(`BOP の leadTime が欠けています (行 ${lineNo})`);
    }
    if (!leadTimeUnit) throw new Error(`BOP の leadTimeUnit が欠けています (行 ${lineNo})`);
    if (!isLeadTimeUnit(leadTimeUnit)) {
      throw new Error(`BOP の leadTimeUnit が不正です: ${leadTimeUnit} (行 ${lineNo})`);
    }

    const sequenceNum = parseInt(sequence, 10);
    if (isNaN(sequenceNum)) {
      throw new Error(`BOP の sequence が数値ではありません: "${sequence}" (行 ${lineNo})`);
    }
    const leadTimeNum = parseFloat(leadTime);
    if (isNaN(leadTimeNum)) {
      throw new Error(`BOP の leadTime が数値ではありません: "${leadTime}" (行 ${lineNo})`);
    }

    return {
      id,
      itemCode,
      processCode,
      sequence: sequenceNum,
      leadTime: leadTimeNum,
      leadTimeUnit,
    };
  });
}
