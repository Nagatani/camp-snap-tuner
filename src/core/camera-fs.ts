/**
 * File System Access API ラッパー（＋非対応ブラウザ向けダウンロードフォールバック）
 */

export interface DirectoryPickerWindow extends Window {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
    startIn?: 'desktop' | 'documents' | 'downloads' | 'music' | 'pictures' | 'videos';
  }) => Promise<FileSystemDirectoryHandle>;
}

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as DirectoryPickerWindow).showDirectoryPicker === 'function';
}

export async function pickCameraDirectory(): Promise<FileSystemDirectoryHandle> {
  const win = window as DirectoryPickerWindow;
  if (!win.showDirectoryPicker) {
    throw new Error('お使いのブラウザは File System Access API（フォルダ直接編集）に対応していません。ダウンロード機能をご利用ください。');
  }

  try {
    return await win.showDirectoryPicker({
      id: 'camp-snap-camera',
      mode: 'readwrite',
    });
  } catch (err) {
    if (err instanceof DOMException) {
      if (err.name === 'AbortError') {
        throw new Error('フォルダの選択がキャンセルされました。');
      }
      if (err.name === 'SecurityError' || err.name === 'NotAllowedError') {
        throw new Error('カメラストレージへのアクセスが拒否されました。もう一度お試しください。');
      }
    }
    throw new Error(`フォルダを開けませんでした: ${err instanceof Error ? err.message : String(err)}`);
  }
}

export interface CameraPhotoEntry {
  /** 表示用パス（例: DCIM/100MEDIA/CS0001.JPG） */
  path: string;
  handle: FileSystemFileHandle;
}

const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

function isImageFileName(name: string): boolean {
  const lower = name.toLowerCase();
  return IMAGE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/**
 * フォルダ内（ルートおよび DCIM などのサブフォルダ最大2階層）の画像ファイルを列挙する。
 * 枚数が多いSDカードでも重くならないよう、既定で最大 60 件まで返す。
 */
export async function listCameraPhotos(
  dirHandle: FileSystemDirectoryHandle,
  maxCount = 60,
): Promise<CameraPhotoEntry[]> {
  const photos: CameraPhotoEntry[] = [];

  async function scan(dir: FileSystemDirectoryHandle, prefix: string, depth: number): Promise<void> {
    if (photos.length >= maxCount || depth > 2) return;
    const entries = (dir as FileSystemDirectoryHandle & {
      values(): AsyncIterableIterator<FileSystemHandle>;
    }).values();

    for await (const entry of entries) {
      if (photos.length >= maxCount) break;
      const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.kind === 'file' && isImageFileName(entry.name)) {
        photos.push({ path: fullPath, handle: entry as FileSystemFileHandle });
      } else if (entry.kind === 'directory' && !entry.name.startsWith('.')) {
        await scan(entry as FileSystemDirectoryHandle, fullPath, depth + 1);
      }
    }
  }

  await scan(dirHandle, '', 0);
  // ファイル名降順（新しい撮影ファイルを先に表示しやすい）
  return photos.sort((a, b) => b.path.localeCompare(a.path));
}

/** フォルダ内の `.flt` ファイル名一覧を取得（大文字小文字区別なし） */
export async function listFilterFiles(dirHandle: FileSystemDirectoryHandle): Promise<string[]> {
  const files: string[] = [];
  const entries = (dirHandle as FileSystemDirectoryHandle & {
    values(): AsyncIterableIterator<FileSystemHandle>;
  }).values();

  for await (const entry of entries) {
    if (entry.kind === 'file' && entry.name.toLowerCase().endsWith('.flt')) {
      files.push(entry.name);
    }
  }

  return files.sort((a, b) => a.localeCompare(b));
}

export async function readFilterFile(dirHandle: FileSystemDirectoryHandle, fileName: string): Promise<ArrayBuffer> {
  const fileHandle = await dirHandle.getFileHandle(fileName, { create: false });
  const file = await fileHandle.getFile();
  return file.arrayBuffer();
}

export async function writeFilterFile(
  dirHandle: FileSystemDirectoryHandle,
  fileName: string,
  bytes: Uint8Array,
): Promise<void> {
  const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  // Uint8Array を厳密な ArrayBuffer スライスとして書き込む
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  await writable.write(copy);
  await writable.close();
}

/** iOS Safari / Firefox 等の非対応ブラウザ向け `<a download>` フォールバック */
export function downloadFilterFile(fileName: string, bytes: Uint8Array): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
