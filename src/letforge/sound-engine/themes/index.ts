// --single-preset により soft の効果音テーマのみを含めている
import type { SoundId, ThemeName } from '../catalog';
import type { Recipe } from '../types';
import { organic } from './organic';

export const RECIPES: Readonly<Record<ThemeName, Readonly<Record<SoundId, Recipe>>>> = {
  organic,
} as unknown as Readonly<Record<ThemeName, Readonly<Record<SoundId, Recipe>>>>;
