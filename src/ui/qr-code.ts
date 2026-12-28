/**
 * 依存ゼロ・完全オフライン動作の QR コード生成モジュール（ISO/IEC 18004）
 * 対応: Byte モード / 誤り訂正レベル L / Version 1〜6（最大 134 バイト）
 */

interface VersionSpec {
  version: number;
  size: number;
  totalDataCodewords: number;
  ecCodewordsPerBlock: number;
  numBlocks: number;
  alignCenters: number[];
}

// ISO/IEC 18004 Table 7 & 9 (EC Level L, single-block versions 1-5 & 2-block version 6)
const VERSION_SPECS: readonly VersionSpec[] = [
  { version: 1, size: 21, totalDataCodewords: 19, ecCodewordsPerBlock: 7, numBlocks: 1, alignCenters: [] },
  { version: 2, size: 25, totalDataCodewords: 34, ecCodewordsPerBlock: 10, numBlocks: 1, alignCenters: [6, 18] },
  { version: 3, size: 29, totalDataCodewords: 55, ecCodewordsPerBlock: 15, numBlocks: 1, alignCenters: [6, 22] },
  { version: 4, size: 33, totalDataCodewords: 80, ecCodewordsPerBlock: 20, numBlocks: 1, alignCenters: [6, 26] },
  { version: 5, size: 37, totalDataCodewords: 108, ecCodewordsPerBlock: 26, numBlocks: 1, alignCenters: [6, 30] },
  { version: 6, size: 41, totalDataCodewords: 136, ecCodewordsPerBlock: 18, numBlocks: 2, alignCenters: [6, 34] },
];

// GF(256) 演算テーブル (primitive polynomial 0x11d)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255]!;
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a]! + GF_LOG[b]!]!;
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const factor = GF_EXP[i]!;
    for (let j = 0; j < poly.length; j++) {
      next[j]! ^= poly[j]!;
      next[j + 1]! ^= gfMul(poly[j]!, factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data: number[], ecCount: number): number[] {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Array<number>(ecCount).fill(0);
  for (const byte of data) {
    const factor = byte ^ res.shift()!;
    res.push(0);
    if (factor !== 0) {
      for (let i = 0; i < ecCount; i++) {
        res[i]! ^= gfMul(gen[i + 1]!, factor);
      }
    }
  }
  return res;
}

function pickVersion(byteLength: number): VersionSpec {
  // Byte mode overhead: 4-bit mode + 8-bit length + 4-bit terminator ≈ 2 bytes
  for (const spec of VERSION_SPECS) {
    if (byteLength + 2 <= spec.totalDataCodewords) return spec;
  }
  throw new Error(`URL が長すぎて QR コードを生成できません (${byteLength} bytes)`);
}

function encodeDataCodewords(bytes: Uint8Array, spec: VersionSpec): number[] {
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Mode indicator: Byte (0100)
  pushBits(0b0100, 4);
  // Character count (8 bits for versions 1-9)
  pushBits(bytes.length, 8);
  // Payload bytes
  for (const b of bytes) pushBits(b, 8);

  const maxBits = spec.totalDataCodewords * 8;
  // Terminator (up to 4 zero bits)
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  // Align to byte boundary
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) {
      byte = (byte << 1) | bits[i + j]!;
    }
    codewords.push(byte);
  }

  // Pad codewords alternating 0xEC, 0x11
  let padIdx = 0;
  while (codewords.length < spec.totalDataCodewords) {
    codewords.push(padIdx % 2 === 0 ? 0xec : 0x11);
    padIdx++;
  }

  return codewords;
}

function interleaveCodewords(data: number[], spec: VersionSpec): number[] {
  const blockLen = Math.floor(data.length / spec.numBlocks);
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];

  for (let b = 0; b < spec.numBlocks; b++) {
    const start = b * blockLen;
    const block = data.slice(start, start + blockLen);
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEc(block, spec.ecCodewordsPerBlock));
  }

  const result: number[] = [];
  for (let i = 0; i < blockLen; i++) {
    for (let b = 0; b < spec.numBlocks; b++) result.push(dataBlocks[b]![i]!);
  }
  for (let i = 0; i < spec.ecCodewordsPerBlock; i++) {
    for (let b = 0; b < spec.numBlocks; b++) result.push(ecBlocks[b]![i]!);
  }
  return result;
}

// Format info bits for EC Level L (01) and mask 0..7 (BCH encoded + XOR 0x5412)
const FORMAT_BITS_L = [
  0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976,
];

