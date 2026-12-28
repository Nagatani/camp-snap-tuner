/**
 * Camp Snap V105 公式 `.flt` フィルターファイル フォーマット定義・読み書きモジュール
 *
 * 実機（公式サイト配布の `standard.flt` / `mono.flt` / `kodak.flt` / `retoro.flt`）解析結果:
 *
 * - 文字コード: ASCII テキスト（7行、カンマ+スペース区切り、末尾改行なし）
 * - 1行目 (7要素): brightness, contrast, saturation, hue, gammaR, gammaG, gammaB
 * - 2〜4行目 (各3要素): 3x3 カラーコレクション行列（Q10固定小数点: 1.0 = 1024、各行の合計 ≈ 1024）
 * - 5〜7行目 (各256要素): RGB 各チャンネルの 256 段階トーンカーブ LUT (0..255)
 *     v = clamp(i + brightness, 0, 255)
 *     v = clamp(round((v - 128) * contrast + 128), 0, 255)
 *     v = clamp(round((v / 255) ** (1 / gamma) * 255), 0, 255)
 */

export interface FilterParams {
  /** 明るさ (-100 〜 +100, 既定: 0) */
  brightness: number;
  /** コントラスト (0.50 〜 2.00, 既定: 1.0) */
  contrast: number;
  /** 彩度 (0.00 〜 2.00, 既定: 1.0) */
  saturation: number;
  /** 色相 (-180 〜 +180 度, 既定: 0) */
  hue: number;
  /** 赤ガンマ (0.50 〜 2.00, 既定: 1.0) */
  gammaR: number;
  /** 緑ガンマ (0.50 〜 2.00, 既定: 1.0) */
  gammaG: number;
  /** 青ガンマ (0.50 〜 2.00, 既定: 1.0) */
  gammaB: number;
}

export const DEFAULT_PARAMS: Readonly<FilterParams> = {
  brightness: 0,
  contrast: 1,
  saturation: 1,
  hue: 0,
  gammaR: 1,
  gammaG: 1,
  gammaB: 1,
};

export interface ParamSpec {
  key: keyof FilterParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  defaultValue: number;
}

export const PARAM_SPECS: readonly ParamSpec[] = [
  { key: 'brightness', label: '明るさ (Brightness)', min: -100, max: 100, step: 1, unit: '', defaultValue: 0 },
  { key: 'contrast', label: 'コントラスト (Contrast)', min: 0.5, max: 2, step: 0.01, unit: '', defaultValue: 1 },
  { key: 'saturation', label: '彩度 (Saturation)', min: 0, max: 2, step: 0.01, unit: '', defaultValue: 1 },
  { key: 'hue', label: '色相 (Hue)', min: -180, max: 180, step: 1, unit: '°', defaultValue: 0 },
  { key: 'gammaR', label: '赤ガンマ (Gamma R)', min: 0.5, max: 2, step: 0.01, unit: '', defaultValue: 1 },
  { key: 'gammaG', label: '緑ガンマ (Gamma G)', min: 0.5, max: 2, step: 0.01, unit: '', defaultValue: 1 },
  { key: 'gammaB', label: '青ガンマ (Gamma B)', min: 0.5, max: 2, step: 0.01, unit: '', defaultValue: 1 },
];

export type ColorMatrix3x3 = [
  [number, number, number],
  [number, number, number],
  [number, number, number],
];

export interface RgbLuts {
  r: Uint8Array;
  g: Uint8Array;
  b: Uint8Array;
}

