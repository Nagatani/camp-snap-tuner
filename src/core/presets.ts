import { DEFAULT_PARAMS, type FilterParams } from './flt-format';

export type PresetCategory = 'official' | 'film' | 'maniac' | 'user';

export interface FilterPreset {
  id: string;
  name: string;
  description?: string;
  category?: PresetCategory;
  params: FilterParams;
  builtin?: boolean;
}

const STORAGE_KEY = 'camp-snap-tuner.presets.v2';

/** 公式 Camp Snap V105 配布 `.flt` と完全同一パラメータの内蔵プリセット */
export const OFFICIAL_PRESETS: readonly FilterPreset[] = [
  {
    id: 'official-standard',
    name: 'Standard（公式）',
    description: '補正なしの標準トーン',
    category: 'official',
    params: { ...DEFAULT_PARAMS },
    builtin: true,
  },
  {
    id: 'official-mono',
    name: 'Mono（公式）',
    description: '標準モノクローム',
    category: 'official',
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
    description: '暖かみとメリハリのある定番色',
    category: 'official',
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
    description: '明るく淡いレトロトーン',
    category: 'official',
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
    description: '初代 Camp Snap 101 再現',
    category: 'official',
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
];

/** クラシックフィルム・トイカメラの傾向に寄せたプリセット（.flt の 7 パラメータ範囲内で再現） */
export const FILM_PRESETS: readonly FilterPreset[] = [
  {
    id: 'film-portra400',
    name: 'Portra 400 風',
    description: '温かく柔らかな肌色・控えめなコントラスト',
    category: 'film',
    params: {
      brightness: 8,
      contrast: 0.92,
      saturation: 0.94,
      hue: -2,
      gammaR: 1.08,
      gammaG: 1.03,
      gammaB: 0.94,
    },
    builtin: true,
  },
  {
    id: 'film-superia',
    name: 'Superia 風',
    description: '爽やかな緑と青・軽やかな日常スナップ調',
    category: 'film',
    params: {
      brightness: 4,
      contrast: 1.08,
      saturation: 1.12,
      hue: 4,
      gammaR: 0.98,
      gammaG: 1.06,
      gammaB: 1.04,
    },
    builtin: true,
  },
  {
    id: 'film-velvia50',
    name: 'Velvia 50 風',
    description: 'リバーサル調・高コントラスト＆鮮やか',
    category: 'film',
    params: {
      brightness: -4,
      contrast: 1.28,
      saturation: 1.48,
      hue: 0,
      gammaR: 1.05,
      gammaG: 1.02,
      gammaB: 1.06,
    },
    builtin: true,
  },
  {
    id: 'film-cinestill800t',
    name: 'CineStill 800T 風',
    description: 'タングステン映画フィルム調・クールな青寄り',
    category: 'film',
    params: {
      brightness: -2,
      contrast: 1.16,
      saturation: 1.08,
      hue: 6,
      gammaR: 0.92,
      gammaG: 1.02,
      gammaB: 1.18,
    },
    builtin: true,
  },
  {
    id: 'film-ektachrome',
    name: 'Ektachrome 風',
    description: '澄んだ青空と引き締まった黒',
    category: 'film',
    params: {
      brightness: 0,
      contrast: 1.2,
      saturation: 1.22,
      hue: 2,
      gammaR: 0.97,
      gammaG: 1.0,
      gammaB: 1.12,
    },
    builtin: true,
  },
  {
    id: 'film-polaroid',
    name: 'Polaroid 600 風',
    description: '淡いコントラストと少し黄みがかった懐かしさ',
    category: 'film',
    params: {
      brightness: 14,
      contrast: 0.86,
      saturation: 0.88,
      hue: 5,
      gammaR: 1.1,
      gammaG: 1.07,
      gammaB: 0.9,
    },
    builtin: true,
  },
  {
    id: 'film-lomo',
    name: 'Lomo LC-A 風',
    description: '濃厚コントラスト＆こってりビビッド',
    category: 'film',
    params: {
      brightness: -6,
      contrast: 1.32,
      saturation: 1.4,
      hue: -4,
      gammaR: 1.12,
      gammaG: 0.96,
      gammaB: 0.88,
    },
    builtin: true,
  },
  {
    id: 'film-hp5',
    name: 'HP5 風（柔らかB&W）',
    description: '階調が豊かなスナップ向けモノクロ',
    category: 'film',
    params: {
      brightness: 6,
      contrast: 1.14,
      saturation: 0,
      hue: 0,
      gammaR: 1,
      gammaG: 1,
      gammaB: 1,
    },
    builtin: true,
  },
  {
    id: 'film-trix',
    name: 'Tri-X 風（硬調B&W）',
    description: '引き締まった高コントラスト白黒',
    category: 'film',
    params: {
      brightness: -4,
      contrast: 1.42,
      saturation: 0,
      hue: 0,
      gammaR: 1,
      gammaG: 1,
      gammaB: 1,
    },
    builtin: true,
  },
  {
    id: 'film-sepia',
    name: 'Sepia（セピア）',
    description: 'クラシックな古写真調',
    category: 'film',
    params: {
      brightness: 8,
      contrast: 0.96,
      saturation: 0.28,
      hue: 12,
      gammaR: 1.24,
      gammaG: 1.04,
      gammaB: 0.72,
    },
    builtin: true,
  },
];

/** カルト・マニアックなフィルムや特殊現像に寄せて攻めたプリセット */
export const MANIAC_PRESETS: readonly FilterPreset[] = [
  {
    id: 'maniac-agfa-vista',
    name: 'Agfa Vista 200 風',
    description: '赤とマゼンタが映えるクラシックな街撮り色',
    category: 'maniac',
    params: {
      brightness: 2,
      contrast: 1.18,
      saturation: 1.24,
      hue: -6,
      gammaR: 1.14,
      gammaG: 0.96,
      gammaB: 1.02,
    },
    builtin: true,
  },
  {
    id: 'maniac-natura1600',
    name: 'Natura 1600 風',
    description: '高感度ネガらしい持ち上がったシャドウと優しさ',
    category: 'maniac',
    params: {
      brightness: 16,
      contrast: 0.88,
      saturation: 0.92,
      hue: -2,
      gammaR: 1.06,
      gammaG: 1.04,
      gammaB: 0.96,
    },
    builtin: true,
  },
  {
    id: 'maniac-pro400h',
    name: 'Pro 400H 風',
    description: 'シアン寄りの透明感・パステルな空気感',
    category: 'maniac',
    params: {
      brightness: 12,
      contrast: 0.9,
      saturation: 0.9,
      hue: 4,
      gammaR: 0.96,
      gammaG: 1.08,
      gammaB: 1.08,
    },
    builtin: true,
  },
  {
    id: 'maniac-kodachrome64',
    name: 'Kodachrome 64 風',
    description: '重厚な黒と深紅・伝説的リバーサルの佇まい',
    category: 'maniac',
    params: {
      brightness: -6,
      contrast: 1.26,
      saturation: 1.16,
      hue: -5,
      gammaR: 1.14,
      gammaG: 1.02,
      gammaB: 0.88,
    },
    builtin: true,
  },
  {
    id: 'maniac-cross-process',
    name: 'Cross Process 風',
    description: 'ポジをネガ現像したクセ強グリーン＆イエロー',
    category: 'maniac',
    params: {
      brightness: -2,
      contrast: 1.38,
      saturation: 1.32,
      hue: 14,
      gammaR: 1.08,
      gammaG: 1.16,
      gammaB: 0.84,
    },
    builtin: true,
  },
  {
    id: 'maniac-bleach-bypass',
    name: 'Bleach Bypass（銀残し）',
    description: '低彩度・超硬調・シネマティックな金属感',
    category: 'maniac',
    params: {
      brightness: -4,
      contrast: 1.44,
      saturation: 0.36,
      hue: 4,
      gammaR: 0.98,
      gammaG: 1,
      gammaB: 1.04,
    },
    builtin: true,
  },
  {
    id: 'maniac-lomochrome-purple',
    name: 'LomoChrome Purple 風',
    description: '色相を大きく回した異世界の紫トーン',
    category: 'maniac',
    params: {
      brightness: 2,
      contrast: 1.18,
      saturation: 1.26,
      hue: -48,
      gammaR: 1.18,
      gammaG: 0.84,
      gammaB: 1.18,
    },
    builtin: true,
  },
  {
    id: 'maniac-redscale',
    name: 'Redscale 風',
    description: '裏露光フィルムのような強烈な琥珀・赤橙世界',
    category: 'maniac',
    params: {
      brightness: -6,
      contrast: 1.24,
      saturation: 1.28,
      hue: -18,
      gammaR: 1.45,
      gammaG: 0.86,
      gammaB: 0.56,
    },
    builtin: true,
  },
  {
    id: 'maniac-holga',
    name: 'Holga 120 風',
    description: 'ローコントラストで退色した黄緑寄りトイ写真',
    category: 'maniac',
    params: {
      brightness: 10,
      contrast: 0.82,
      saturation: 0.78,
      hue: 8,
      gammaR: 1.04,
      gammaG: 1.08,
      gammaB: 0.86,
    },
    builtin: true,
  },
  {
    id: 'maniac-ortho',
    name: 'Ortho（オルソB&W）',
    description: '赤を締めたクラシックな青感応モノクロ調',
    category: 'maniac',
    params: {
      brightness: -2,
      contrast: 1.32,
      saturation: 0,
      hue: 0,
      gammaR: 0.78,
      gammaG: 1.04,
      gammaB: 1.22,
    },
    builtin: true,
  },
];

export const BUILTIN_PRESETS: readonly FilterPreset[] = [
  ...OFFICIAL_PRESETS,
  ...FILM_PRESETS,
  ...MANIAC_PRESETS,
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
    category: 'user',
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
