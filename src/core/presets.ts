import { DEFAULT_PARAMS, type FilterParams } from './flt-format';

export interface FilterPreset {
  id: string;
  name: string;
  params: FilterParams;
  builtin?: boolean;
}

const STORAGE_KEY = 'camp-snap-tuner.presets.v2';

/** 公式 Camp Snap V105 配布 `.flt` と完全同一パラメータの内蔵プリセット */
export const BUILTIN_PRESETS: readonly FilterPreset[] = [
  {
    id: 'official-standard',
    name: 'Standard（公式）',
    params: { ...DEFAULT_PARAMS },
    builtin: true,
  },
  {
    id: 'official-mono',
    name: 'Mono（公式）',
    params: {
      brightness: 0,
      contrast: 1,
      saturation: 0,
      hue: 0,
      gammaR: 1,
      gammaG: 1,
      gammaB: 1,
    },
    builtin: true,
  },
  {
    id: 'official-kodak',
    name: 'Kodak（公式）',
    params: {
      brightness: 0,
      contrast: 1.2,
      saturation: 1.3,
      hue: 0,
      gammaR: 1.1,
      gammaG: 1,
      gammaB: 0.9,
    },
    builtin: true,
  },
  {
    id: 'official-retro',
    name: 'Retro（公式）',
    params: {
      brightness: 15,
      contrast: 0.95,
      saturation: 0.85,
      hue: 8,
      gammaR: 1.15,
      gammaG: 1,
      gammaB: 0.85,
    },
    builtin: true,
  },
  {
    id: 'official-101clone',
    name: '101 Clone（公式）',
    params: {
      brightness: 15,
      contrast: 0.95,
      saturation: 0.85,
      hue: 8,
      gammaR: 1.15,
      gammaG: 1,
      gammaB: 0.85,
    },
    builtin: true,
  },
  {
    id: 'custom-vivid',
    name: 'Vivid Summer',
    params: {
      brightness: 6,
      contrast: 1.18,
      saturation: 1.38,
      hue: 0,
      gammaR: 1.05,
      gammaG: 1.02,
      gammaB: 1.08,
    },
    builtin: true,
  },
];

export function loadUserPresets(): FilterPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FilterPreset =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as FilterPreset).id === 'string' &&
        typeof (item as FilterPreset).name === 'string' &&
        typeof (item as FilterPreset).params === 'object',
    );
  } catch {
    return [];
  }
}

export function saveUserPresets(presets: FilterPreset[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
}

export function addUserPreset(name: string, params: FilterParams): FilterPreset[] {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('プリセット名を入力してください。');
  const current = loadUserPresets();
  const next: FilterPreset = {
    id: `user-${Date.now()}`,
    name: trimmed,
    params: { ...params },
  };
  const updated = [next, ...current];
  saveUserPresets(updated);
  return updated;
}

export function deleteUserPreset(id: string): FilterPreset[] {
  const updated = loadUserPresets().filter((p) => p.id !== id);
  saveUserPresets(updated);
  return updated;
}
