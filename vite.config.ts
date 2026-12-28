import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/**
 * 依存ゼロの Service Worker プリキャッシュ注入プラグイン。
 * ビルド成果物（dist/ 配下の HTML / JS / CSS / アイコン / manifest）を列挙し、
 * 内容ハッシュ付きキャッシュ名と完全なプリキャッシュ一覧を dist/sw.js へ埋め込む。
 */
function pwaPrecachePlugin(): Plugin {
  let outDir = 'dist';

  return {
    name: 'camp-snap-pwa-precache',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const files: string[] = [];
      const walk = (dir: string): void => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
          const full = join(dir, entry.name);
          if (entry.isDirectory()) {
            walk(full);
          } else {
            const rel = relative(outDir, full).split(sep).join('/');
            if (rel === 'sw.js') continue;
            files.push(`./${rel}`);
          }
        }
      };

      walk(outDir);
      files.sort();

      const hash = createHash('sha256');
      for (const file of files) {
        const rel = file.slice(2);
        hash.update(rel);
        hash.update(readFileSync(join(outDir, rel)));
      }
      const version = hash.digest('hex').slice(0, 12);

      const precacheUrls = ['./', ...files];
      const swPath = join(outDir, 'sw.js');
      const rawSw = readFileSync(swPath, 'utf-8');
      const updated = rawSw
        .replace('__CACHE_VERSION__', version)
        .replace('/*__PRECACHE_URLS__*/ []', JSON.stringify(precacheUrls, null, 2));

      if (updated === rawSw) {
        throw new Error('sw.js のプリキャッシュプレースホルダーが見つかりませんでした。');
      }

      writeFileSync(swPath, updated, 'utf-8');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [pwaPrecachePlugin()],
  build: {
    target: 'es2022',
    outDir: 'dist',
  },
});
