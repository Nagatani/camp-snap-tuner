/** `tl-*` 要素が内側で使うアイコン（×、矢印、チェックなど）を、描き方に合わせて差し替える。 */
import { cyberpunkIcons } from '../../web-components/icon-sets/cyberpunk';
import { modernIcons } from '../../web-components/icon-sets/modern';
import { organicIcons } from '../../web-components/icon-sets/organic';
import { retroIcons } from '../../web-components/icon-sets/retro';
import { showaIcons } from '../../web-components/icon-sets/showa';
import { waIcons } from '../../web-components/icon-sets/wa';
import { setIcons, type ElementIconSet } from '../../web-components/tl-base';
import type { IconVariant } from '../core/presets';

const SETS: Partial<Record<IconVariant, ElementIconSet>> = {
  modern: modernIcons,
  organic: organicIcons,
  retro: retroIcons,
  cyberpunk: cyberpunkIcons,
  wa: waIcons,
  showa: showaIcons,
};

export const applyUiIcons = (variant: IconVariant): void => setIcons(SETS[variant] ?? {});