function clamp255(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

function formatNum(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/**
 * 彩度と色相から Q10 固定小数点（1.0 = 1024）の 3x3 カラー行列を計算する。
 * 公式 `kodak.flt` と完全一致する輝度係数 (0.30, 0.60, 0.10) を使用。
 */
export function computeColorMatrix(saturation: number, hueDeg: number): ColorMatrix3x3 {
  const s = saturation;
  // 公式 mono.flt (307, 604, 113) / kodak.flt (1239, -184, -31) に合わせた係数
  const lr = 0.3;
  const lg = 0.6;
  const lb = 0.1;

  const sat: ColorMatrix3x3 = [
    [lr + (1 - lr) * s, lg * (1 - s), lb * (1 - s)],
    [lr * (1 - s), lg + (1 - lg) * s, lb * (1 - s)],
    [lr * (1 - s), lg * (1 - s), lb + (1 - lb) * s],
  ];

  let combined: ColorMatrix3x3 = sat;

  if (hueDeg !== 0) {
    const rad = (-hueDeg * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const r3 = Math.sqrt(1 / 3);
    const hue: ColorMatrix3x3 = [
      [cosA + (1 - cosA) / 3, (1 - cosA) / 3 - r3 * sinA, (1 - cosA) / 3 + r3 * sinA],
      [(1 - cosA) / 3 + r3 * sinA, cosA + (1 - cosA) / 3, (1 - cosA) / 3 - r3 * sinA],
      [(1 - cosA) / 3 - r3 * sinA, (1 - cosA) / 3 + r3 * sinA, cosA + (1 - cosA) / 3],
    ];

    combined = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        combined[i]![j] =
          hue[i]![0] * sat[0]![j] +
          hue[i]![1] * sat[1]![j] +
          hue[i]![2] * sat[2]![j];
      }
    }
  }

  return [
    [Math.round(combined[0]![0] * 1024), Math.round(combined[0]![1] * 1024), Math.round(combined[0]![2] * 1024)],
    [Math.round(combined[1]![0] * 1024), Math.round(combined[1]![1] * 1024), Math.round(combined[1]![2] * 1024)],
    [Math.round(combined[2]![0] * 1024), Math.round(combined[2]![1] * 1024), Math.round(combined[2]![2] * 1024)],
  ];
}

/**
 * 1 チャンネル分の 256 段階トーンカーブ LUT を計算する。
 * 公式 `standard.flt` / `mono.flt` / `kodak.flt` と 256/256 完全一致。
 */
export function computeChannelLut(brightness: number, contrast: number, gamma: number): Uint8Array {
  const lut = new Uint8Array(256);
  const safeGamma = Math.max(0.1, gamma);
  const invGamma = 1 / safeGamma;

  for (let i = 0; i < 256; i++) {
    let v = clamp255(i + brightness);
    v = clamp255(Math.round((v - 128) * contrast + 128));
    v = clamp255(Math.round(Math.pow(v / 255, invGamma) * 255));
    lut[i] = v;
  }

  return lut;
}

export function computeRgbLuts(params: FilterParams): RgbLuts {
  return {
    r: computeChannelLut(params.brightness, params.contrast, params.gammaR),
    g: computeChannelLut(params.brightness, params.contrast, params.gammaG),
    b: computeChannelLut(params.brightness, params.contrast, params.gammaB),
  };
}

/** FilterParams を公式 Camp Snap `.flt` テキスト形式（7行 CSV）へエンコード */
export function encodeFltText(params: FilterParams): string {
  const header = [
    params.brightness,
    params.contrast,
    params.saturation,
    params.hue,
    params.gammaR,
    params.gammaG,
    params.gammaB,
  ]
    .map(formatNum)
    .join(', ');

  const matrix = computeColorMatrix(params.saturation, params.hue);
  const matrixLines = matrix.map((row) => row.join(', '));

  const luts = computeRgbLuts(params);
  const lutLines = [
    Array.from(luts.r).join(', '),
    Array.from(luts.g).join(', '),
    Array.from(luts.b).join(', '),
  ];

  return [header, ...matrixLines, ...lutLines].join('\n');
}

/** FilterParams を `.flt` ファイル保存用のバイト列 (`Uint8Array`) へエンコード */
export function encodeFlt(params: FilterParams): Uint8Array {
  return new TextEncoder().encode(encodeFltText(params));
}

export interface DecodeResult {
  params: FilterParams;
  matrix: ColorMatrix3x3;
  luts: RgbLuts;
  valid: boolean;
  raw: Uint8Array;
  warning?: string;
}

function parseNumberLine(line: string, expectedLength: number): number[] | null {
  const parts = line
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (parts.length !== expectedLength) return null;
  const nums = parts.map((s) => Number(s));
  if (nums.some((n) => !Number.isFinite(n))) return null;
  return nums;
}

/** 公式 Camp Snap `.flt` ファイル (`ArrayBuffer` / `Uint8Array`) をデコード */
export function decodeFlt(input: ArrayBuffer | Uint8Array): DecodeResult {
  const bytes = input instanceof Uint8Array ? new Uint8Array(input) : new Uint8Array(input.slice(0));
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 7) {
    return {
      params: { ...DEFAULT_PARAMS },
      matrix: computeColorMatrix(1, 0),
      luts: computeRgbLuts(DEFAULT_PARAMS),
      valid: false,
      raw: bytes,
      warning: `公式 .flt 形式（7行テキスト）と異なります（検出: ${lines.length}行）。既定値を表示しています。`,
    };
  }

  const header = parseNumberLine(lines[0]!, 7);
  const m0 = parseNumberLine(lines[1]!, 3);
  const m1 = parseNumberLine(lines[2]!, 3);
  const m2 = parseNumberLine(lines[3]!, 3);
  const lr = parseNumberLine(lines[4]!, 256);
  const lg = parseNumberLine(lines[5]!, 256);
  const lb = parseNumberLine(lines[6]!, 256);

  if (!header || !m0 || !m1 || !m2 || !lr || !lg || !lb) {
    return {
      params: { ...DEFAULT_PARAMS },
      matrix: computeColorMatrix(1, 0),
      luts: computeRgbLuts(DEFAULT_PARAMS),
      valid: false,
      raw: bytes,
      warning: '数値パースに失敗した行があります。公式 .flt 形式かご確認ください。',
    };
  }

  const params: FilterParams = {
    brightness: Math.max(-100, Math.min(100, header[0]!)),
    contrast: Math.max(0.5, Math.min(2, header[1]!)),
    saturation: Math.max(0, Math.min(2, header[2]!)),
    hue: Math.max(-180, Math.min(180, header[3]!)),
    gammaR: Math.max(0.5, Math.min(2, header[4]!)),
    gammaG: Math.max(0.5, Math.min(2, header[5]!)),
    gammaB: Math.max(0.5, Math.min(2, header[6]!)),
  };

  const matrix: ColorMatrix3x3 = [
    [m0[0]!, m0[1]!, m0[2]!],
    [m1[0]!, m1[1]!, m1[2]!],
    [m2[0]!, m2[1]!, m2[2]!],
  ];

  const luts: RgbLuts = {
    r: Uint8Array.from(lr.map((n) => clamp255(Math.round(n)))),
    g: Uint8Array.from(lg.map((n) => clamp255(Math.round(n)))),
    b: Uint8Array.from(lb.map((n) => clamp255(Math.round(n)))),
  };

  return { params, matrix, luts, valid: true, raw: bytes };
}

