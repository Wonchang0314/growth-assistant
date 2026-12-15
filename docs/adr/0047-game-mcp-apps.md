# ADR-0047: 데이터 모델링 학습 게임 화면을 PWA 대신 MCP Apps(Claude 앱 안 전체 화면 뷰)로 만든다

- 상태: 채택
- 날짜: 2026-12-15
- ADR-0046의 결정 1(PWA, Cloudflare Pages, IndexedDB), 결정 3의 `/api/game/...` HTTP 경로, 결정 5의 서버 `claude -p` 복기 판정, 결정 6의 3단계(최소 PWA)를 대체한다. 모노레포(`apps/server`·`packages/game-core`)와 결과 규칙 엔진을 서버·화면이 함께 쓰는 것은 그대로다.

## 맥락

ADR-0046은 MCP Apps를 뺐다. 모바일 인라인 뷰는 높이가 제한되고 세로 드래그가 대화 스크롤과 겹쳐 30분짜리 플레이 화면으로 맞지 않는다고 봤다. 2026-12-15 UX 조사에서 다음을 확인했다.

- MCP Apps 공식 문서가 모바일 전체 화면을 다룬다. "On mobile, your app fills the entire screen with the chat input and navigation bar overlaid on top" ([design guidelines](https://claude.com/docs/connectors/building/mcp-apps/design-guidelines)). 전체 화면은 뷰 안의 탭 직후 `requestDisplayMode('fullscreen')`로만 연다([display modes](https://claude.com/docs/connectors/building/mcp-apps/display-modes)). ADR-0046이 뺀 이유는 인라인 모드의 제약이었다.
- 사용자가 타는 노선(신분당선·2호선)은 데이터가 끊기지 않는다. PWA의 유일한 강점이던 오프라인 플레이가 필요 없어졌다.
- 기존 원격 커넥터 `https://mcp.seok.app/mcp`(OAuth, ADR-0035)를 그대로 쓰면 로그인·배포 경로를 새로 만들지 않는다.

문서로 확인하지 못한 것도 있다: 모바일에서 뷰가 서버 도구를 직접 부를 수 있는지(`callServerTool`), 전체 화면에서 Claude 헤더·입력창이 safeAreaInsets로 오는지, Artifacts 페이지 진입점이 모바일에도 생기는지. 그래서 본 구현 전에 아이폰 실기기 시험 도구(`try_game_view`)로 먼저 확인한다.

## 결정 (2026-12-15 사용자 결정)

1. **게임 화면은 MCP Apps 뷰 한 파일로 만든다.** 서버 기능 폴더의 `views/`에 두고 빌드 때 복사한다(복습 카드와 같은 방식). `apps/web`은 만들지 않는다.
2. **흐름:** 채팅에서 게임 도구를 부르면 inline 카드(메타 한 줄, 진행 트랙, "처음부터 하기"(확인 필요)·"이어 하기")가 뜨고, 탭하면 전체 화면에서 턴을 진행한다. 턴 카드는 상황 → 요구사항(3줄을 넘으면 접어 둠) → 지금 정할 것 → 선택지이고, 주 버튼은 Claude 입력창 바로 위의 우리 하단 바에 둔다. 결과와 계기판(이번 턴 변화량, 평가 색 없음)은 같은 화면 선택지 아래로 펼친다. 되돌리기는 결과 아래 "앞 턴으로…"에서 턴을 고르고 그 줄 바로 아래에서 확인한다. 횟수 제한 없이 경로를 기록한다. 화면 시안은 Claude 앱 안의 차분한 HIG형 목록이다(시안 `mcp-app-v2.html`).
3. **진행은 서버 DB에 턴마다 저장한다.** 뷰는 다시 열리면 HTML부터 새로 시작하므로 상태를 뷰에 두지 않는다. 서버는 결정 목록을 저장하고 `game-core`의 `playRun`으로 다시 계산한다. 뷰는 화면 전용 도구(MCP Apps `visibility: ['app']`)를 `callServerTool`로 불러 결정을 보내고 결과를 받는다.
4. **복기는 채팅에서 Claude가 한다.** 마지막 턴의 "복기하기"는 전체 화면을 닫고 대화에 끝난 판 카드(결정적인 턴 표시, 되돌린 경로 문장)와 메시지를 보낸다. Claude는 서버 도구로 받은 타임라인·질문·단계별 힌트·핵심 원리로 튜터 규칙(질문 하나씩, 힌트 한 단계씩, 원리는 답을 들은 뒤)대로 묻고 짚음·놓침·틀린 믿음을 가린 뒤 `record_study_note`로 남긴다. 서버의 `claude -p` 복기 판정은 만들지 않는다. 결정적인 턴과 핵심 원리는 런이 끝나기 전에는 도구가 돌려주지 않는다.
5. **화면 규칙:** 호스트 색·글꼴 변수를 먼저 쓰고 라이트·다크를 모두 맞춘다. 주 버튼 채움은 흰 글자 대비 4.5:1 이상(기본 `#ad5233`), 파랑(기본 `#2563c4`)은 누를 수 있음·선택됨에만, 색만으로 상태를 나타내지 않는다. 단일 선택은 오른쪽 체크, 복수 선택은 왼쪽 원형 체크다. 텍스트 링크 탭 영역은 44px이다.

## 결과

- 좋은 점
  - 프런트 빌드·호스팅·PWA 로그인(OAuth 클라이언트 추가)·CORS가 없다. 배포는 지금처럼 `ops/deploy.sh` 하나다.
  - 복기를 Claude 대화로 하므로 서버 LLM 호출과 복기 화면을 만들지 않는다. 평소 튜터 대화·학습 기록과 바로 이어진다.
- 나쁜 점·감수할 것
  - 화면이 Claude 앱 안에 갇힌다. 입력창이 늘 보이고, 앱이 바뀌면 동작이 바뀔 수 있다.
  - 오프라인 플레이는 안 된다(지금 노선에서는 필요 없다).
  - 뷰는 빌드 도구 없는 HTML 한 파일이다. 커지면 나눌 방법을 정해야 한다.
- 열린 문제
  - **`game-core` 런타임 배포:** 릴리스는 서버 워크스페이스의 운영 의존성만 깔고, `packages/game-core`는 `exports`가 TS 소스(`./src/index.ts`)라 서버 `dist`가 import하면 운영에서 돌지 않는다. 본 구현 전에 game-core 빌드 산출물을 둘지 서버를 번들할지 정한다. 뷰(브라우저)에 엔진을 넣을지, 서버만 계산할지도 함께 정한다.
  - **모바일 `callServerTool`:** 안 되면 턴마다 Claude를 거쳐야 해서 결정 3의 설계가 바뀐다. 실기기 시험에서 가장 먼저 확인한다.
  - **진입점:** 도구 `_meta`의 global 진입점(Artifacts 페이지 타일, [entry points](https://claude.com/docs/connectors/building/mcp-apps/entry-points))은 문서가 웹 기준이다. 모바일에 타일이 생기는지 확인한다.
  - **런 기록 DB 스키마:** 결정 목록, 되돌린 경로, 복기 결과를 어떻게 둘지는 본 구현 때 정한다.

## 검토한 대안

- **PWA(`apps/web`, Vite+React, Cloudflare Pages, ADR-0046):** 오프라인이 필요 없어졌고, 별도 프런트 빌드·배포, PWA 로그인을 위한 OAuth 클라이언트 추가, `/api/game` CORS가 든다.
- **Claude 아티팩트를 앱으로 설치하고 Tailscale로 서버에 닿기:** 설치형 앱은 데스크톱 전용이다("Apps aren't available on web or mobile", [Install an artifact as an app](https://support.claude.com/en/articles/18516354-install-an-artifact-as-an-app)). 아티팩트 CSP가 외부 요청을 막는다("a fetch, XHR, or WebSocket call to your API fails", [Artifacts](https://code.claude.com/docs/en/artifacts)). 커넥터 호출은 claude.ai 클라우드에서 나가므로 Tailscale 사설망에 닿지 않고, 아티팩트 저장소·커넥터는 웹·데스크톱 한정이다([What are artifacts](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them)).
