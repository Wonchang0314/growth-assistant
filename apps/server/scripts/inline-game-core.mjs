// 게임 화면(dist의 views/game.html)에 game-core 결과 규칙 엔진을 묶어 넣는다 (ADR-0048). `nest build`가 HTML을 복사한 뒤 돈다.
// 화면은 외부 자원을 못 쓰는(CSP) HTML 한 파일이라 엔진을 전역 GameCore로 그 안에 둔다. 엔진은 타입만 import하므로 zod가 들어가지 않는다.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildSync } from 'esbuild';

const PLACEHOLDER = '<script data-game-core></script>';
const html = join(import.meta.dirname, '..', 'dist', 'game', 'mcp', 'views', 'game.html');

const { outputFiles } = buildSync({
  entryPoints: ['@growth-assistant/game-core/engine'],
  conditions: ['growth-assistant:source'],
  absWorkingDir: import.meta.dirname,
  bundle: true,
  format: 'iife',
  globalName: 'GameCore',
  minify: true,
  target: 'es2022',
  write: false,
});
const engine = outputFiles[0].text.trim();
if (engine.includes('</script')) throw new Error('묶은 엔진에 </script가 있어 HTML에 넣을 수 없다');

const page = readFileSync(html, 'utf8');
if (!page.includes(PLACEHOLDER)) throw new Error(`${html}에 엔진 자리(${PLACEHOLDER})가 없다`);
writeFileSync(
  html,
  page.replace(PLACEHOLDER, () => `<script>${engine}</script>`),
);
console.log(`게임 화면에 엔진을 넣었다 (${engine.length}자)`);
