import type { FilterParams } from './flt-format';

/**
 * HTML5 Canvas リアルタイム画像フィルター処理モジュール
 *
 * 【差し替えポイント】
 * 実機（Camp Snap V105）の色再現・トーンカーブ解析が進んだら、
 * `applyFilterToImageData` 内の計算式を調整してください。
 */

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/**
 * 元の `ImageData` を破壊せず、補正結果を新しい `ImageData`（または `target`）に書き込む。
 */
export function applyFilterToImageData(
  original: ImageData,
  params: FilterParams,
  target?: ImageData,
): ImageData {
  const src = original.data;
  const out = target ?? new ImageData(original.width, original.height);
  const dst = out.data;

  // 事前計算（ループ外で求めてスマホでも高速に動作させる）
  const brightnessOffset = params.brightness * 1.28; // -128..+128
  const contrastFactor = Math.pow((params.contrast + 100) / 100, 2); // 0..4 (0 -> 1.0)
  const saturationFactor = 1 + params.saturation / 100; // 0..2
  const invGamma = 1 / Math.max(0.2, params.gamma / 100);

  const rGain = 1 + params.red / 150;
  const gGain = 1 + params.green / 150;
  const bGain = 1 + params.blue / 150;

  // ガンマLUT (0..255) で毎ピクセル Math.pow を回避
  const gammaLut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    gammaLut[i] = Math.round(Math.pow(i / 255, invGamma) * 255);
  }

  for (let i = 0; i < src.length; i += 4) {
    let r = src[i]!;
    let g = src[i + 1]!;
    let b = src[i + 2]!;

    // 1. RGBバランス
    r *= rGain;
    g *= gGain;
    b *= bGain;

    // 2. 明るさ
    r += brightnessOffset;
    g += brightnessOffset;
    b += brightnessOffset;

    // 3. コントラスト
    r = (r - 128) * contrastFactor + 128;
    g = (g - 128) * contrastFactor + 128;
    b = (b - 128) * contrastFactor + 128;

    // 4. 彩度（Rec.709 輝度係数）
    if (params.saturation !== 0) {
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = luma + (r - luma) * saturationFactor;
      g = luma + (g - luma) * saturationFactor;
      b = luma + (b - luma) * saturationFactor;
    }

    // 5. ガンマLUT適用
    dst[i] = gammaLut[clampByte(Math.round(r))]!;
    dst[i + 1] = gammaLut[clampByte(Math.round(g))]!;
    dst[i + 2] = gammaLut[clampByte(Math.round(b))]!;
    dst[i + 3] = src[i + 3]!;
  }

  // 6. シャープネス（軽量な3x3アンシャープマスク）
  if (params.sharpness > 0) {
    applyLightSharpen(out, params.sharpness / 100);
  }

  return out;
}

function applyLightSharpen(imageData: ImageData, amount: number): void {
  const { width, height, data } = imageData;
  const copy = new Uint8ClampedArray(data);
  const strength = amount * 0.85;

  for (let y = 1; y < height - 1; y++) {
    const row = y * width * 4;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x * 4;
      const top = idx - width * 4;
      const bottom = idx + width * 4;
      const left = idx - 4;
      const right = idx + 4;

      for (let c = 0; c < 3; c++) {
        const center = copy[idx + c]!;
        const blur = (copy[top + c]! + copy[bottom + c]! + copy[left + c]! + copy[right + c]!) * 0.25;
        data[idx + c] = clampByte(center + (center - blur) * strength);
      }
    }
  }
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