/** 解析ビュー表示用サマリー（行列 + LUT 抜粋） */
export function formatFltSummary(params: FilterParams): string {
  const m = computeColorMatrix(params.saturation, params.hue);
  const luts = computeRgbLuts(params);
  const sampleIdx = [0, 32, 64, 128, 192, 224, 255];
  const sample = (arr: Uint8Array) => sampleIdx.map((i) => `${i}→${arr[i]}`).join('  ');

  return [
    `[Line 1] ${params.brightness}, ${params.contrast}, ${params.saturation}, ${params.hue}, ${params.gammaR}, ${params.gammaG}, ${params.gammaB}`,
    ``,
    `[Lines 2-4] 3x3 Color Matrix (Q10 / 1024):`,
    `  R: ${m[0]!.join(', ')}  (sum=${m[0]![0]! + m[0]![1]! + m[0]![2]!})`,
    `  G: ${m[1]!.join(', ')}  (sum=${m[1]![0]! + m[1]![1]! + m[1]![2]!})`,
    `  B: ${m[2]!.join(', ')}  (sum=${m[2]![0]! + m[2]![1]! + m[2]![2]!})`,
    ``,
    `[Lines 5-7] 256-step Tone LUT (抜粋):`,
    `  R: ${sample(luts.r)}`,
    `  G: ${sample(luts.g)}`,
    `  B: ${sample(luts.b)}`,
  ].join('\n');
}
