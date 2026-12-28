/**
 * 初期表示用のダミーサンプル画像（Canvas描画）を生成する。
 * 外部画像への依存なし・オフラインPWAでも即座に色味やコントラスト変化を確認できる。
 */
export function createSampleImageCanvas(width = 480, height = 320): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // 空のグラデーション
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.62);
  sky.addColorStop(0, '#2a6bb8');
  sky.addColorStop(0.55, '#6cb0e8');
  sky.addColorStop(1, '#fde3c0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // 太陽
  const sun = ctx.createRadialGradient(width * 0.76, height * 0.28, 6, width * 0.76, height * 0.28, 64);
  sun.addColorStop(0, '#fff7dc');
  sun.addColorStop(0.35, '#ffd778');
  sun.addColorStop(1, 'rgba(255, 215, 120, 0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(width * 0.76, height * 0.28, 64, 0, Math.PI * 2);
  ctx.fill();

  // 遠景の山
  ctx.fillStyle = '#536c8a';
  ctx.beginPath();
  ctx.moveTo(0, height * 0.64);
  ctx.lineTo(width * 0.2, height * 0.41);
  ctx.lineTo(width * 0.38, height * 0.56);
  ctx.lineTo(width * 0.62, height * 0.36);
  ctx.lineTo(width * 0.84, height * 0.54);
  ctx.lineTo(width, height * 0.44);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // 手前の丘（緑）
  const hill = ctx.createLinearGradient(0, height * 0.54, 0, height * 0.85);
  hill.addColorStop(0, '#5a9448');
  hill.addColorStop(1, '#2f5d2c');
  ctx.fillStyle = hill;
  ctx.beginPath();
  ctx.moveTo(0, height * 0.72);
  ctx.quadraticCurveTo(width * 0.28, height * 0.50, width * 0.58, height * 0.68);
  ctx.quadraticCurveTo(width * 0.82, height * 0.80, width, height * 0.62);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // 湖面
  const water = ctx.createLinearGradient(0, height * 0.74, 0, height);
  water.addColorStop(0, '#3e7da3');
  water.addColorStop(1, '#1d3c52');
  ctx.fillStyle = water;
  ctx.fillRect(0, height * 0.76, width, height * 0.24);

  // 小屋（暖色アクセント）
  ctx.fillStyle = '#e8dfd1';
  ctx.fillRect(width * 0.16, height * 0.58, 52, 34);
  ctx.fillStyle = '#c44536';
  ctx.beginPath();
  ctx.moveTo(width * 0.16 - 8, height * 0.58);
  ctx.lineTo(width * 0.16 + 26, height * 0.50);
  ctx.lineTo(width * 0.16 + 60, height * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3b2f2f';
  ctx.fillRect(width * 0.16 + 20, height * 0.58 + 14, 12, 20);

  // ミニカラーチャッカー（肌色・原色・グレー確認用）
  const swatches = [
    '#e0ac69', // skin tone
    '#d64545', // red
    '#3fa34d', // green
    '#2f6fd6', // blue
    '#f2c94c', // yellow
    '#ffffff', // white
    '#808080', // mid gray
    '#1f1f1f', // black
  ];
  const sw = 24;
  const sh = 18;
  const startX = width - swatches.length * (sw + 3) - 10;
  const startY = height - sh - 10;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(startX - 4, startY - 4, swatches.length * (sw + 3) + 5, sh + 8);
  swatches.forEach((color, idx) => {
    ctx.fillStyle = color;
    ctx.fillRect(startX + idx * (sw + 3), startY, sw, sh);
  });

  // 左下ラベル
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('SAMPLE / CAMP SNAP V105', 14, height - 14);

  return canvas;
}
