import './letforge/theme/tokens.css';
import './letforge/theme/base.css';
import { letforge } from './letforge';
import { toast } from './letforge/web-components/tl-toast';
import type { TlSlider } from './letforge/web-components/tl-slider';
import type { TlInput } from './letforge/web-components/tl-input';
import type { TlSelect } from './letforge/web-components/tl-select';
import type { TlSwitch } from './letforge/web-components/tl-switch';
import type { TlBadge } from './letforge/web-components/tl-badge';
import type { TlAlert } from './letforge/web-components/tl-alert';
import './styles.css';

import {
  DEFAULT_PARAMS,
  FLT_MAGIC,
  FLT_OFFSETS,
  PARAM_SPECS,
  computeChecksum,
  decodeFlt,
  encodeFlt,
  formatAsTextPreview,
  type FilterParams,
} from './core/flt-format';
import { applyFilterToImageData, loadImageToCanvas } from './core/image-filter';
import { createSampleImageCanvas } from './core/sample-image';
import {
  downloadFilterFile,
  isFileSystemAccessSupported,
  listCameraPhotos,
  listFilterFiles,
  pickCameraDirectory,
  readFilterFile,
  writeFilterFile,
  type CameraPhotoEntry,
} from './core/camera-fs';
import {
  BUILTIN_PRESETS,
  addUserPreset,
  deleteUserPreset,
  loadUserPresets,
  type FilterPreset,
} from './core/presets';
import { formatHexDump } from './ui/hex-dump';

const PREVIEW_MAX_WIDTH = 480;

interface AppState {
  params: FilterParams;
  savedParams: FilterParams;
  loadedFileName: string | null;
  hasSaved: boolean;
  baseBuffer: Uint8Array | null;
  dirHandle: FileSystemDirectoryHandle | null;
  dirFiles: string[];
  dirPhotos: CameraPhotoEntry[];
  originalImageData: ImageData | null;
  renderBuffer: ImageData | null;
  compareOriginal: boolean;
  userPresets: FilterPreset[];
}

const state: AppState = {
  params: { ...DEFAULT_PARAMS },
  savedParams: { ...DEFAULT_PARAMS },
  loadedFileName: null,
  hasSaved: false,
  baseBuffer: null,
  dirHandle: null,
  dirFiles: [],
  dirPhotos: [],
  originalImageData: null,
  renderBuffer: null,
  compareOriginal: false,
  userPresets: loadUserPresets(),
};

// DOM参照
const el = <T extends HTMLElement>(id: string): T => {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Element #${id} not found`);
  return node as T;
};

