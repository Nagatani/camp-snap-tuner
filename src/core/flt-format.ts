/**
 * Camp Snap V105 `.flt` フィルターファイル フォーマット定義・読み書きモジュール
 *
 * 【差し替えポイント】
 * 実際の `.flt` ファイルのバイナリ仕様（またはテキスト形式）が確定した際は、
 * 基本的にこのファイル（`FLT_FILE_SIZE` / `FLT_OFFSETS` / `encodeFlt` / `decodeFlt` /
 * `computeChecksum`）だけを編集すれば、UI やプレビュー処理には手を加えずに差し替えられます。
 *
 * ※ 注意: コミュニティ情報ではファームウェア版によって `.flt` がプレーンテキスト
 *   （`Key: Value` 形式）のケースもあります。本プロトタイプはバイナリ解析・バイト編集の
 *   土台として `ArrayBuffer` / `Uint8Array` / `DataView` ベースで実装しています。
 */

export interface FilterParams {
  /** 明るさ (-100 〜 +100, 既定: 0) */
  brightness: number;
  /** コントラスト (-100 〜 +100, 既定: 0) */
  contrast: number;
  /** 彩度 (-100 〜 +100, 既定: 0) */
  saturation: number;
  /** ガンマ (50 〜 200 -> 0.50 〜 2.00, 既定: 100) */
  gamma: number;
  /** Rバランス (-100 〜 +100, 既定: 0) */
  red: number;
  /** Gバランス (-100 〜 +100, 既定: 0) */
  green: number;
  /** Bバランス (-100 〜 +100, 既定: 0) */
  blue: number;
  /** シャープネス (0 〜 100, 既定: 0) */
  sharpness: number;
}

export const DEFAULT_PARAMS: Readonly<FilterParams> = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  gamma: 100,
  red: 0,
  green: 0,
  blue: 0,
  sharpness: 0,
};

export interface ParamSpec {
  key: keyof FilterParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  /** バイナリ内のオフセット位置（Hexダンプの注釈・検証用） */
  offset: number;
  defaultValue: number;
}

/** 仮バイナリ仕様（プロトタイプ用 32 バイト固定長レイアウト） */
export const FLT_FILE_SIZE = 32;

/** 先頭マジックバイト: "CSFL" (Camp Snap FiLter) */
export const FLT_MAGIC = new Uint8Array([0x43, 0x53, 0x46, 0x4c]);
export const FLT_VERSION = 0x01;

/**
 * バイナリオフセット定義（Int8 / Uint8 / Uint16LE）
 *
 *  0x00..0x03 : Magic ("CSFL")
 *  0x04       : Version (uint8)
 *  0x05       : Flags (uint8, 予約)
 *  0x06..0x07 : Reserved (0x0000)
 *  0x08       : Brightness (int8, -100..+100)
 *  0x09       : Contrast (int8, -100..+100)
 *  0x0A       : Saturation (int8, -100..+100)
 *  0x0B       : Gamma (uint8, 50..200)
 *  0x0C       : Red balance (int8, -100..+100)
 *  0x0D       : Green balance (int8, -100..+100)
 *  0x0E       : Blue balance (int8, -100..+100)
 *  0x0F       : Sharpness (uint8, 0..100)
 *  0x10..0x1D : Reserved (0x00)
 *  0x1E..0x1F : Checksum (uint16 LE, 0x00..0x1D の単純加算チェックサム)
 */
export const FLT_OFFSETS = {
  MAGIC: 0x00,
  VERSION: 0x04,
  FLAGS: 0x05,
  BRIGHTNESS: 0x08,
  CONTRAST: 0x09,
  SATURATION: 0x0a,
  GAMMA: 0x0b,
  RED: 0x0c,
  GREEN: 0x0d,
  BLUE: 0x0e,
  SHARPNESS: 0x0f,
  CHECKSUM: 0x1e,
} as const;

