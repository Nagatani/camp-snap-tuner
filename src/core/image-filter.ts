import {
  computeColorMatrix,
  computeRgbLuts,
  type ColorMatrix3x3,
  type FilterParams,
  type RgbLuts,
} from './flt-format';

/**
 * Camp Snap V105 実機と同じアルゴリズム（3x3 Q10 カラー行列 + 256段階 RGB LUT）で
 * HTML5 Canvas へリアルタイム反映するモジュール。
 */

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/**
 * 元の `ImageData` を破壊せず、補正結果を新しい `ImageData`（または `target`）に書き込む。
 * 実機 `.flt` から読み込んだ生 `matrix` / `luts` を渡すことも可能。
 */
export function applyFilterToImageData(
  original: ImageData,
  params: FilterParams,
  target?: ImageData,
  overrideMatrix?: ColorMatrix3x3,
  overrideLuts?: RgbLuts,
): ImageData {
  const src = original.data;
  const out = target ?? new ImageData(original.width, original.height);
  const dst = out.data;

  const m = overrideMatrix ?? computeColorMatrix(params.saturation, params.hue);
  const luts = overrideLuts ?? computeRgbLuts(params);

  const m00 = m[0]![0]!;
  const m01 = m[0]![1]!;
  const m02 = m[0]![2]!;
  const m10 = m[1]![0]!;
  const m11 = m[1]![1]!;
  const m12 = m[1]![2]!;
  const m20 = m[2]![0]!;
  const m21 = m[2]![1]!;
  const m22 = m[2]![2]!;

  const lutR = luts.r;
  const lutG = luts.g;
  const lutB = luts.b;

  for (let i = 0; i < src.length; i += 4) {
    const r = src[i]!;
    const g = src[i + 1]!;
    const b = src[i + 2]!;

    // 1. 3x3 Q10 カラー行列適用 (右シフト 10 = ÷1024)
    const mr = clampByte((m00 * r + m01 * g + m02 * b) >> 10);
    const mg = clampByte((m10 * r + m11 * g + m12 * b) >> 10);
    const mb = clampByte((m20 * r + m21 * g + m22 * b) >> 10);

    // 2. 256 段階トーンカーブ LUT 適用
    dst[i] = lutR[mr]!;
    dst[i + 1] = lutG[mg]!;
    dst[i + 2] = lutB[mb]!;
    dst[i + 3] = src[i + 3]!;
  }

  return out;
}

/** 画像ファイルを読み込み、指定最大幅（既定: 480px）にリサイズした ImageData を返す */
export async function loadImageToCanvas(
  source: File | Blob | HTMLCanvasElement,
  canvas: HTMLCanvasElement,
  maxWidth = 480,
): Promise<ImageData> {
  let width: number;
  let height: number;
  let draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

  if (source instanceof HTMLCanvasElement) {
    width = source.width;
    height = source.height;
    draw = (ctx, w, h) => ctx.drawImage(source, 0, 0, w, h);
  } else {
    const bitmap = await createImageBitmap(source);
    width = bitmap.width;
    height = bitmap.height;
    draw = (ctx, w, h) => {
      ctx.drawImage(bitmap, 0, 0, w, h);
      bitmap.close();
    };
  }

  const scale = width > maxWidth ? maxWidth / width : 1;
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));

  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D コンテキストを取得できませんでした。');

  ctx.clearRect(0, 0, targetW, targetH);
  draw(ctx, targetW, targetH);

  return ctx.getImageData(0, 0, targetW, targetH);
}
