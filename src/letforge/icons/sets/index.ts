import type { IconName } from '../icons';
import { renderIcon, type IconOptions, type IconVariant } from '../render';

export const iconSets = {} as const;
export type SetName = never;
export const SET_STROKE: Readonly<Record<string, number>> = {};
export const SET_SIZE: Readonly<Record<string, number>> = {};

export interface StyledIconOptions extends Omit<IconOptions, 'variant'> {
  /** 既定値 `outline` */
  variant?: IconVariant | string;
}

export function renderStyledIcon(name: IconName, options: StyledIconOptions = {}): string {
  const { variant = 'outline', ...rest } = options;
  return renderIcon(name, { ...rest, variant: variant === 'duotone' ? 'duotone' : 'outline' });
}
