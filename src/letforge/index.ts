// 導入済みの部品の入口。`letforge add` のたびに作り直されるので、直接編集しない。
import { startLetforge } from './kit/elements/index';
import './web-components/tl-accordion';
import './web-components/tl-alert';
import './web-components/tl-badge';
import './web-components/tl-button';
import './web-components/tl-button-group';
import './web-components/tl-card';
import './web-components/tl-divider';
import './web-components/tl-empty-state';
import './web-components/tl-page-header';
import './web-components/tl-select';
import './web-components/tl-slider';
import './web-components/tl-switch';
import './web-components/tl-tabs';
import './web-components/tl-input';
import './web-components/tl-toast';

export * from './kit/elements/index';

/** 読み込むと、ページ全体の tl-* 要素にテーマ・音・アイコンの連動が付く。 */
export const letforge = startLetforge({ initial: { preset: 'soft' } });
