# ADR-0048: game-core를 tsc로 빌드해 운영 서버가 쓰고, 게임 화면에는 esbuild로 엔진만 묶어 넣는다

- 상태: 채택
- 날짜: 2026-12-15
- ADR-0047의 열린 문제 "`game-core` 런타임 배포"를 정한다.

## 맥락

ADR-0047 결정 3에 따라 턴 결과는 게임 화면(MCP Apps 뷰, 브라우저)이 즉시 계산하고, 서버가 같은 엔진으로 다시 계산해 검증한다. 그래서 `packages/game-core`가 두 곳에서 돌아야 한다.

- 운영 서버: 릴리스는 `apps/server/dist`만 복사하고 서버 워크스페이스의 운영 의존성만 깐다(`npm ci --workspace apps/server --omit=dev`). game-core는 `exports`가 TS 소스(`./src/index.ts`)라 서버 `dist`가 import하면 운영에서 돌지 않는다.
- 게임 화면: 외부 자원을 못 쓰는(기본 CSP) HTML 한 파일이다. 엔진을 그 안에 넣어야 한다.

2026-12-15에 재 보니 엔진(`playRun`·`availableOptions`)만 묶으면 약 2KB이고, `engine.ts`가 `decisionSchema`(zod)를 런타임에 import하면 zod 전체가 따라와 445KB가 된다.

## 결정 (2026-12-15 사용자 결정)

1. **game-core는 tsc로 `dist/`(JS와 타입 선언)를 빌드한다**(`tsconfig.build.json`). `exports`는 조건으로 나눈다. 사용자 정의 조건 `growth-assistant:source`는 TS 소스(`src/`)를, `default`는 `dist/`를 가리킨다. 서버의 개발용 `tsconfig.json`과 vitest(`ssr.resolve.conditions`)는 그 조건을 켜서 빌드 없이 소스를 쓰고, 서버 빌드(`tsconfig.build.json`)는 조건을 끄고 `dist`의 타입을 본다(소스를 끌어오면 `rootDir` 밖이라 빌드되지 않는다). 조건 이름에 레포 이름을 붙인 것은 흔한 `source` 조건을 다른 패키지(`eventsource-parser`)도 써서 그 패키지의 TS 소스까지 끌려왔기 때문이다.
2. **서버는 game-core를 운영 의존성으로 둔다**(`"@growth-assistant/game-core": "0.0.1"`). `ops/deploy.sh`는 릴리스에 `packages/game-core/{package.json, dist, scenarios}`를 함께 복사하고, `npm ci --workspace apps/server`가 그것을 `node_modules`에 링크한다. 시나리오 JSON은 서버가 import attributes(`with { type: 'json' }`)로 읽는다.
3. **게임 화면에는 esbuild로 엔진만 묶어 넣는다.** 서버 `build`가 game-core를 빌드하고 `nest build`로 HTML을 복사한 뒤, `apps/server/scripts/inline-game-core.mjs`가 `@growth-assistant/game-core/engine`을 IIFE(전역 `GameCore`)로 묶어 `dist`의 `game.html`에 있는 엔진 자리(`<script data-game-core></script>`)에 넣는다. 소스의 HTML에는 자리만 있다. esbuild는 이미 lockfile에 있던 0.28.2를 서버 개발 의존성으로 고정한다(vitest 설정이 Vite 기본 조건을 쓰려고 vite 8.3.4도 같은 버전으로 명시).
4. **엔진은 타입만 import한다.** `decisionSchema`를 `engine.ts`에서 `schema.ts`로 옮겼다(동작·스키마 모양은 그대로). 엔진이 zod를 런타임에 끌어오지 않아 화면이 커지지 않는다.
5. 서버 스크립트 중 빌드가 필요한 것(`db:migrate`, `db:seed`, `sync`, `extract`, `abstract`, `quiz`)은 모두 서버 `build`를 거친다. game-core `dist`가 없으면 서버가 빌드되지 않고, `nest build`만 돌리면 화면에 엔진이 빠지기 때문이다.

## 결과

- 좋은 점
  - 서버와 화면이 같은 엔진 코드를 쓰고, 운영 의존성에 개발 도구가 들어가지 않는다(배포 dry-run으로 확인: 운영 의존성에 game-core 링크와 zod만, esbuild·vite·vitest 없음).
  - 개발·테스트는 지금처럼 빌드 없이 TS 소스로 돈다.
  - 게임 화면은 여전히 HTML 한 파일이고 엔진은 2KB 남짓이다.
- 나쁜 점·감수할 것
  - 서버 빌드가 세 단계(game-core tsc → nest build → 엔진 넣기)가 됐다. `nest build`만 따로 돌리면 화면에 엔진이 빠진다.
  - 사용자 정의 조건을 tsconfig·vitest 두 곳에서 켠다.
  - 엔진이 zod를 런타임에 import하면 화면이 다시 커진다(주석으로 남김).

## 검토한 대안

- **tsc `dist`만 쓰고 새 도구 없이 화면에 `dist/engine.js`를 그대로 이어 붙이기:** 새 빌드 도구가 없지만 엔진이 다른 파일을 런타임에 import하는 순간 깨져 테스트로 막아야 한다.
- **esbuild로 서버용·화면용 둘 다 묶기:** tsc 빌드 설정은 없지만 서버 쪽 game-core도 esbuild에 걸리고, 타입 선언은 따로 만들어야 한다.
- **서버 전체를 번들:** Nest의 데코레이터 메타데이터(`emitDecoratorMetadata`)를 esbuild가 만들지 않는다.