export const PARAM_SPECS: readonly ParamSpec[] = [
  { key: 'brightness', label: '明るさ', min: -100, max: 100, step: 1, unit: '', offset: FLT_OFFSETS.BRIGHTNESS, defaultValue: 0 },
  { key: 'contrast', label: 'コントラスト', min: -100, max: 100, step: 1, unit: '', offset: FLT_OFFSETS.CONTRAST, defaultValue: 0 },
  { key: 'saturation', label: '彩度', min: -100, max: 100, step: 1, unit: '', offset: FLT_OFFSETS.SATURATION, defaultValue: 0 },
  { key: 'gamma', label: 'ガンマ (×0.01)', min: 50, max: 200, step: 1, unit: '', offset: FLT_OFFSETS.GAMMA, defaultValue: 100 },
  { key: 'red', label: 'R (赤バランス)', min: -100, max: 100, step: 1, unit: '', offset: FLT_OFFSETS.RED, defaultValue: 0 },
  { key: 'green', label: 'G (緑バランス)', min: -100, max: 100, step: 1, unit: '', offset: FLT_OFFSETS.GREEN, defaultValue: 0 },
  { key: 'blue', label: 'B (青バランス)', min: -100, max: 100, step: 1, unit: '', offset: FLT_OFFSETS.BLUE, defaultValue: 0 },
  { key: 'sharpness', label: 'シャープネス', min: 0, max: 100, step: 1, unit: '', offset: FLT_OFFSETS.SHARPNESS, defaultValue: 0 },
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

/** 0x00 .. length-1 の単純加算チェックサム (16-bit) */
export function computeChecksum(bytes: Uint8Array, endOffset: number = FLT_OFFSETS.CHECKSUM): number {
  let sum = 0;
  const limit = Math.min(bytes.length, endOffset);
  for (let i = 0; i < limit; i++) {
    sum = (sum + bytes[i]!) & 0xffff;
  }
  return sum;
}

/** 既存バッファのチェックサムが一致するか確認 */
export function verifyChecksum(bytes: Uint8Array): boolean {
  if (bytes.length < FLT_FILE_SIZE) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const stored = view.getUint16(FLT_OFFSETS.CHECKSUM, true);
  return stored === computeChecksum(bytes, FLT_OFFSETS.CHECKSUM);
}

/**
 * FilterParams を `.flt` バイナリ (`Uint8Array`) にエンコードする。
 * `baseBuffer` を渡すと未知の予約領域のバイトを保持したまま対象オフセットだけを上書きする。
 */
export function encodeFlt(params: FilterParams, baseBuffer?: Uint8Array | null): Uint8Array {
  const size = baseBuffer && baseBuffer.length >= FLT_FILE_SIZE ? baseBuffer.length : FLT_FILE_SIZE;
  const out = new Uint8Array(size);
  if (baseBuffer) {
    out.set(baseBuffer.subarray(0, size));
  }

  out.set(FLT_MAGIC, FLT_OFFSETS.MAGIC);
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
  view.setUint8(FLT_OFFSETS.VERSION, FLT_VERSION);

  view.setInt8(FLT_OFFSETS.BRIGHTNESS, clamp(params.brightness, -100, 100));
  view.setInt8(FLT_OFFSETS.CONTRAST, clamp(params.contrast, -100, 100));
  view.setInt8(FLT_OFFSETS.SATURATION, clamp(params.saturation, -100, 100));
  view.setUint8(FLT_OFFSETS.GAMMA, clamp(params.gamma, 50, 200));
  view.setInt8(FLT_OFFSETS.RED, clamp(params.red, -100, 100));
  view.setInt8(FLT_OFFSETS.GREEN, clamp(params.green, -100, 100));
  view.setInt8(FLT_OFFSETS.BLUE, clamp(params.blue, -100, 100));
  view.setUint8(FLT_OFFSETS.SHARPNESS, clamp(params.sharpness, 0, 100));

  const checksum = computeChecksum(out, FLT_OFFSETS.CHECKSUM);
  view.setUint16(FLT_OFFSETS.CHECKSUM, checksum, true);

  return out;
}

export interface DecodeResult {
  params: FilterParams;
  /** マジックバイトが一致したか */
  magicMatched: boolean;
  /** チェックサムが一致したか */
  checksumValid: boolean;
  /** 読み込んだ生データ（未解析領域保持用） */
  raw: Uint8Array;
  /** 互換フォーマット警告メッセージ */
  warning?: string;
}

/** `.flt` バイナリ (`ArrayBuffer` / `Uint8Array`) をデコードする */
export function decodeFlt(input: ArrayBuffer | Uint8Array): DecodeResult {
  const bytes = input instanceof Uint8Array ? new Uint8Array(input) : new Uint8Array(input.slice(0));

  if (bytes.length < FLT_FILE_SIZE) {
    return {
      params: { ...DEFAULT_PARAMS },
      magicMatched: false,
      checksumValid: false,
      raw: bytes,
      warning: `ファイルサイズが想定 (${FLT_FILE_SIZE} bytes) より小さいです (${bytes.length} bytes)。既定値を表示しています。`,
    };
  }

  const magicMatched = FLT_MAGIC.every((b, idx) => bytes[FLT_OFFSETS.MAGIC + idx] === b);
  const checksumValid = verifyChecksum(bytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  const params: FilterParams = {
    brightness: clamp(view.getInt8(FLT_OFFSETS.BRIGHTNESS), -100, 100),
    contrast: clamp(view.getInt8(FLT_OFFSETS.CONTRAST), -100, 100),
    saturation: clamp(view.getInt8(FLT_OFFSETS.SATURATION), -100, 100),
    gamma: clamp(view.getUint8(FLT_OFFSETS.GAMMA) || 100, 50, 200),
    red: clamp(view.getInt8(FLT_OFFSETS.RED), -100, 100),
    green: clamp(view.getInt8(FLT_OFFSETS.GREEN), -100, 100),
    blue: clamp(view.getInt8(FLT_OFFSETS.BLUE), -100, 100),
    sharpness: clamp(view.getUint8(FLT_OFFSETS.SHARPNESS), 0, 100),
  };

  let warning: string | undefined;
  if (!magicMatched) {
    warning = 'マジックバイト ("CSFL") が一致しません。実機フォーマットと異なる可能性があるため、Raw Hexダンプを確認してください。';
  } else if (!checksumValid) {
    warning = 'チェックサムが一致しません。保存時に自動再計算されます。';
  }

  return { params, magicMatched, checksumValid, raw: bytes, warning };
}

/** 参考用: テキスト形式 (Key: Value) でのプレビュー出力（実機がテキスト形式だった場合の確認用） */
export function formatAsTextPreview(params: FilterParams): string {
  return [
    `Brightness: ${params.brightness}`,
    `Contrast: ${(1 + params.contrast / 100).toFixed(2)}`,
    `Saturation: ${(1 + params.saturation / 100).toFixed(2)}`,
    `GammaR: ${((params.gamma / 100) * (1 + params.red / 200)).toFixed(2)}`,
    `GammaG: ${((params.gamma / 100) * (1 + params.green / 200)).toFixed(2)}`,
    `GammaB: ${((params.gamma / 100) * (1 + params.blue / 200)).toFixed(2)}`,
    `Sharpness: ${params.sharpness}`,
  ].join('\n');
}
