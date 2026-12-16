# ADR-0047: 데이터 모델링 학습 게임 화면을 PWA 대신 MCP Apps(Claude 앱 안 전체 화면 뷰)로 만든다

- 상태: 일부 대체됨 (결정 2의 계기판·요구사항, 결정 4 → [ADR-0049](0049-design-drill-graded-turns.md))
- 날짜: 2026-12-15
- ADR-0046의 결정 1(PWA, Cloudflare Pages, IndexedDB), 결정 3의 `/api/game/...` HTTP 경로, 결정 5의 서버 `claude -p` 복기 판정, 결정 6의 3단계(최소 PWA)를 대체한다. 모노레포(`apps/server`·`packages/game-core`)와 결과 규칙 엔진을 서버·화면이 함께 쓰는 것은 그대로다.

## 맥락

ADR-0046은 MCP Apps를 뺐다. 모바일 인라인 뷰는 높이가 제한되고 세로 드래그가 대화 스크롤과 겹쳐 30분짜리 플레이 화면으로 맞지 않는다고 봤다. 2026-12-15 UX 조사에서 다음을 확인했다.

- MCP Apps 공식 문서가 모바일 전체 화면을 다룬다. "On mobile, your app fills the entire screen with the chat input and navigation bar overlaid on top" ([design guidelines](https://claude.com/docs/connectors/building/mcp-apps/design-guidelines)). 전체 화면은 뷰 안의 탭 직후 `requestDisplayMode('fullscreen')`로만 연다([display modes](https://claude.com/docs/connectors/building/mcp-apps/display-modes)). ADR-0046이 뺀 이유는 인라인 모드의 제약이었다.
- 사용자가 타는 노선(신분당선·2호선)은 데이터가 끊기지 않는다. PWA의 유일한 강점이던 오프라인 플레이가 필요 없어졌다.
- 기존 원격 커넥터 `https://mcp.seok.app/mcp`(OAuth, ADR-0035)를 그대로 쓰면 로그인·배포 경로를 새로 만들지 않는다.

문서로 확인하지 못한 것도 있었다: 모바일에서 뷰가 서버 도구를 직접 부를 수 있는지(`callServerTool`), 전체 화면에서 Claude 헤더·입력창이 safeAreaInsets로 오는지, Artifacts 페이지 진입점이 모바일에도 생기는지. 그래서 본 구현 전에 아이폰 실기기 시험 도구(`try_game_view`)로 먼저 확인했다(아래 "실기기 시험 결과").

### 실기기 시험 결과 (2026-12-15)

사용자 아이폰 13 mini의 Claude iOS 앱, 운영 릴리스 `20261215-153129`의 `try_game_view`로 확인했다. 확인한 뒤 시험 도구(`try_game_view`, 화면 전용 `ping_game_server`)와 진입점 메타데이터 지원은 지웠다.

| 항목 | 결과 |
|---|---|
| 화면에서 서버 도구 직접 부르기(`callServerTool`, 화면 전용 도구) | 됨. 왕복 1091ms |
| inline 카드(358×334) | 잘리지 않음 |
| "이어 하기" → `requestDisplayMode('fullscreen')` | 됨 |
| 전체 화면에서 Claude 헤더·입력창과 safe area 겹침 | 문제없음 |
| 대화를 다시 열면 뷰를 다시 그리기 | 됨 |
| 화면에서 대화로 메시지 보내기(`sendMessage`, `ui/message`) | 첫 번째는 동의 팝업 뒤 됨. 한 번 거절하면 그 뒤로 눌러도 반응이 없다(화면에서 되돌릴 수 없음) |
| Artifacts 페이지 진입점(타일) | 사용자가 아직 정하지 않아 확인하지 않음(보류) |

왕복이 1초 남짓이라 턴 결과를 서버 응답을 기다려 보여 주면 탭할 때마다 멈칫한다. `sendMessage`는 한 번 거절하면 화면에서 되살릴 수 없으므로 그것에만 기대면 복기를 시작하지 못할 수 있다. 결정 3·4는 이 결과를 반영했다.

## 결정 (2026-12-15 사용자 결정)

1. **게임 화면은 MCP Apps 뷰 한 파일로 만든다.** 서버 기능 폴더의 `views/`에 두고 빌드 때 복사한다(복습 카드와 같은 방식). `apps/web`은 만들지 않는다.
2. **흐름:** 채팅에서 게임 도구를 부르면 inline 카드(메타 한 줄, 진행 트랙, "처음부터 하기"(확인 필요)·"이어 하기")가 뜨고, 탭하면 전체 화면에서 턴을 진행한다. 턴 카드는 상황 → 요구사항(3줄을 넘으면 접어 둠) → 지금 정할 것 → 선택지이고, 주 버튼은 Claude 입력창 바로 위의 우리 하단 바에 둔다. 결과와 계기판(이번 턴 변화량, 평가 색 없음)은 같은 화면 선택지 아래로 펼친다. 되돌리기는 결과 아래 "앞 턴으로…"에서 턴을 고르고 그 줄 바로 아래에서 확인한다. 횟수 제한 없이 경로를 기록한다. 화면 시안은 Claude 앱 안의 차분한 HIG형 목록이다(시안 `mcp-app-v2.html`).
3. **결과는 화면이 즉시 계산하고, 진행은 서버 DB에 턴마다 저장한다.** 화면은 `game-core`의 `playRun`으로 탭하자마자 결과를 보여 준다. 그 뒤 화면 전용 도구(MCP Apps `visibility: ['app']`)를 `callServerTool`로 불러 결정 목록을 비동기로 저장한다. 저장 중 표시는 작게 두고, 실패하면 다시 시도한다. 서버는 같은 `game-core`로 결정 목록을 다시 계산해 검증한 뒤 기록한다(화면이 보낸 결과를 믿지 않는다). 화면과 서버가 엔진을 따로 짜지 않는다. 뷰는 다시 열리면 HTML부터 새로 시작하므로 상태를 뷰 안 저장소에 두지 않고, 열릴 때 서버에서 진행 중인 런을 받아 이어 한다. 런 기록에는 결정 목록과 되돌린 경로(어느 턴에서 어느 턴으로)를 남긴다.
4. **복기는 채팅에서 Claude가 한다.** 런이 끝나면 화면은 타임라인 요약(턴별 내 선택·결과, 되돌린 경로)과 "복기하기"를 보여 주고, `updateModelContext`로 판 결과를 대화 맥락에 남긴다. "복기하기"는 `sendMessage`를 시도하고, 실패·거절·일정 시간 응답 없음이면 화면에 "아래 입력창에 '복기하자'라고 보내 주세요"를 띄운다. 사용자가 직접 써도 Claude는 맥락으로 방금 판을 안다. Claude는 서버 도구로 받은 타임라인·질문·단계별 힌트·핵심 원리로 튜터 규칙(질문 하나씩, 힌트 한 단계씩, 원리는 답을 들은 뒤)대로 묻고 짚음·놓침·틀린 믿음을 가린 뒤 `record_study_note`로 남긴다. 서버의 `claude -p` 복기 판정은 만들지 않는다. 결정적인 턴과 핵심 원리는 런이 끝나기 전에는 도구가 돌려주지 않는다.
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
  - **`game-core` 런타임 배포:** 릴리스는 서버 워크스페이스의 운영 의존성만 깔고, `packages/game-core`는 `exports`가 TS 소스(`./src/index.ts`)라 서버 `dist`가 import하면 운영에서 돌지 않는다. 뷰(브라우저)도 결정 3에 따라 엔진을 품어야 한다. 본 구현 전에 서버와 뷰에 game-core를 넣는 빌드 방식을 정한다. → [ADR-0048](0048-game-core-build.md)에서 정했다.
  - **진입점(보류):** 도구 `_meta`의 global 진입점(Artifacts 페이지 타일, [entry points](https://claude.com/docs/connectors/building/mcp-apps/entry-points))은 문서가 웹 기준이고 모바일에서는 확인하지 않았다. 쓸지는 사용자가 정한다. 그때까지 게임 도구에 진입점을 달지 않고, 채팅에서 게임 도구를 불러 시작한다.
  - **런 기록 DB 스키마:** 결정 목록, 되돌린 경로, 복기 결과를 어떻게 둘지는 본 구현 때 정한다. → 테이블 `game_run`(결정 목록·되돌린 경로 jsonb, 상태). 복기 결과는 따로 두지 않고 `record_study_note`의 학습 기록에 남긴다(설계 문서 "데이터 모델링 게임").

## 검토한 대안

- **PWA(`apps/web`, Vite+React, Cloudflare Pages, ADR-0046):** 오프라인이 필요 없어졌고, 별도 프런트 빌드·배포, PWA 로그인을 위한 OAuth 클라이언트 추가, `/api/game` CORS가 든다.
- **Claude 아티팩트를 앱으로 설치하고 Tailscale로 서버에 닿기:** 설치형 앱은 데스크톱 전용이다("Apps aren't available on web or mobile", [Install an artifact as an app](https://support.claude.com/en/articles/18516354-install-an-artifact-as-an-app)). 아티팩트 CSP가 외부 요청을 막는다("a fetch, XHR, or WebSocket call to your API fails", [Artifacts](https://code.claude.com/docs/en/artifacts)). 커넥터 호출은 claude.ai 클라우드에서 나가므로 Tailscale 사설망에 닿지 않고, 아티팩트 저장소·커넥터는 웹·데스크톱 한정이다([What are artifacts](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them)).
