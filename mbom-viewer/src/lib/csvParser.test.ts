import { describe, it, expect } from 'vitest';
import { parseItemsCsv, parseBomCsv } from './csvParser';

/** テスト用に文字列から File オブジェクトを生成するヘルパー */
function makeFile(content: string, name = 'test.csv'): File {
  return new File([content], name, { type: 'text/csv' });
}

// ---- サンプルCSV ----

const VALID_ITEMS_CSV = `id,code,name,type
I001,FG-001,電動ドリル Model-A,FG
I002,WIP-001,モーターユニット,WIP
I003,RAW-001,コッパーコイル,RAW`;

const VALID_BOM_CSV = `id,parentCode,childCode,quantity,unit,yield
B001,FG-001,WIP-001,1,個,1.0
B002,WIP-001,RAW-001,15,m,1.1`;

// ============================
// parseItemsCsv
// ============================
describe('parseItemsCsv', () => {
  it('正常系: 正しい形式のCSVをパースして Item[] が返ること', async () => {
    const result = await parseItemsCsv(makeFile(VALID_ITEMS_CSV));

    expect(result).toHaveLength(3);
    expect(result[0]).toEqual({
      id: 'I001',
      code: 'FG-001',
      name: '電動ドリル Model-A',
      type: 'FG',
    });
    expect(result[1].type).toBe('WIP');
    expect(result[2].type).toBe('RAW');
  });

  it('異常系: ヘッダーのみの空ファイルを渡したとき空配列が返ること', async () => {
    const result = await parseItemsCsv(makeFile('id,code,name,type\n'));
    expect(result).toHaveLength(0);
  });

  it('異常系: 必須フィールド (code) が列ごと欠けているときエラーがスローされること', async () => {
    const csv = `id,name,type\nI001,製品A,FG`;
    await expect(parseItemsCsv(makeFile(csv))).rejects.toThrow('code');
  });

  it('異常系: type が不正な値の場合エラーがスローされること', async () => {
    const csv = `id,code,name,type\nI001,FG-001,製品A,INVALID_TYPE`;
    await expect(parseItemsCsv(makeFile(csv))).rejects.toThrow('type が不正');
  });

  it('異常系: 必須フィールド (id) が値として空の場合エラーがスローされること', async () => {
    const csv = `id,code,name,type\n,FG-001,製品A,FG`;
    await expect(parseItemsCsv(makeFile(csv))).rejects.toThrow('id');
  });
});

// ============================
// parseBomCsv
// ============================
describe('parseBomCsv', () => {
  it('正常系: 正しい形式のCSVをパースして BomRecord[] が返ること', async () => {
    const result = await parseBomCsv(makeFile(VALID_BOM_CSV));

    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      id: 'B001',
      parentCode: 'FG-001',
      childCode: 'WIP-001',
      quantity: 1,
      unit: '個',
      yield: 1.0,
    });
    // 歩留が 1.0 以外のレコードも正しく数値変換されること
    expect(result[1].yield).toBe(1.1);
    expect(result[1].quantity).toBe(15);
  });

  it('異常系: ヘッダーのみの空ファイルを渡したとき空配列が返ること', async () => {
    const result = await parseBomCsv(makeFile('id,parentCode,childCode,quantity,unit,yield\n'));
    expect(result).toHaveLength(0);
  });

  it('異常系: 必須フィールド (parentCode) が列ごと欠けているときエラーがスローされること', async () => {
    const csv = `id,childCode,quantity,unit,yield\nB001,RAW-001,1,個,1.0`;
    await expect(parseBomCsv(makeFile(csv))).rejects.toThrow('parentCode');
  });

  it('異常系: quantity が数値でない行を渡したときエラーがスローされること', async () => {
    const csv = `id,parentCode,childCode,quantity,unit,yield\nB001,FG-001,WIP-001,abc,個,1.0`;
    await expect(parseBomCsv(makeFile(csv))).rejects.toThrow('quantity');
  });

  it('異常系: yield が数値でない行を渡したときエラーがスローされること', async () => {
    const csv = `id,parentCode,childCode,quantity,unit,yield\nB001,FG-001,WIP-001,1,個,xyz`;
    await expect(parseBomCsv(makeFile(csv))).rejects.toThrow('yield');
  });
});
