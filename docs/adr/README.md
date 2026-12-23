# 결정 기록 (ADR)

되돌리기 어렵거나 이유를 나중에 다시 확인해야 할 결정을 기록한다. 채택된 ADR은 고치지 않고, 결정이 바뀌면 새 ADR을 쓰고 이전 ADR의 상태를 `대체됨`으로 바꾼다. 형식은 [0000-template.md](0000-template.md)를 따른다.

| 번호 | 제목 | 상태 |
|---|---|---|
| [0001](0001-kotlin-spring-standalone.md) | Kotlin + Spring Boot 독립 프로젝트로 만든다 | 대체됨(0014) |
| [0002](0002-claude-cli-subscription.md) | LLM은 `claude` CLI 서브프로세스로 호출한다 | 대체됨(0012) |
| [0003](0003-discord-jda-private-server.md) | Discord 개인 서버를 인터페이스로, JDA를 사용한다 | 대체됨(0014) |
| [0004](0004-postgres-single-store.md) | PostgreSQL 단일 저장소, 그래프 DB를 쓰지 않는다 | 채택 |
| [0005](0005-no-embeddings-controlled-vocabulary.md) | 임베딩 없이 통제 어휘 개념 태그로 검색한다 | 채택 |
| [0006](0006-ingestion-backfill-incremental.md) | 기억은 1회 백필 후 청크 단위 증분 동기화한다 | 일부 대체됨(0023) |
| [0007](0007-concept-approval-policy.md) | 개념 승인: 백필은 조건부 자동, 증분은 자동 + 안전장치 | 채택 |
| [0008](0008-fsrs-concept-level.md) | 간격 반복은 FSRS, 복습 단위는 개념 | 대체됨(0016) |
| [0009](0009-mastery-by-code.md) | 숙련도는 코드가 계산하고, 힌트 없는 응답만 인정한다 | 채택 |
| [0010](0010-local-mac-hosting.md) | 사용자의 Mac에서 launchd로 상시 실행한다 | 채택 |
| [0011](0011-documentation-approach.md) | 문서는 C4 + ADR, 작업 계획은 세션 안에서 관리한다 | 채택 |
| [0012](0012-claude-cli-stream-json.md) | `claude` CLI를 `stream-json` 출력으로 호출한다 | 일부 대체됨(0027) |
| [0013](0013-feature-packages-pragmatic-hexagonal.md) | 기능별 패키지에 외부 경계만 포트·어댑터로 분리한다 | 대체됨(0015) |
| [0014](0014-nestjs-typescript.md) | NestJS + TypeScript로 전환한다 | 일부 대체됨(0017·0018·0035) |
| [0015](0015-nest-feature-modules.md) | 기능별 Nest 모듈에 외부 경계만 포트·어댑터로 분리하고, 도메인 규칙은 저장 형식과 떼어 둔다 | 일부 대체됨(0017·0018·0020) |
| [0016](0016-fsrs-ts-fsrs.md) | FSRS는 ts-fsrs 라이브러리를 쓰고, 복습 단위는 개념으로 유지한다 | 일부 대체됨(0028) |
| [0017](0017-pwa-http-api.md) | Discord 대신 PWA를 인터페이스로, 앱은 HTTP API 서버로 바꾼다 | 대체됨(0018) |
| [0018](0018-claude-mcp-server.md) | PWA 대신 Claude 앱을 인터페이스로, 앱은 MCP 서버로 바꾸고 먼저 로컬에서 검증한다 | 일부 대체됨(0019·0034) |
| [0019](0019-core-learning-first.md) | 핵심 학습 기능을 먼저 만들고, 퀴즈는 객관식·빈칸부터, 먼저 말 걸기·알림·인증·보안은 뒤로 미룬다 | 일부 대체됨(0034) |
| [0020](0020-quiz-layered-folders.md) | quiz 모듈에서 레이어 폴더 구조를 먼저 시도한다 | 일부 대체됨(0029), 평가(0043) |
| [0021](0021-tracks-and-decision-cases.md) | 학습 트랙에 IT 인프라를 더하고 가중치를 다시 나누며, 업무 경험은 회사 맥락을 걷어낸 판단 사례로 바꿔 상황 판단형 객관식으로 낸다 | 일부 대체됨(0022·0024·0026·0038) |
| [0022](0022-seed-as-curriculum.md) | 시드 개념을 앞으로 배울 커리큘럼으로 바꾸고, 트랙을 JS/TS·관계형 DB·백엔드·IT 인프라·네트워크·MCP로 다시 짠다 | 대체됨(0042) |
| [0023](0023-notion-only-source.md) | 기억의 원천은 Notion 하나로 하고 velog 수집은 하지 않는다 | 채택 |
| [0024](0024-abstraction-without-term-list.md) | 판단 사례 추상화에 회사 용어 목록을 쓰지 않고, 모양 패턴 검사와 독립 검증으로 회사 맥락을 걸러낸다 | 채택 |
| [0025](0025-ingested-frontend-gis-and-ops-parents.md) | 수집한 경험의 프런트엔드·GIS 개념을 받고, 운영 경험을 묶을 상위 개념 3개를 시드에 둔다 | 대체됨(0042) |
| [0026](0026-experience-and-hypothetical-cases.md) | 판단 사례를 경험 사례와 가정 사례로 나누고, 경험 사례가 검증에 걸리면 가정 사례로 자동 폴백한다 | 채택 |
| [0027](0027-claude-concurrency-five.md) | `claude -p` 동시 실행을 5개로 올리고, 판단 사례는 카드를 그만큼 함께 처리한다 | 채택 |
| [0028](0028-fsrs-days-only-and-mastery-formula.md) | FSRS 단기 학습 단계를 끄고 최대 간격을 180일로 줄이며, 대화에서 다룬 개념을 복습 일정에 넣고, 숙련도·약점 공식과 개념 병합 규칙을 정한다 | 채택 |
| [0029](0029-quiz-generation-and-layer-ports.md) | 객관식·빈칸은 Sonnet이 쓰고 Opus가 정답을 모른 채 풀어 검증하며, quiz 레이어는 저장소·출제 어댑터를 포트로 둔다 | 일부 대체됨(0033·0038·0041) |
| [0030](0030-review-set-background-generation.md) | 복습 문제는 풀에 있는 것만 바로 내고, 없는 개념의 문제는 뒤에서 만든다 | 일부 대체됨(0039) |
| [0031](0031-weakness-report-and-root-causes.md) | 약점 보고는 퀴즈 모듈에 두고, 근본 원인은 약점 개념의 선수 개념 중 확인되지 않은 것으로 정하며, 지난주 대비는 4단계로 미룬다 | 일부 대체됨(0033) |
| [0032](0032-scenario-questions.md) | 상황 판단형 문제는 개념 문제와 번갈아 내고, 가정 사례는 코드가 머리말을 붙이며, 경험 카드는 사례 종류에 따라 다른 말로 잇는다 | 일부 대체됨(0033·0038) |
| [0033](0033-quiz-policy-after-first-trial.md) | 출제에 웹 검색을 쓰고, 근본 원인은 약점 둘 이상이 기댈 때만 고르며, 상황 판단형은 개념 문제 둘마다 하나 내고, 빈칸은 복습에서 뺀다 | 일부 대체됨(0038) |
| [0034](0034-prototype-before-quality.md) | 퀴즈 품질 점검보다 원격 전환과 예약 작업으로 프로토타입을 먼저 만들고, 품질은 실제로 쓰면서 올린다 | 채택 |
| [0035](0035-remote-connector.md) | 원격 커스텀 커넥터는 Cloudflare 터널과 OAuth 2.1(CIMD, 구글 로그인)로 열고, HTTP는 Nest HTTP 어댑터로 띄운다 | 일부 대체됨(0037·0045) |
| [0036](0036-scheduled-jobs.md) | 예약 작업은 상시 실행 HTTP 서버 안의 스케줄러로 돌리고, 아침 복습은 Cowork 예약 작업을 시험한 뒤 ntfy로 보완한다 | 일부 대체됨(0038·0040·0042) |
| [0037](0037-chatgpt-client-and-waf-off.md) | ChatGPT도 같은 원격 커넥터로 받고, WAF IP 제한은 끈다 | 일부 대체됨(0045) |
| [0038](0038-concept-only-short-questions.md) | 문제는 경험을 싣지 않은 개념 문제로만 짧게 내고, 숙련도에 따라 깊이를 올리며, 판단 사례 추상화는 새벽 작업에서 뺀다 | 채택 |
| [0039](0039-review-more-set.md) | 하루 10문제를 다 푼 뒤 사용자가 더 풀겠다고 하면 오늘 푼 개념을 뺀 10문제를 더 낸다 | 일부 대체됨(0040) |
| [0040](0040-daily-review-plan.md) | 오늘 낼 개념 20개를 하루 한 번 정해 저장하고, 미리 만든 문제는 지금 숙련도 단계의 각도일 때만 낸다 | 채택 |
| [0041](0041-choice-only-quiz-check.md) | 개념 문제에서 조직 문자열 게이트를 빼고, 모델 검증은 Haiku가 질문 없이 보기만 보고 풀어 보는 것 하나로 한다 | 채택 |
| [0042](0042-domain-curriculum-reset.md) | 학습 범위를 개발에서 회계·업무 도메인으로 바꾸고, 학습 기록을 한 번 지우며, Notion 수집을 끈다 | 일부 대체됨(0044) |
| [0043](0043-keep-quiz-layers.md) | quiz 모듈의 레이어 폴더와 포트를 그대로 두고, 다른 모듈로 넓히지 않는다 | 채택 |
| [0044](0044-design-judgment-curriculum.md) | 학습 범위를 회계·업무 도메인에서 소프트웨어 설계 판단으로 바꾸고, 학습 기록을 한 번 더 지운다 | 채택 |
| [0045](0045-pin-client-id-urls.md) | CIMD `client_id`는 허용 호스트가 아니라 정확한 URL 목록으로 받는다 | 채택 |
| [0046](0046-game-pwa-monorepo.md) | 데이터 모델링 학습 게임을 PWA로 만들고, 레포를 `apps/server`·`apps/web`·`packages/game-core` 모노레포로 바꾼다 | 일부 대체됨(0047) |
| [0047](0047-game-mcp-apps.md) | 데이터 모델링 학습 게임 화면을 PWA 대신 MCP Apps(Claude 앱 안 전체 화면 뷰)로 만든다 | 일부 대체됨(0049) |
| [0048](0048-game-core-build.md) | game-core를 tsc로 빌드해 운영 서버가 쓰고, 게임 화면에는 esbuild로 엔진만 묶어 넣는다 | 채택 |
| [0049](0049-design-drill-graded-turns.md) | 데이터 모델링 게임을 "설계 훈련"(게이미피케이션 퀴즈)으로 바꾸고, 턴마다 등급 판정과 지표 상태를 보여 주며, 채팅 복기를 없앤다 | 채택 |
| [0050](0050-in-work-design-choice-card.md) | 개발 중 학습은 output style이 부르고 MCP Apps 카드로 보여 주며, 작업을 멈추지 않고 복습 일정에 넣지 않는다 | 채택 |
