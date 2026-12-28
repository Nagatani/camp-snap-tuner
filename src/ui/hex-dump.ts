/**
 * デバッグ用 Hex + ASCII ダンプ整形ヘルパー
 */
export function formatHexDump(bytes: Uint8Array, maxBytes = 128): string {
  const length = Math.min(bytes.length, maxBytes);
  const lines: string[] = [];

  for (let offset = 0; offset < length; offset += 16) {
    const addr = offset.toString(16).toUpperCase().padStart(4, '0');
    const hexParts: string[] = [];
    const asciiParts: string[] = [];

    for (let i = 0; i < 16; i++) {
      const idx = offset + i;
      if (idx < length) {
        const b = bytes[idx]!;
        hexParts.push(b.toString(16).toUpperCase().padStart(2, '0'));
        asciiParts.push(b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.');
      } else {
        hexParts.push('  ');
        asciiParts.push(' ');
      }
      if (i === 7) hexParts.push('');
    }

    lines.push(`${addr}  ${hexParts.join(' ')}  |${asciiParts.join('')}|`);
  }

  if (bytes.length > maxBytes) {
    lines.push(`... (${bytes.length - maxBytes} bytes 省略 / 合計 ${bytes.length} bytes)`);
  }

  return lines.join('\n');
}
