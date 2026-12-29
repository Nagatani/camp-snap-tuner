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
  PARAM_SPECS,
  computeColorMatrix,
  decodeFlt,
  encodeFlt,
  encodeFltText,
  formatFltSummary,
  type ColorMatrix3x3,
  type FilterParams,
  type RgbLuts,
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
  FILM_PRESETS,
  MANIAC_PRESETS,
  OFFICIAL_PRESETS,
  addUserPreset,
  deleteUserPreset,
  loadUserPresets,
  type FilterPreset,
} from './core/presets';
import { formatHexDump } from './ui/hex-dump';
import { renderQrToCanvas } from './ui/qr-code';

const PREVIEW_MAX_WIDTH = 480;
type WizardView = 'connect' | 'edit' | 'save';

interface AppState {
  view: WizardView;
  params: FilterParams;
  savedParams: FilterParams;
  loadedFileName: string | null;
  hasSaved: boolean;
  overrideMatrix: ColorMatrix3x3 | null;
  overrideLuts: RgbLuts | null;
  dirHandle: FileSystemDirectoryHandle | null;
  dirFiles: string[];
  dirPhotos: CameraPhotoEntry[];
  originalImageData: ImageData | null;
  renderBuffer: ImageData | null;
  compareOriginal: boolean;
  userPresets: FilterPreset[];
}

const state: AppState = {
  view: 'connect',
  params: { ...DEFAULT_PARAMS },
  savedParams: { ...DEFAULT_PARAMS },
  loadedFileName: null,
  hasSaved: false,
  overrideMatrix: null,
  overrideLuts: null,
  dirHandle: null,
  dirFiles: [],
  dirPhotos: [],
  originalImageData: null,
  renderBuffer: null,
  compareOriginal: false,
  userPresets: loadUserPresets(),
};

const el = <T extends HTMLElement>(id: string): T => {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Element #${id} not found`);
  return node as T;
};

// Views & Navigation
const viewSections: Record<WizardView, HTMLElement> = {
  connect: el<HTMLElement>('view-connect'),
  edit: el<HTMLElement>('view-edit'),
  save: el<HTMLElement>('view-save'),
};
const flowSteps = Array.from(document.querySelectorAll<HTMLButtonElement>('.flow-step'));

// Header & Banners
const badgeConnStatus = el<TlBadge>('badge-conn-status');
const badgeSaveConn = el<TlBadge>('badge-save-conn');
const btnModeToggle = el<HTMLElement>('btn-mode-toggle');
const btnSoundToggle = el<HTMLElement>('btn-sound-toggle');

const alertUnsupported = el<TlAlert>('alert-fs-unsupported');
const alertEject = el<TlAlert>('alert-eject');
const alertFormatWarning = el<TlAlert>('alert-format-warning');
const alertPwaInstall = el<TlAlert>('alert-pwa-install');
const pwaInstallText = el<HTMLElement>('pwa-install-text');
const btnPwaInstall = el<HTMLElement>('btn-pwa-install');

// Step 1: Connect
const btnConnect = el<HTMLElement>('btn-connect-camera');
const btnSkipConnect = el<HTMLElement>('btn-skip-connect');
const btnLoadLocal = el<HTMLElement>('btn-load-local');
const inputLocalFlt = el<HTMLInputElement>('input-local-flt');
const textDirName = el<HTMLElement>('text-dir-name');