function createMatrix(spec: VersionSpec): { modules: boolean[][]; reserved: boolean[][] } {
  const n = spec.size;
  const modules = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const reserved = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));

  const set = (r: number, c: number, val: boolean) => {
    if (r < 0 || r >= n || c < 0 || c >= n) return;
    modules[r]![c] = val;
    reserved[r]![c] = true;
  };

  // Finder patterns + separators
  const placeFinder = (row: number, col: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark =
          inside &&
          (dr === 0 ||
            dr === 6 ||
            dc === 0 ||
            dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        set(row + dr, col + dc, dark);
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  const ac = spec.alignCenters;
  for (const r of ac) {
    for (const c of ac) {
      if (reserved[r]![c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          set(r + dr, c + dc, dark);
        }
      }
    }
  }

  // Dark module
  set(4 * spec.version + 9, 8, true);

  // Reserve format info areas
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8]![i] = true;
      reserved[i]![8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8]![n - 1 - i] = true;
    reserved[n - 1 - i]![8] = true;
  }

  return { modules, reserved };
}

function placeData(modules: boolean[][], reserved: boolean[][], codewords: number[]): void {
  const n = modules.length;
  const bits: boolean[] = [];
  for (const cw of codewords) {
    for (let i = 7; i >= 0; i--) bits.push(((cw >>> i) & 1) === 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let col = n - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let i = 0; i < n; i++) {
      const r = upward ? n - 1 - i : i;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!reserved[r]![c]) {
          modules[r]![c] = bitIdx < bits.length ? bits[bitIdx]! : false;
          bitIdx++;
        }
      }
    }
    upward = !upward;
  }
}

function maskFn(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function applyFormatBits(modules: boolean[][], mask: number): void {
  const n = modules.length;
  const bits = FORMAT_BITS_L[mask]!;
  for (let i = 0; i <= 5; i++) modules[8]![i] = ((bits >>> i) & 1) === 1;
  modules[8]![7] = ((bits >>> 6) & 1) === 1;
  modules[8]![8] = ((bits >>> 7) & 1) === 1;
  modules[7]![8] = ((bits >>> 8) & 1) === 1;
  for (let i = 9; i <= 14; i++) modules[14 - i]![8] = ((bits >>> i) & 1) === 1;

  for (let i = 0; i <= 7; i++) modules[n - 1 - i]![8] = ((bits >>> i) & 1) === 1;
  for (let i = 8; i <= 14; i++) modules[8]![n - 15 + i] = ((bits >>> i) & 1) === 1;
}

function computePenalty(modules: boolean[][]): number {
  const n = modules.length;
  let score = 0;
  for (let r = 0; r < n; r++) {
    let run = 1;
    for (let c = 1; c < n; c++) {
      if (modules[r]![c] === modules[r]![c - 1]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else {
        run = 1;
      }
    }
  }
  for (let c = 0; c < n; c++) {
    let run = 1;
    for (let r = 1; r < n; r++) {
      if (modules[r]![c] === modules[r - 1]![c]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else {
        run = 1;
      }
    }
  }
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = modules[r]![c];
      if (v === modules[r]![c + 1] && v === modules[r + 1]![c] && v === modules[r + 1]![c + 1]) {
        score += 3;
      }
    }
  }
  return score;
}

/** 文字列から QR コードの 2 次元モジュール配列を生成 */
export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const spec = pickVersion(bytes.length);
  const data = encodeDataCodewords(bytes, spec);
  const interleaved = interleaveCodewords(data, spec);

  const base = createMatrix(spec);
  placeData(base.modules, base.reserved, interleaved);

  let bestMask = 0;
  let bestScore = Number.POSITIVE_INFINITY;
  let bestModules = base.modules;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = base.modules.map((row) => row.slice());
    for (let r = 0; r < spec.size; r++) {
      for (let c = 0; c < spec.size; c++) {
        if (!base.reserved[r]![c] && maskFn(mask, r, c)) {
          candidate[r]![c] = !candidate[r]![c];
        }
      }
    }
    applyFormatBits(candidate, mask);
    const score = computePenalty(candidate);
    if (score < bestScore) {
      bestScore = score;
      bestMask = mask;
      bestModules = candidate;
    }
  }

  void bestMask;
  return bestModules;
}

/** Canvas 要素へ鮮明な QR コードを描画 */
export function renderQrToCanvas(
  canvas: HTMLCanvasElement,
  text: string,
  pixelSize = 180,
  quietZone = 3,
): void {
  const matrix = generateQrMatrix(text);
  const totalModules = matrix.length + quietZone * 2;
  const scale = Math.max(2, Math.floor(pixelSize / totalModules));
  const size = totalModules * scale;

  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#242420';
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix.length; c++) {
      if (matrix[r]![c]) {
        ctx.fillRect((c + quietZone) * scale, (r + quietZone) * scale, scale, scale);
      }
    }
  }
}
