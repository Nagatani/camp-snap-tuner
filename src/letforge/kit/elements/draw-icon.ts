/** Glyphlet との接点。アイコンの SVG を import するのは、このファイルだけにする。 */
import { outlineIcons, type IconName } from '../../icons/index';
import { renderStyledIcon } from '../../icons/sets/index';
import type { IconStyle } from '../core/presets';

/** 名前のアイコンを SVG 文字列にする。登録されていない名前なら `null`。 */
export function drawIcon(name: string, style: IconStyle & { title?: string }): string | null {
  return Object.hasOwn(outlineIcons, name) ? renderStyledIcon(name as IconName, style) : null;
}