// Step 2: Edit
const canvas = el<HTMLCanvasElement>('preview-canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
const btnExpandPreview = el<HTMLButtonElement>('btn-expand-preview');
const previewLightbox = el<HTMLDialogElement>('preview-lightbox');
const previewCanvasLarge = el<HTMLCanvasElement>('preview-canvas-large');
const ctxLarge = previewCanvasLarge.getContext('2d', { willReadFrequently: true })!;
const toggleCompareModal = el<TlSwitch>('toggle-compare-modal');
const btnCloseLightbox = el<HTMLElement>('btn-close-lightbox');
const compareBadge = el<HTMLElement>('compare-badge');
const previewSizeInfo = el<HTMLElement>('preview-size-info');
const previewTimeInfo = el<HTMLElement>('preview-time-info');
const toggleCompare = el<TlSwitch>('toggle-compare');
const inputSampleImage = el<HTMLInputElement>('input-sample-image');
const btnUploadImage = el<HTMLElement>('btn-upload-image');
const btnResetImage = el<HTMLElement>('btn-reset-image');
const cameraPhotoPicker = el<HTMLElement>('camera-photo-picker');
const selectCameraPhoto = el<TlSelect>('select-camera-photo');

const activeFilterName = el<HTMLElement>('active-filter-name');
const badgeDirty = el<TlBadge>('badge-dirty');
const btnResetParams = el<HTMLElement>('btn-reset-params');
const editCameraFileWrap = el<HTMLElement>('edit-camera-file-wrap');
const selectEditFlt = el<TlSelect>('select-edit-flt');
const slidersContainer = el<HTMLElement>('sliders-container');
const builtinPresetsEl = el<HTMLElement>('builtin-presets');
const filmPresetsEl = el<HTMLElement>('film-presets');
const maniacPresetsEl = el<HTMLElement>('maniac-presets');
const userPresetsEl = el<HTMLElement>('user-presets');

const badgeFileSize = el<TlBadge>('badge-file-size');
const badgeFormat = el<TlBadge>('badge-format');
const badgeMatrixSum = el<TlBadge>('badge-matrix-sum');
const hexDumpOutput = el<HTMLElement>('hex-dump-output');
const textPreviewOutput = el<HTMLElement>('text-preview-output');
const btnCopyHex = el<HTMLElement>('btn-copy-hex');

const btnBackToConnect = el<HTMLElement>('btn-back-to-connect');
const btnGoSave = el<HTMLElement>('btn-go-save');

// Step 3: Save
const inputFileName = el<TlInput>('input-file-name');
const cameraFileListWrap = el<HTMLElement>('camera-file-list-wrap');
const selectCameraFile = el<TlSelect>('select-camera-file');
const btnSaveCamera = el<HTMLElement>('btn-save-camera');
const btnReconnectInSave = el<HTMLElement>('btn-reconnect-in-save');
const btnDisconnect = el<HTMLElement>('btn-disconnect-camera');
const btnDownloadFlt = el<HTMLElement>('btn-download-flt');
const inputPresetName = el<TlInput>('input-preset-name');
const btnSavePreset = el<HTMLElement>('btn-save-preset');
const btnBackupJson = el<HTMLElement>('btn-backup-json');
const btnBackToEdit = el<HTMLElement>('btn-back-to-edit');
const btnStartOver = el<HTMLElement>('btn-start-over');

const sliderElements = new Map<keyof FilterParams, TlSlider>();
let renderRafId = 0;

function getTargetFileName(): string {
  const raw = (inputFileName.value || '').trim();
  if (!raw) return 'FILTER.FLT';
  return raw.includes('.') ? raw : `${raw}.FLT`;
}

function getEncodedBytes(): Uint8Array {
  return encodeFlt(state.params);
}

function isParamsDirty(): boolean {
  return PARAM_SPECS.some((spec) => state.params[spec.key] !== state.savedParams[spec.key]);
}

// ウィザード画面遷移
function navigateTo(view: WizardView): void {
  state.view = view;
  (Object.keys(viewSections) as WizardView[]).forEach((key) => {
    viewSections[key].hidden = key !== view;
  });
  document.querySelector('.app-header')?.classList.remove('is-scroll-hidden');
  document.querySelectorAll('.wizard-footer').forEach((el) => el.classList.remove('is-scroll-hidden'));
  updateWorkflowUi();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateWorkflowUi(): void {
  const connected = Boolean(state.dirHandle);
  const dirty = isParamsDirty();

  activeFilterName.textContent = state.loadedFileName
    ? state.loadedFileName
    : `新規 (${getTargetFileName()})`;
  badgeDirty.hidden = !dirty;

  const order: WizardView[] = ['connect', 'edit', 'save'];
  const currentIdx = order.indexOf(state.view);

  for (const stepEl of flowSteps) {
    const target = stepEl.dataset.viewTarget as WizardView;
    const idx = order.indexOf(target);
    if (target === state.view) {
      stepEl.dataset.state = 'active';
    } else if (
      idx < currentIdx ||
      (target === 'connect' && connected) ||
      (target === 'save' && state.hasSaved && !dirty)
    ) {
      stepEl.dataset.state = 'done';
    } else {
      stepEl.dataset.state = 'idle';
    }
  }
}

// プレビュー描画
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
    if (previewLightbox.open) {
      previewCanvasLarge.width = state.originalImageData.width;
      previewCanvasLarge.height = state.originalImageData.height;
      ctxLarge.putImageData(state.originalImageData, 0, 0);
    }
    return;
  }

  compareBadge.hidden = true;
  const start = performance.now();
  state.renderBuffer = applyFilterToImageData(
    state.originalImageData,
    state.params,
    state.renderBuffer ?? undefined,
    state.overrideMatrix ?? undefined,
    state.overrideLuts ?? undefined,
  );
  ctx.putImageData(state.renderBuffer, 0, 0);
  if (previewLightbox.open) {
    previewCanvasLarge.width = state.renderBuffer.width;
    previewCanvasLarge.height = state.renderBuffer.height;
    ctxLarge.putImageData(state.renderBuffer, 0, 0);
  }
  const elapsed = performance.now() - start;
  previewTimeInfo.textContent = `${elapsed.toFixed(1)} ms`;
}

