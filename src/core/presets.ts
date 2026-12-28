import { DEFAULT_PARAMS, type FilterParams } from './flt-format';

export interface FilterPreset {
  id: string;
  name: string;
  params: FilterParams;
  builtin?: boolean;
}

const STORAGE_KEY = 'camp-snap-tuner.presets.v1';

export const BUILTIN_PRESETS: readonly FilterPreset[] = [
  {
    id: 'builtin-standard',
    name: 'Standard',
    params: { ...DEFAULT_PARAMS },
    builtin: true,
  },
  {
    id: 'builtin-vintage',
    name: 'Vintage Warm',
    params: {
      brightness: 6,
      contrast: 18,
      saturation: -14,
      gamma: 108,
      red: 22,
      green: 6,
      blue: -18,
      sharpness: 10,
    },
    builtin: true,
  },
  {
    id: 'builtin-mono',
    name: 'High-Contrast B&W',
    params: {
      brightness: -4,
      contrast: 36,
      saturation: -100,
      gamma: 95,
      red: 0,
      green: 0,
      blue: 0,
      sharpness: 25,
    },
    builtin: true,
  },
  {
    id: 'builtin-vivid',
    name: 'Vivid Summer',
    params: {
      brightness: 8,
      contrast: 20,
      saturation: 35,
      gamma: 104,
      red: 6,
      green: 4,
      blue: 12,
      sharpness: 18,
    },
    builtin: true,
  },
  {
    id: 'builtin-golden',
    name: 'Golden Hour',
    params: {
      brightness: 10,
      contrast: 10,
      saturation: 12,
      gamma: 112,
      red: 30,
      green: 12,
      blue: -24,
      sharpness: 5,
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