const canvas = el<HTMLCanvasElement>('preview-canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
const compareBadge = el<HTMLElement>('compare-badge');
const previewSizeInfo = el<HTMLElement>('preview-size-info');
const previewTimeInfo = el<HTMLElement>('preview-time-info');

const alertUnsupported = el<TlAlert>('alert-fs-unsupported');
const alertEject = el<TlAlert>('alert-eject');
const alertFormatWarning = el<TlAlert>('alert-format-warning');
const alertPwaInstall = el<TlAlert>('alert-pwa-install');
const pwaInstallText = el<HTMLElement>('pwa-install-text');
const btnPwaInstall = el<HTMLElement>('btn-pwa-install');

const badgeConnStatus = el<TlBadge>('badge-conn-status');
const textDirName = el<HTMLElement>('text-dir-name');
const btnConnect = el<HTMLElement>('btn-connect-camera');
const btnDisconnect = el<HTMLElement>('btn-disconnect-camera');
const inputFileName = el<TlInput>('input-file-name');
const cameraFileListWrap = el<HTMLElement>('camera-file-list-wrap');
const selectCameraFile = el<TlSelect>('select-camera-file');
const cameraPhotoPicker = el<HTMLElement>('camera-photo-picker');
const selectCameraPhoto = el<TlSelect>('select-camera-photo');
const btnLoadCamera = el<HTMLElement>('btn-load-camera');
const btnSaveCamera = el<HTMLElement>('btn-save-camera');
const btnDownloadFlt = el<HTMLElement>('btn-download-flt');
const btnQuickSave = el<HTMLElement>('btn-quick-save');
const btnQuickDownload = el<HTMLElement>('btn-quick-download');
const quickSaveHint = el<HTMLElement>('quick-save-hint');
const activeFilterName = el<HTMLElement>('active-filter-name');
const badgeDirty = el<TlBadge>('badge-dirty');
const flowSteps = Array.from(document.querySelectorAll<HTMLButtonElement>('.flow-step'));
const btnLoadLocal = el<HTMLElement>('btn-load-local');
const inputLocalFlt = el<HTMLInputElement>('input-local-flt');

const inputSampleImage = el<HTMLInputElement>('input-sample-image');
const btnUploadImage = el<HTMLElement>('btn-upload-image');
const btnResetImage = el<HTMLElement>('btn-reset-image');
const toggleCompare = el<TlSwitch>('toggle-compare');

const slidersContainer = el<HTMLElement>('sliders-container');
const btnResetParams = el<HTMLElement>('btn-reset-params');

const inputPresetName = el<TlInput>('input-preset-name');
const btnSavePreset = el<HTMLElement>('btn-save-preset');
const builtinPresetsEl = el<HTMLElement>('builtin-presets');
const userPresetsEl = el<HTMLElement>('user-presets');

const badgeFileSize = el<TlBadge>('badge-file-size');
const badgeChecksum = el<TlBadge>('badge-checksum');
const badgeMagic = el<TlBadge>('badge-magic');
const hexDumpOutput = el<HTMLElement>('hex-dump-output');
const offsetTableBody = el<HTMLElement>('offset-table-body');
const textPreviewOutput = el<HTMLElement>('text-preview-output');
const btnCopyHex = el<HTMLElement>('btn-copy-hex');

const btnModeToggle = el<HTMLElement>('btn-mode-toggle');
const btnSoundToggle = el<HTMLElement>('btn-sound-toggle');

const sliderElements = new Map<keyof FilterParams, TlSlider>();
let renderRafId = 0;

function getTargetFileName(): string {
  const raw = (inputFileName.value || '').trim();
  if (!raw) return 'FILTER.FLT';
  return raw.includes('.') ? raw : `${raw}.FLT`;
}

function getEncodedBytes(): Uint8Array {
  return encodeFlt(state.params, state.baseBuffer);
}

function isParamsDirty(): boolean {
  return PARAM_SPECS.some((spec) => state.params[spec.key] !== state.savedParams[spec.key]);
}

function updateWorkflowUi(): void {
  const connected = Boolean(state.dirHandle);
  const loaded = Boolean(state.loadedFileName);
  const dirty = isParamsDirty();

  activeFilterName.textContent = state.loadedFileName
    ? state.loadedFileName
    : `未読込（保存先: ${getTargetFileName()}）`;
  badgeDirty.hidden = !dirty;

  if (connected) {
    btnQuickSave.removeAttribute('disabled');
    quickSaveHint.textContent = dirty
      ? `未保存の変更があります。「${getTargetFileName()}」へ上書き保存または入れ替えできます。`
      : `接続済み（${state.dirHandle!.name}）。スライダー調整後にすぐ上書き保存できます。`;
  } else {
    btnQuickSave.setAttribute('disabled', '');
    quickSaveHint.textContent = '※ カメラ接続すると自動で現在の .flt を読み込み、ここですぐ上書き保存できます。';
  }

  // 4ステップ状態: connect -> load -> tune -> save
  let states: Record<string, 'done' | 'active' | 'idle'>;
  if (!connected) {
    states = {
      connect: 'active',
      load: loaded ? 'done' : 'idle',
      tune: dirty ? 'active' : 'idle',
      save: 'idle',
    };
  } else if (!loaded && !dirty && !state.hasSaved) {
    states = { connect: 'done', load: 'active', tune: 'idle', save: 'idle' };
  } else if (state.hasSaved && !dirty) {
    states = { connect: 'done', load: 'done', tune: 'done', save: 'done' };
  } else if (dirty) {
    states = { connect: 'done', load: 'done', tune: 'done', save: 'active' };
  } else {
    states = { connect: 'done', load: 'done', tune: 'active', save: 'idle' };
  }

  for (const stepEl of flowSteps) {
    const key = stepEl.dataset.step ?? '';
    stepEl.dataset.state = states[key] ?? 'idle';
  }
}

// プレビュー描画（requestAnimationFrame で間引きしてスマホでも快適に）
function scheduleRender(): void {
  updateWorkflowUi();
  if (renderRafId) return;
  renderRafId = requestAnimationFrame(() => {
    renderRafId = 0;
    renderPreview();
    renderBinaryDebug();
  });
}

function renderPreview(): void {
  if (!state.originalImageData) return;

  if (state.compareOriginal) {
    ctx.putImageData(state.originalImageData, 0, 0);
    compareBadge.hidden = false;
    previewTimeInfo.textContent = '元画像表示中';
    return;
  }

  compareBadge.hidden = true;
  const start = performance.now();
  state.renderBuffer = applyFilterToImageData(
    state.originalImageData,
    state.params,
    state.renderBuffer ?? undefined,
  );
  ctx.putImageData(state.renderBuffer, 0, 0);
  const elapsed = performance.now() - start;
  previewTimeInfo.textContent = `${elapsed.toFixed(1)} ms`;
}

function renderBinaryDebug(): void {
  const bytes = getEncodedBytes();
  const checksum = computeChecksum(bytes, FLT_OFFSETS.CHECKSUM);
  const magicMatched = FLT_MAGIC.every((b, idx) => bytes[FLT_OFFSETS.MAGIC + idx] === b);

  badgeFileSize.textContent = `${bytes.length} bytes`;
  badgeChecksum.textContent = `Checksum: 0x${checksum.toString(16).toUpperCase().padStart(4, '0')}`;
  badgeChecksum.setAttribute('variant', 'success');
  badgeMagic.textContent = magicMatched ? 'Magic: CSFL' : 'Magic: 不一致';
  badgeMagic.setAttribute('variant', magicMatched ? 'neutral' : 'warning');

  hexDumpOutput.textContent = formatHexDump(bytes, 128);
  textPreviewOutput.textContent = formatAsTextPreview(state.params);

  // オフセット一覧テーブル
  const rows = PARAM_SPECS.map((spec) => {
    const val = bytes[spec.offset] ?? 0;
    const hex = `0x${val.toString(16).toUpperCase().padStart(2, '0')}`;
    const type = spec.key === 'gamma' || spec.key === 'sharpness' ? 'uint8' : 'int8';
    return `<tr>
      <td><code>0x${spec.offset.toString(16).toUpperCase().padStart(2, '0')}</code></td>
      <td>${spec.label}</td>
      <td><code>${type}</code></td>
      <td><code>${state.params[spec.key]} (${hex})</code></td>
    </tr>`;
  });
  rows.push(`<tr>
    <td><code>0x${FLT_OFFSETS.CHECKSUM.toString(16).toUpperCase().padStart(2, '0')}..1F</code></td>
    <td>チェックサム</td>
    <td><code>uint16 LE</code></td>
    <td><code>0x${checksum.toString(16).toUpperCase().padStart(4, '0')}</code></td>
  </tr>`);
  offsetTableBody.innerHTML = rows.join('');
}

// スライダーUI生成
function initSliders(): void {
  slidersContainer.innerHTML = '';
  for (const spec of PARAM_SPECS) {
    const row = document.createElement('div');
    row.className = 'slider-row';

    const slider = document.createElement('tl-slider') as TlSlider;
    slider.setAttribute('label', spec.label);
    slider.setAttribute('min', String(spec.min));
    slider.setAttribute('max', String(spec.max));
    slider.setAttribute('step', String(spec.step));
    slider.setAttribute('value', String(state.params[spec.key]));
    slider.setAttribute('unit', spec.unit);

    slider.addEventListener('tl-input', (ev) => {
      const value = (ev as CustomEvent<{ value: number }>).detail.value;
      state.params[spec.key] = value;
      scheduleRender();
    });

    const meta = document.createElement('div');
    meta.className = 'slider-row__meta';
    meta.textContent = `offset 0x${spec.offset.toString(16).toUpperCase().padStart(2, '0')}`;

    row.append(slider, meta);
    slidersContainer.append(row);
    sliderElements.set(spec.key, slider);
  }
}

function syncSlidersFromParams(): void {
  for (const spec of PARAM_SPECS) {
    const slider = sliderElements.get(spec.key);
    if (slider) {
      slider.value = state.params[spec.key];
    }
  }
}

function applyParams(next: FilterParams): void {
  state.params = { ...next };
  syncSlidersFromParams();
  scheduleRender();
}

// プリセット描画
function summarizeParams(p: FilterParams): string {
  return `B:${p.brightness} C:${p.contrast} S:${p.saturation} G:${(p.gamma / 100).toFixed(2)} RGB:${p.red}/${p.green}/${p.blue}`;
}

function createPresetRow(preset: FilterPreset): HTMLElement {
  const item = document.createElement('div');
  item.className = 'preset-item';

  const info = document.createElement('div');
  info.className = 'preset-item__info';
  const name = document.createElement('div');
  name.className = 'preset-item__name';
  name.textContent = preset.name;
  const summary = document.createElement('div');
  summary.className = 'preset-item__summary';
  summary.textContent = summarizeParams(preset.params);
  info.append(name, summary);

  const actions = document.createElement('div');
  actions.className = 'preset-item__actions';

  const applyBtn = document.createElement('tl-button');
  applyBtn.setAttribute('variant', 'outline');
  applyBtn.setAttribute('size', 'sm');
  applyBtn.textContent = '適用';
  applyBtn.addEventListener('click', () => {
    applyParams(preset.params);
    toast({ variant: 'neutral', title: `プリセット「${preset.name}」を適用しました`, duration: 2200 });
  });
  actions.append(applyBtn);

  if (!preset.builtin) {
    const delBtn = document.createElement('tl-button');
    delBtn.setAttribute('variant', 'ghost');
    delBtn.setAttribute('size', 'sm');
    delBtn.setAttribute('data-sound', 'trash');
    delBtn.setAttribute('aria-label', `${preset.name} を削除`);
    delBtn.innerHTML = '<lf-icon name="trash"></lf-icon>';
    delBtn.addEventListener('click', () => {
      state.userPresets = deleteUserPreset(preset.id);
      renderPresets();
      toast({ variant: 'neutral', title: `「${preset.name}」を削除しました`, duration: 2200 });
    });
    actions.append(delBtn);
  }

  item.append(info, actions);
  return item;
}

function renderPresets(): void {
  builtinPresetsEl.innerHTML = '';
  for (const preset of BUILTIN_PRESETS) {
    builtinPresetsEl.append(createPresetRow(preset));
  }

  userPresetsEl.innerHTML = '';
  if (state.userPresets.length === 0) {
    const empty = document.createElement('tl-empty-state');
    empty.setAttribute('heading', '保存されたプリセットはありません');
    empty.setAttribute('description', '上の入力欄から現在の調整をワンタップ保存できます。');
    userPresetsEl.append(empty);
  } else {
    for (const preset of state.userPresets) {
      userPresetsEl.append(createPresetRow(preset));
    }
  }
}

// 接続UI更新
function updateConnectionUi(): void {
  const connected = Boolean(state.dirHandle);
  badgeConnStatus.textContent = connected ? '接続中' : '未接続';
  badgeConnStatus.setAttribute('variant', connected ? 'success' : 'neutral');
  textDirName.textContent = state.dirHandle ? state.dirHandle.name : '（未選択）';
  btnDisconnect.hidden = !connected;

  if (connected) {
    btnLoadCamera.removeAttribute('disabled');
    btnSaveCamera.removeAttribute('disabled');
  } else {
    btnLoadCamera.setAttribute('disabled', '');
    btnSaveCamera.setAttribute('disabled', '');
  }
  updateWorkflowUi();

  if (connected && state.dirFiles.length > 0) {
    cameraFileListWrap.hidden = false;
    selectCameraFile.innerHTML = state.dirFiles
      .map((name) => `<option value="${name}">${name}</option>`)
      .join('');
    selectCameraFile.value = state.dirFiles[0]!;
    if (!inputFileName.value || inputFileName.value === 'FILTER.FLT') {
      inputFileName.value = state.dirFiles[0]!;
    }
  } else {
    cameraFileListWrap.hidden = true;
    selectCameraFile.innerHTML = '';
  }

  if (connected && state.dirPhotos.length > 0) {
    cameraPhotoPicker.hidden = false;
    selectCameraPhoto.innerHTML = state.dirPhotos
      .map((p) => `<option value="${p.path}">${p.path}</option>`)
      .join('');
  } else {
    cameraPhotoPicker.hidden = true;
    selectCameraPhoto.innerHTML = '';
  }
}

async function loadBinaryIntoState(buffer: ArrayBuffer, fileName: string): Promise<void> {
  const decoded = decodeFlt(buffer);
  state.baseBuffer = decoded.raw;
  state.loadedFileName = fileName;
  state.savedParams = { ...decoded.params };
  state.hasSaved = false;
  inputFileName.value = fileName;
  applyParams(decoded.params);

  if (decoded.warning) {
    alertFormatWarning.textContent = decoded.warning;
    alertFormatWarning.hidden = false;
  } else {
    alertFormatWarning.hidden = true;
  }

  toast({
    variant: decoded.magicMatched ? 'success' : 'warning',
    title: `${fileName} を読み込みました`,
    description: decoded.magicMatched
      ? 'パラメータとバイナリ解析ビューに反映しました。'
      : '既知ヘッダーと不一致のため Raw Hexダンプをご確認ください。',
  });
}

// サンプル画像ロード
async function setSampleImage(source: File | HTMLCanvasElement): Promise<void> {
  try {
    state.originalImageData = await loadImageToCanvas(source, canvas, PREVIEW_MAX_WIDTH);
    state.renderBuffer = null;
    previewSizeInfo.textContent = `${state.originalImageData.width} × ${state.originalImageData.height} px`;
    scheduleRender();
  } catch (err) {
    toast({
      variant: 'danger',
      title: '画像の読み込みに失敗しました',
      description: err instanceof Error ? err.message : String(err),
    });
  }
}

async function saveToCamera(): Promise<void> {
  if (!state.dirHandle) return;
  const fileName = getTargetFileName();
  const bytes = getEncodedBytes();
  try {
    await writeFilterFile(state.dirHandle, fileName, bytes);
    state.dirFiles = await listFilterFiles(state.dirHandle);
    state.loadedFileName = fileName;
    state.savedParams = { ...state.params };
    state.hasSaved = true;
    updateConnectionUi();
    alertEject.hidden = false;
    toast({
      variant: 'success',
      title: `${fileName} をカメラへ保存しました`,
      description: '安全に取り外してから撮影してください。',
      duration: 6000,
    });
  } catch (err) {
    toast({
      variant: 'danger',
      title: '書き込みに失敗しました',
      description: err instanceof Error ? err.message : String(err),
    });
  }
}

function downloadCurrentFlt(): void {
  const fileName = getTargetFileName();
  const bytes = getEncodedBytes();
  downloadFilterFile(fileName, bytes);
  toast({
    variant: 'success',
    title: `${fileName} をダウンロードしました`,
    description: 'カメラのSDカードルート等へコピーして使用してください。',
  });
}

// イベント配線
function bindEvents(): void {
  // フローステップバーのジャンプ操作
  for (const stepEl of flowSteps) {
    stepEl.addEventListener('click', () => {
      const step = stepEl.dataset.step;
      const target =
        step === 'connect' || step === 'save'
          ? document.querySelector('.grid-camera')
          : step === 'load'
            ? document.querySelector('.grid-preview')
            : document.querySelector('.grid-controls');
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  // ファイル名変更時にラベル・フロー表示を同期
  inputFileName.addEventListener('tl-input', () => updateWorkflowUi());
  inputFileName.addEventListener('tl-change', () => updateWorkflowUi());
  // モード・音
  btnModeToggle.addEventListener('click', () => {
    const current = letforge.getSnapshot().theme.mode;
    const next = current === 'dark' ? 'light' : 'dark';
    letforge.update({ mode: next });
    btnModeToggle.innerHTML = `<lf-icon name="${next === 'dark' ? 'sun' : 'moon'}"></lf-icon>`;
  });

  btnSoundToggle.addEventListener('click', () => {
    letforge.toggleMute();
    const muted = letforge.getSnapshot().theme.muted;
    btnSoundToggle.textContent = muted ? '音 OFF' : '音 ON';
  });

  // 比較スイッチ
  toggleCompare.addEventListener('tl-change', (ev) => {
    state.compareOriginal = Boolean((ev as CustomEvent<{ checked: boolean }>).detail.checked);
    scheduleRender();
  });

  // 画像アップロード
  btnUploadImage.addEventListener('click', () => inputSampleImage.click());
  inputSampleImage.addEventListener('change', () => {
    const file = inputSampleImage.files?.[0];
    if (file) void setSampleImage(file);
    inputSampleImage.value = '';
  });
  btnResetImage.addEventListener('click', () => {
    void setSampleImage(createSampleImageCanvas(480, 320));
  });

  // パラメータリセット
  btnResetParams.addEventListener('click', () => {
    applyParams({ ...DEFAULT_PARAMS });
    toast({ variant: 'neutral', title: 'パラメータをリセットしました', duration: 2000 });
  });

  // カメラフォルダ接続
  btnConnect.addEventListener('click', async () => {
    if (!isFileSystemAccessSupported()) {
      alertUnsupported.hidden = false;
      toast({
        variant: 'warning',
        title: '直接書き込み非対応ブラウザです',
        description: 'ダウンロード保存ボタンをご利用ください。',
      });
      return;
    }

    try {
      const handle = await pickCameraDirectory();
      state.dirHandle = handle;
      const [fltFiles, photos] = await Promise.all([
        listFilterFiles(handle),
        listCameraPhotos(handle),
      ]);
      state.dirFiles = fltFiles;
      state.dirPhotos = photos;
      updateConnectionUi();

      // 接続直後に最新の .flt とカメラ内写真を自動読込してすぐ調整できる状態にする
      if (fltFiles.length > 0) {
        const firstFlt = fltFiles[0]!;
        const buffer = await readFilterFile(handle, firstFlt);
        await loadBinaryIntoState(buffer, firstFlt);
      }

      if (photos.length > 0) {
        const latestPhoto = photos[0]!;
        selectCameraPhoto.value = latestPhoto.path;
        const photoFile = await latestPhoto.handle.getFile();
        await setSampleImage(photoFile);
      }

      toast({
        variant: 'success',
        title: `「${handle.name}」に接続しました`,
        description:
          fltFiles.length > 0
            ? `${fltFiles[0]} を自動読込しました（写真 ${photos.length} 件検出）。`
            : `既存の .flt はありません（新規保存できます / 写真 ${photos.length} 件検出）。`,
      });
    } catch (err) {
      toast({
        variant: 'warning',
        title: 'フォルダ接続',
        description: err instanceof Error ? err.message : String(err),
      });
    }
  });

  btnDisconnect.addEventListener('click', () => {
    state.dirHandle = null;
    state.dirFiles = [];
    state.dirPhotos = [];
    state.loadedFileName = null;
    state.hasSaved = false;
    updateConnectionUi();
    toast({ variant: 'neutral', title: 'カメラフォルダの接続を解除しました', duration: 2000 });
  });

  selectCameraPhoto.addEventListener('tl-change', async (ev) => {
    const path = (ev as CustomEvent<{ value: string }>).detail.value;
    const entry = state.dirPhotos.find((p) => p.path === path);
    if (!entry) return;
    try {
      const file = await entry.handle.getFile();
      await setSampleImage(file);
      toast({
        variant: 'neutral',
        title: `${entry.path} を表示中`,
        description: 'カメラ内の写真は撮影時のフィルター適用済みです。',
        duration: 3000,
      });
    } catch (err) {
      toast({
        variant: 'danger',
        title: 'カメラ写真の読込に失敗しました',
        description: err instanceof Error ? err.message : String(err),
      });
    }
  });

  selectCameraFile.addEventListener('tl-change', (ev) => {
    const name = (ev as CustomEvent<{ value: string }>).detail.value;
    if (name) inputFileName.value = name;
  });

  // カメラから読み込み
  btnLoadCamera.addEventListener('click', async () => {
    if (!state.dirHandle) return;
    const fileName = getTargetFileName();
    try {
      const buffer = await readFilterFile(state.dirHandle, fileName);
      await loadBinaryIntoState(buffer, fileName);
    } catch (err) {
      toast({
        variant: 'danger',
        title: '読み込み失敗',
        description: `${fileName} を読み込めませんでした: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  });

  // ローカル .flt 読み込み
  btnLoadLocal.addEventListener('click', () => inputLocalFlt.click());
  inputLocalFlt.addEventListener('change', async () => {
    const file = inputLocalFlt.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      await loadBinaryIntoState(buffer, file.name);
    } catch (err) {
      toast({
        variant: 'danger',
        title: 'ファイル読込エラー',
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      inputLocalFlt.value = '';
    }
  });

  // カメラへ直接上書き保存 / 入れ替え
  btnSaveCamera.addEventListener('click', () => void saveToCamera());
  btnQuickSave.addEventListener('click', () => void saveToCamera());

  // フォールバック: ダウンロード保存
  btnDownloadFlt.addEventListener('click', () => downloadCurrentFlt());
  btnQuickDownload.addEventListener('click', () => downloadCurrentFlt());

  // プリセット保存
  btnSavePreset.addEventListener('click', () => {
    try {
      state.userPresets = addUserPreset(inputPresetName.value, state.params);
      inputPresetName.value = '';
      renderPresets();
      toast({ variant: 'success', title: 'プリセットを保存しました', duration: 2200 });
    } catch (err) {
      toast({
        variant: 'warning',
        title: err instanceof Error ? err.message : '保存できませんでした',
      });
    }
  });

  // Hexコピー
  btnCopyHex.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(hexDumpOutput.textContent ?? '');
      toast({ variant: 'success', title: 'Hexダンプをコピーしました', duration: 2000 });
    } catch {
      toast({ variant: 'warning', title: 'クリップボードにコピーできませんでした' });
    }
  });
}

// PWA Service Worker 登録・更新通知・永続ストレージ要求
function registerServiceWorker(): void {
  if (navigator.storage?.persist) {
    void navigator.storage.persist().catch(() => {
      // 非対応または拒否時は無視
    });
  }

  window.addEventListener('offline', () => {
    toast({
      variant: 'neutral',
      title: 'オフラインモードで動作中',
      description: 'キャッシュ済みのため引き続き編集・保存できます。',
      duration: 3500,
    });
  });

  window.addEventListener('online', () => {
    toast({
      variant: 'success',
      title: 'オンラインに復帰しました',
      duration: 2500,
    });
  });

  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { scope: './', updateViaCache: 'none' })
        .then((registration) => {
          registration.addEventListener('updatefound', () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                toast({
                  variant: 'neutral',
                  title: '新しいバージョンがあります',
                  description: '再読み込みして最新の状態に更新できます。',
                  duration: 0,
                  action: {
                    label: '更新する',
                    onClick: () => {
                      installing.postMessage({ type: 'SKIP_WAITING' });
                    },
                  },
                });
              }
            });
          });
        })
        .catch(() => {
          // 非HTTPS環境などでは無視
        });

      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });
    });
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const INSTALL_DISMISS_KEY = 'camp-snap-tuner.install-dismissed-at';
const INSTALL_DISMISS_MS = 7 * 24 * 60 * 60 * 1000;

function isRunningStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
}

function isIosSafari(): boolean {
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIos && isSafari;
}

function isInstallDismissedRecently(): boolean {
  try {
    const raw = localStorage.getItem(INSTALL_DISMISS_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < INSTALL_DISMISS_MS;
  } catch {
    return false;
  }
}

function setupPwaInstallPrompt(): void {
  if (isRunningStandalone() || isInstallDismissedRecently()) return;

  let deferredPrompt: BeforeInstallPromptEvent | null = null;

  alertPwaInstall.addEventListener('tl-close', () => {
    try {
      localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
    alertPwaInstall.hidden = true;
  });

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    pwaInstallText.textContent = 'オフラインでもすぐに起動してフィルターを編集できます。';
    btnPwaInstall.hidden = false;
    alertPwaInstall.hidden = false;
  });

  btnPwaInstall.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    deferredPrompt = null;
    alertPwaInstall.hidden = true;
    if (outcome === 'accepted') {
      toast({ variant: 'success', title: 'アプリをインストールしました', duration: 2500 });
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    alertPwaInstall.hidden = true;
  });

  // iOS Safari 向け（beforeinstallprompt 非対応のため自然な案内を表示）
  if (isIosSafari()) {
    pwaInstallText.textContent = '共有ボタン →「ホーム画面に追加」で、オフラインでも使えるアプリになります。';
    btnPwaInstall.hidden = true;
    alertPwaInstall.hidden = false;
  }
}

// 初期化
function init(): void {
  alertUnsupported.hidden = isFileSystemAccessSupported();
  initSliders();
  renderPresets();
  updateConnectionUi();
  bindEvents();
  void setSampleImage(createSampleImageCanvas(480, 320));
  setupPwaInstallPrompt();
  registerServiceWorker();
}

init();