function renderBinaryDebug(): void {
  const bytes = getEncodedBytes();
  const matrix = state.overrideMatrix ?? computeColorMatrix(state.params.saturation, state.params.hue);
  const row0Sum = matrix[0]![0]! + matrix[0]![1]! + matrix[0]![2]!;

  badgeFileSize.textContent = `${bytes.length} bytes`;
  badgeFormat.textContent = '公式7行CSV';
  badgeFormat.setAttribute('variant', 'success');
  badgeMatrixSum.textContent = `Row Sum: ${row0Sum}`;
  badgeMatrixSum.setAttribute('variant', Math.abs(row0Sum - 1024) <= 4 ? 'neutral' : 'warning');

  textPreviewOutput.textContent = formatFltSummary(state.params);
  hexDumpOutput.textContent = formatHexDump(bytes, 192);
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
    slider.setAttribute('thumb-only-touch', '');

    slider.addEventListener('tl-input', (ev) => {
      const value = (ev as CustomEvent<{ value: number }>).detail.value;
      state.params[spec.key] = value;
      // スライダー編集後は最新パラメータから行列・LUTを再計算する
      state.overrideMatrix = null;
      state.overrideLuts = null;
      scheduleRender();
    });

    row.append(slider);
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
  return `B:${p.brightness} C:${p.contrast} S:${p.saturation} H:${p.hue}° γ:${p.gammaR}/${p.gammaG}/${p.gammaB}`;
}

function createPresetRow(preset: FilterPreset): HTMLElement {
  const item = document.createElement('div');
  item.className = 'preset-item';

  const info = document.createElement('div');
  info.className = 'preset-item__info';
  const name = document.createElement('div');
  name.className = 'preset-item__name';
  name.textContent = preset.name;
  info.append(name);
  if (preset.description) {
    const desc = document.createElement('div');
    desc.className = 'preset-item__desc';
    desc.textContent = preset.description;
    info.append(desc);
  }
  const summary = document.createElement('div');
  summary.className = 'preset-item__summary';
  summary.textContent = summarizeParams(preset.params);
  info.append(summary);

  const actions = document.createElement('div');
  actions.className = 'preset-item__actions';

  const applyBtn = document.createElement('tl-button');
  applyBtn.setAttribute('variant', 'outline');
  applyBtn.setAttribute('size', 'sm');
  applyBtn.textContent = '適用';
  applyBtn.addEventListener('click', () => {
    state.overrideMatrix = null;
    state.overrideLuts = null;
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
  for (const preset of OFFICIAL_PRESETS) {
    builtinPresetsEl.append(createPresetRow(preset));
  }

  filmPresetsEl.innerHTML = '';
  for (const preset of FILM_PRESETS) {
    filmPresetsEl.append(createPresetRow(preset));
  }

  maniacPresetsEl.innerHTML = '';
  for (const preset of MANIAC_PRESETS) {
    maniacPresetsEl.append(createPresetRow(preset));
  }

  userPresetsEl.innerHTML = '';
  if (state.userPresets.length === 0) {
    const empty = document.createElement('tl-empty-state');
    empty.setAttribute('heading', 'マイプリセットはまだありません');
    empty.setAttribute('description', '「保存」画面から現在の調整をプリセットとして保存できます。');
    userPresetsEl.append(empty);
  } else {
    for (const preset of state.userPresets) {
      userPresetsEl.append(createPresetRow(preset));
    }
  }
}

// 接続状態のUI更新
function updateConnectionUi(): void {
  const connected = Boolean(state.dirHandle);
  const label = connected ? '接続中' : '未接続';
  const variant = connected ? 'success' : 'neutral';

  badgeConnStatus.textContent = label;
  badgeConnStatus.setAttribute('variant', variant);
  badgeSaveConn.textContent = label;
  badgeSaveConn.setAttribute('variant', variant);
  textDirName.textContent = state.dirHandle ? state.dirHandle.name : '（未選択）';
  btnDisconnect.hidden = !connected;

  if (connected) {
    btnSaveCamera.removeAttribute('disabled');
  } else {
    btnSaveCamera.setAttribute('disabled', '');
  }

  const fileOptionsHtml = state.dirFiles.map((name) => `<option value="${name}">${name}</option>`).join('');
  if (connected && state.dirFiles.length > 0) {
    cameraFileListWrap.hidden = false;
    selectCameraFile.innerHTML = fileOptionsHtml;
    selectCameraFile.value = state.loadedFileName && state.dirFiles.includes(state.loadedFileName)
      ? state.loadedFileName
      : state.dirFiles[0]!;

    editCameraFileWrap.hidden = state.dirFiles.length <= 1;
    selectEditFlt.innerHTML = fileOptionsHtml;
    selectEditFlt.value = selectCameraFile.value;
  } else {
    cameraFileListWrap.hidden = true;
    selectCameraFile.innerHTML = '';
    editCameraFileWrap.hidden = true;
    selectEditFlt.innerHTML = '';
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

  updateWorkflowUi();
}

async function loadBinaryIntoState(buffer: ArrayBuffer, fileName: string): Promise<void> {
  const decoded = decodeFlt(buffer);
  state.overrideMatrix = decoded.valid ? decoded.matrix : null;
  state.overrideLuts = decoded.valid ? decoded.luts : null;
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
}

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

async function connectAndLoadCamera(autoAdvanceToEdit: boolean): Promise<void> {
  if (!isFileSystemAccessSupported()) {
    alertUnsupported.hidden = false;
    toast({
      variant: 'warning',
      title: '直接書き込み非対応ブラウザです',
      description: '「接続せずにフィルターを編集」またはローカル読込をご利用ください。',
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

    // 接続時に自動読込（読込ステップの操作を不要にする）
    if (fltFiles.length > 0) {
      const firstFlt = fltFiles[0]!;
      const buffer = await readFilterFile(handle, firstFlt);
      await loadBinaryIntoState(buffer, firstFlt);
    }

    if (photos.length > 0) {
      const latestPhoto = photos[0]!;
      const photoFile = await latestPhoto.handle.getFile();
      await setSampleImage(photoFile);
    }

    updateConnectionUi();
    if (photos.length > 0) {
      selectCameraPhoto.value = photos[0]!.path;
    }

    toast({
      variant: 'success',
      title: `「${handle.name}」から読み込みました`,
      description:
        fltFiles.length > 0
          ? `${fltFiles[0]} をスライダーへ反映しました（写真 ${photos.length} 件検出）。`
          : `既存の .flt はありません（新規作成できます / 写真 ${photos.length} 件検出）。`,
    });

    if (autoAdvanceToEdit) {
      navigateTo('edit');
    }
  } catch (err) {
    toast({
      variant: 'warning',
      title: 'フォルダ接続',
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
    description: 'カメラの SD カード等へコピーして使用してください。',
  });
}

function downloadJsonBackup(): void {
  const payload = {
    app: 'camp-snap-tuner',
    exportedAt: new Date().toISOString(),
    fileName: getTargetFileName(),
    currentParams: state.params,
    userPresets: state.userPresets,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `camp-snap-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast({ variant: 'success', title: 'JSON バックアップを書き出しました', duration: 2500 });
}

// イベント配線
function bindEvents(): void {
  // 進捗バーで画面切り替え
  for (const stepEl of flowSteps) {
    stepEl.addEventListener('click', () => {
      const target = stepEl.dataset.viewTarget as WizardView;
      if (target) navigateTo(target);
    });
  }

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
    btnSoundToggle.innerHTML = `<lf-icon name="${muted ? 'volume-x' : 'volume-2'}"></lf-icon>`;
    btnSoundToggle.setAttribute('aria-label', muted ? '効果音オンにする' : '効果音オフにする');
  });

  // Step 1: 接続 / スキップ / ローカル読込
  btnConnect.addEventListener('click', () => void connectAndLoadCamera(true));
  btnSkipConnect.addEventListener('click', () => navigateTo('edit'));

  btnLoadLocal.addEventListener('click', () => inputLocalFlt.click());
  inputLocalFlt.addEventListener('change', async () => {
    const file = inputLocalFlt.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      await loadBinaryIntoState(buffer, file.name);
      toast({ variant: 'success', title: `${file.name} を読み込みました`, duration: 2500 });
      navigateTo('edit');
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

  // Step 2: 編集
  const syncCompare = (checked: boolean) => {
    state.compareOriginal = checked;
    toggleCompare.checked = checked;
    toggleCompareModal.checked = checked;
    scheduleRender();
  };

  toggleCompare.addEventListener('tl-change', (ev) => {
    syncCompare(Boolean((ev as CustomEvent<{ checked: boolean }>).detail.checked));
  });

  toggleCompareModal.addEventListener('tl-change', (ev) => {
    syncCompare(Boolean((ev as CustomEvent<{ checked: boolean }>).detail.checked));
  });

  btnExpandPreview.addEventListener('click', () => {
    if (!state.originalImageData) return;
    toggleCompareModal.checked = state.compareOriginal;
    previewLightbox.showModal();
    renderPreview();
  });

  btnCloseLightbox.addEventListener('click', () => previewLightbox.close());
  previewLightbox.addEventListener('click', (event) => {
    if (event.target === previewLightbox) previewLightbox.close();
  });

  btnUploadImage.addEventListener('click', () => inputSampleImage.click());
  inputSampleImage.addEventListener('change', () => {
    const file = inputSampleImage.files?.[0];
    if (file) void setSampleImage(file);
    inputSampleImage.value = '';
  });
  btnResetImage.addEventListener('click', () => {
    void setSampleImage(createSampleImageCanvas(480, 320));
  });

  selectCameraPhoto.addEventListener('tl-change', async (ev) => {
    const path = (ev as CustomEvent<{ value: string }>).detail.value;
    const entry = state.dirPhotos.find((p) => p.path === path);
    if (!entry) return;
    try {
      const file = await entry.handle.getFile();
      await setSampleImage(file);
    } catch (err) {
      toast({
        variant: 'danger',
        title: 'カメラ写真の読込に失敗しました',
        description: err instanceof Error ? err.message : String(err),
      });
    }
  });

  const btnCameraPhotoInfo = document.getElementById('btn-camera-photo-info');
  const cameraPhotoNote = document.getElementById('camera-photo-note');
  btnCameraPhotoInfo?.addEventListener('click', () => {
    if (!cameraPhotoNote) return;
    const nextOpen = cameraPhotoNote.hidden;
    cameraPhotoNote.hidden = !nextOpen;
    btnCameraPhotoInfo.setAttribute('aria-expanded', String(nextOpen));
  });

  selectEditFlt.addEventListener('tl-change', async (ev) => {
    if (!state.dirHandle) return;
    const name = (ev as CustomEvent<{ value: string }>).detail.value;
    if (!name || name === state.loadedFileName) return;
    try {
      const buffer = await readFilterFile(state.dirHandle, name);
      await loadBinaryIntoState(buffer, name);
      toast({ variant: 'success', title: `${name} を読み込みました`, duration: 2200 });
    } catch (err) {
      toast({
        variant: 'danger',
        title: '読み込み失敗',
        description: err instanceof Error ? err.message : String(err),
      });
    }
  });

  btnResetParams.addEventListener('click', () => {
    applyParams({ ...state.savedParams });
    toast({ variant: 'neutral', title: '読込時の状態にリセットしました', duration: 2000 });
  });

  btnCopyHex.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(encodeFltText(state.params));
      toast({ variant: 'success', title: '.flt テキスト全文をコピーしました', duration: 2000 });
    } catch {
      toast({ variant: 'warning', title: 'クリップボードにコピーできませんでした' });
    }
  });

  btnBackToConnect.addEventListener('click', () => navigateTo('connect'));
  btnGoSave.addEventListener('click', () => navigateTo('save'));

  // Step 3: 保存
  inputFileName.addEventListener('tl-input', () => updateWorkflowUi());
  inputFileName.addEventListener('tl-change', () => updateWorkflowUi());

  selectCameraFile.addEventListener('tl-change', (ev) => {
    const name = (ev as CustomEvent<{ value: string }>).detail.value;
    if (name) inputFileName.value = name;
  });

  btnSaveCamera.addEventListener('click', () => void saveToCamera());
  btnReconnectInSave.addEventListener('click', () => void connectAndLoadCamera(false));
  btnDisconnect.addEventListener('click', () => {
    state.dirHandle = null;
    state.dirFiles = [];
    state.dirPhotos = [];
    state.loadedFileName = null;
    state.hasSaved = false;
    updateConnectionUi();
    toast({ variant: 'neutral', title: 'カメラフォルダの接続を解除しました', duration: 2000 });
  });

  btnDownloadFlt.addEventListener('click', () => downloadCurrentFlt());

  btnSavePreset.addEventListener('click', () => {
    try {
      state.userPresets = addUserPreset(inputPresetName.value, state.params);
      inputPresetName.value = '';
      renderPresets();
      toast({ variant: 'success', title: 'マイプリセットを保存しました', duration: 2200 });
    } catch (err) {
      toast({
        variant: 'warning',
        title: err instanceof Error ? err.message : '保存できませんでした',
      });
    }
  });

  btnBackupJson.addEventListener('click', () => downloadJsonBackup());
  btnBackToEdit.addEventListener('click', () => navigateTo('edit'));
  btnStartOver.addEventListener('click', () => navigateTo('connect'));
}

// PWA インストール案内（自然な控えめバナー）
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

  if (isIosSafari()) {
    pwaInstallText.textContent = '共有ボタン →「ホーム画面に追加」で、オフラインでも使えるアプリになります。';
    btnPwaInstall.hidden = true;
    alertPwaInstall.hidden = false;
  }
}

// PWA Service Worker 登録・永続ストレージ要求・メンテナンス操作
let swRegistration: ServiceWorkerRegistration | null = null;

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
          swRegistration = registration;
        })
        .catch(() => {
          // 非HTTPS環境などでは無視
        });
    });
  }
}

function setupMaintenanceControls(): void {
  const btnCheckUpdate = document.getElementById('btn-check-update');
  const btnClearCache = document.getElementById('btn-clear-cache');
  const btnClearData = document.getElementById('btn-clear-data');

  btnCheckUpdate?.addEventListener('click', async () => {
    if (!('serviceWorker' in navigator)) {
      toast({ variant: 'neutral', title: 'このブラウザは更新確認に非対応です', duration: 2500 });
      return;
    }
    try {
      const reg = swRegistration ?? (await navigator.serviceWorker.getRegistration('./'));
      if (!reg) {
        toast({ variant: 'neutral', title: '現在最新の内容で動作しています', duration: 2500 });
        return;
      }
      await reg.update();
      if (reg.installing || reg.waiting) {
        toast({
          variant: 'success',
          title: '最新版を取得しました',
          description: '次回の再読み込み時に反映されます。',
          duration: 3500,
        });
      } else {
        toast({ variant: 'success', title: '最新版を利用中です', duration: 2500 });
      }
    } catch {
      toast({ variant: 'warning', title: '更新を確認できませんでした（オフラインの可能性があります）' });
    }
  });

  btnClearCache?.addEventListener('click', async () => {
    if (!('caches' in window)) {
      toast({ variant: 'neutral', title: 'キャッシュ機能に非対応です', duration: 2500 });
      return;
    }
    try {
      const keys = await caches.keys();
      const targetKeys = keys.filter((k) => k.startsWith('camp-snap-tuner-'));
      await Promise.all(targetKeys.map((k) => caches.delete(k)));
      const reg = swRegistration ?? (await navigator.serviceWorker?.getRegistration('./'));
      if (reg) await reg.unregister();
      swRegistration = null;
      toast({
        variant: 'success',
        title: `キャッシュを削除しました（${targetKeys.length} 件）`,
        description: 'オンライン状態で再読み込みすると再構築されます。',
        duration: 3500,
      });
    } catch {
      toast({ variant: 'danger', title: 'キャッシュの削除に失敗しました' });
    }
  });

  btnClearData?.addEventListener('click', () => {
    if (!window.confirm('ブラウザに保存したマイプリセットとアプリ設定をすべて削除しますか？')) {
      return;
    }
    try {
      localStorage.removeItem('camp-snap-tuner.presets.v2');
      localStorage.removeItem('camp-snap-tuner.presets.v1');
      localStorage.removeItem(INSTALL_DISMISS_KEY);
      state.userPresets = [];
      renderPresets();
      toast({ variant: 'success', title: '保存データをすべて削除しました', duration: 3000 });
    } catch {
      toast({ variant: 'danger', title: '保存データの削除に失敗しました' });
    }
  });
}

// スクロール連動でヘッダー・フッターを隠す / 再表示する
function setupAutoHideBars(): void {
  const header = document.querySelector<HTMLElement>('.app-header');
  const footers = Array.from(document.querySelectorAll<HTMLElement>('.wizard-footer'));
  if (!header) return;

  let lastY = window.scrollY;
  let ticking = false;

  const setHidden = (hidden: boolean) => {
    header.classList.toggle('is-scroll-hidden', hidden);
    for (const footer of footers) {
      footer.classList.toggle('is-scroll-hidden', hidden);
    }
  };

  window.addEventListener(
    'scroll',
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const currentY = window.scrollY;
        const delta = currentY - lastY;
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        const nearTop = currentY <= 24;
        const nearBottom = maxScroll > 0 && currentY >= maxScroll - 24;

        if (nearTop || nearBottom) {
          setHidden(false);
        } else if (delta > 8 && currentY > 64) {
          setHidden(true);
        } else if (delta < -8) {
          setHidden(false);
        }

        lastY = currentY;
      });
    },
    { passive: true },
  );
}

// PC向け QR コード案内
function setupDesktopQr(): void {
  const url = window.location.href.split('#')[0]!;
  const qrInline = document.getElementById('qr-canvas-inline') as HTMLCanvasElement | null;
  const qrModal = document.getElementById('qr-canvas-modal') as HTMLCanvasElement | null;
  const qrUrlText = document.getElementById('qr-url-text');
  const qrModalUrl = document.getElementById('qr-modal-url');
  const qrDialog = document.getElementById('qr-dialog') as HTMLDialogElement | null;
  const btnOpenQr = document.getElementById('btn-open-qr');
  const btnCloseQr = document.getElementById('btn-close-qr');
  const btnCopyUrl = document.getElementById('btn-copy-url');
  const btnCopyUrlModal = document.getElementById('btn-copy-url-modal');

  if (qrUrlText) qrUrlText.textContent = url;
  if (qrModalUrl) qrModalUrl.textContent = url;

  const drawSafe = (canvasEl: HTMLCanvasElement | null, size: number) => {
    if (!canvasEl) return;
    try {
      renderQrToCanvas(canvasEl, url, size);
    } catch {
      // URL が長すぎる場合はキャンバス描画をスキップ
    }
  };

  drawSafe(qrInline, 140);
  drawSafe(qrModal, 220);

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast({ variant: 'success', title: 'URL をコピーしました', duration: 2000 });
    } catch {
      toast({ variant: 'warning', title: 'URL をコピーできませんでした' });
    }
  };

  btnCopyUrl?.addEventListener('click', () => void copyUrl());
  btnCopyUrlModal?.addEventListener('click', () => void copyUrl());
  btnOpenQr?.addEventListener('click', () => qrDialog?.showModal());
  btnCloseQr?.addEventListener('click', () => qrDialog?.close());
  qrDialog?.addEventListener('click', (event) => {
    if (event.target === qrDialog) qrDialog.close();
  });
}

// 初期化
function init(): void {
  alertUnsupported.hidden = isFileSystemAccessSupported();
  initSliders();
  renderPresets();
  updateConnectionUi();
  bindEvents();
  navigateTo('connect');
  void setSampleImage(createSampleImageCanvas(480, 320));
  setupDesktopQr();
  setupAutoHideBars();
  setupMaintenanceControls();
  setupPwaInstallPrompt();
  registerServiceWorker();
}

init();
