# 로드맵

상세 작업 계획은 세션 안에서 관리하고, 이 파일에는 진행 상태만 남긴다. 단계별 내용은 [설계 문서 3장](specs/2026-10-12-growth-assistant-design.md)을 따른다.

**현재 위치:** 튜터 퀴즈 대신 데이터 모델링 학습 게임을 만들고 있다(7단계, ADR-0046·0047). 서버를 `apps/server`로 옮겨 배포했고(#88), 정규화 시나리오 하나를 텍스트로 플레이해 본 뒤 `packages/game-core`(스키마·엔진·구조 검사)를 만들었다. 게임 화면은 PWA 대신 Claude 앱 안의 MCP Apps 전체 화면 뷰로 바꿨고(ADR-0047), 아이폰 실기기 시험(2026-12-15)에서 전체 화면과 화면의 서버 도구 호출이 되는 것을 확인하고 시험 도구를 지웠다. 같은 날 게임 본 구현(화면에서 즉시 계산, 서버 저장·재계산, 판 기록, 채팅 복기, ADR-0048 빌드)을 만들었다. 다음은 아이폰에서 한 판 끝까지 해 보는 것이다. 그 전: 튜터를 거의 쓰지 않게 되어 학습 목표를 다시 정했다(2026-12-11). 회계 커리큘럼을 없애고 소프트웨어 설계 판단 트랙 하나로 바꾸는 코드·문서를 만들었고 아직 배포하지 않았다(ADR-0044). 다음은 내 작업(커밋)에 붙는 설계 판단 학습 루프다. 그 전: 학습 범위를 개발(CS)에서 회계·업무 도메인으로 바꿨다(ADR-0042, 2026-11-27 배포, #81): 트랙 8개·개념 125개 시드, 학습 상태를 한 번 지우는 마이그레이션 `0015_reset_curriculum`, Notion 수집을 끄고 수집·경험 카드·판단 사례 도구 등록 해제, 지침·출제 문구 일반화. 같은 날 3단계 남은 기능(학습 맥락에 숙련도·약한 선수 개념·근본 원인 후보 #83, quiz 레이어 평가 ADR-0043 #82)도 끝내 배포했다. 남은 것은 Claude 프로젝트 지침 다시 붙여 넣기와 다음 날 새벽 작업·아침 복습 확인이다. 그 전 경과: 4단계 원격 전환을 2026-10-20에 끝냈다(ADR-0035: Cloudflare 터널 `mcp.seok.app`, OAuth 2.1 CIMD·구글 로그인, LaunchAgent, ntfy + UptimeRobot. 웹·Desktop·모바일 모두 원격 커넥터로 쓴다). 5단계 예약 작업(ADR-0036)의 서버 쪽(스케줄러, 새벽 준비, 학습 알림, `sync_now`)을 2026-10-20에 만들었고, 배포 뒤 Cowork 예약 작업 시험과 프로토타입 확인이 남았다. 프로토타입을 먼저 만들고 퀴즈 품질은 6단계에서 실제로 쓰면서 올린다(ADR-0034, 2026-10-19). 3단계 기능(FSRS·숙련도, 객관식 출제·검증, 복습·채점·신고, 약점, 변형, 상황 판단형)은 2026-10-18에 만들고 출제 정책을 한 번 조정했다(ADR-0033). 2026-10-20 실제로 써 본 뒤 상황 판단형을 멈추고 개념 문제를 짧게, 숙련도에 따라 깊게 내도록 바꿨다(ADR-0038). 다음 할 일 순서는 `docs/handoff.md`. 이전 경과: 1단계(맥미니 Claude Desktop에 로컬 MCP 서버를 붙여 검증, ADR-0018)는 2026-10-17에 닫았다. 2단계에서 Notion 문서 164개를 수집해 경험 카드 545장을 뽑고, 새 개념 81개를 검토하고, 대화에 경험 카드를 이었고(2026-10-18), 판단 사례 279개를 만들었다(경험 사례와 가정 사례, ADR-0021·0024·0026). 트랙은 JS/TS·관계형 DB·백엔드·IT 인프라·네트워크·MCP였다(ADR-0022·0025, ADR-0042로 대체).

## 0. 준비
- [x] `claude -p` 동작 확인
- [x] 맥미니: Node 24, Docker, `.env`, `npm run check`, 실제 CLI 테스트 통과, Kotlin 시절 DB 볼륨 초기화
- [x] 맥미니 잠자기 방지 설정 (`docs/ops.md`)

## 지난 경과
- Kotlin + Spring Boot로 Discord 튜터링 대화까지 구현(커밋 `a7bc8c5`) → NestJS로 전환(ADR-0014·0015, PR #1)
- 인터페이스: Discord → PWA(ADR-0017) → Claude 앱 + MCP 서버, 로컬 우선(ADR-0018). Discord 실제 점검과 PWA 구현은 하지 않았다
- Cowork 예약 작업이 로컬 MCP를 못 써서 먼저 말 걸기를 4단계로 미루고, 퀴즈는 객관식·빈칸부터 만든다(ADR-0019)
- `ClaudeClient`(CLI 클라이언트)는 백그라운드 작업용으로 그대로 쓴다

## 1. MVP: 로컬 MCP 서버 (ADR-0018)
- [x] `ClaudeClient` (백그라운드 LLM 작업용)
- [x] stdio MCP 진입점 (`mcp-stdio.ts`), `core/mcp` 도구 등록·처리기 탐색, 파일 로그, `npm run db:migrate`
- [x] 첫 도구 (`get_learning_context`, `record_study_note`, `study_note` 테이블)
- [x] 튜터 지침 (MCP `instructions`, Claude 프로젝트 지침 초안 `docs/claude-project-instructions.md`)
- [x] Claude Desktop 등록 절차 (릴리스 디렉터리 배포, `ops/desktop-config.sh`, `docs/ops.md`)
- [x] 맥미니 Desktop에 실제 등록
- [x] Discord 코드·설정과 대화 세션 테이블 제거, `ops/` 정리 (상시 실행 앱은 4단계에서 다시 만든다)
- [x] 수동 점검 체크리스트 작성 (`docs/manual-check.md`)
- [x] 1단계 체크리스트 확인 (Desktop 대화에서 도구 호출, 학습 기록, 2026-10-17)

## 2. 기억: Notion 수집, 경험 카드, 개념
- [x] 시드 개념 후보 추출 (Notion 복습 문서. 후보 목록은 ADR-0042 때 지웠다, 커밋 `fe75eca`에 있음)
- [x] 결정: 트랙 5개와 가중치, 판단 사례 추상화와 상황 판단형 출제 (ADR-0021)
- [x] 시드 개념 YAML (256개, 사용자 검토, `apps/server/src/core/knowledge/seed/`)
- [x] 시드를 커리큘럼으로 교체: 트랙 6개, 193개, 시드에서 빠진 개념은 적재 때 지움 (ADR-0022)
- [x] 개념 그래프: `track`·`concept`·`concept_edge`, 이름·별칭 매칭, 선수 체인(재귀 CTE), 시드 적재(`npm run db:seed`, 배포 때 실행)
- [x] 학습 기록에 개념 연결(`study_note_concept`), `get_learning_context`에 관련 개념·상위·선수 개념
- [x] 결정: 기억의 원천은 Notion 하나 (ADR-0023)
- [x] Notion 수집 범위 결정, 원문·청크 증분 동기화 (`npm run sync`, `sync_status`)
- [x] `sync_now` (동기화 → 추출을 뒤에서, 새벽 작업과 같은 잠금, 5단계에서 만듦)
- [x] 경험 카드 추출, 백필 승인 정책 (`npm run extract`, `experience`·`experience_concept`)
- [x] 개념 승인 도구 (`list_pending_concepts`, `review_concept`)
- [x] 백필 개념 검토 (81개 → 승인 64, 거절 12, 병합 5, 2026-10-18)
- [x] `review_concept` 상위 개념 지우기 버그 수정 (`removeParent`)
- [x] 결정: 수집 경험의 프런트엔드·GIS 개념 포함 (ADR-0025), 시드에 CI/CD 파이프라인·배포 전략·리눅스 서버 운영 상위 개념
- [x] 운영 수집 개념 10개에 상위 개념 지정 (배포 뒤 `review_concept`, 2026-10-18)
- [x] 결정: 회사 용어 목록 없이 패턴 게이트와 독립 검증으로 거름 (ADR-0024)
- [x] 판단 사례 추상화 파이프라인: 선별, 치환, 패턴 게이트, 독립 검증(Opus), `npm run abstract` (ADR-0021·0024, 10장 시험 2026-10-18)
- [x] 판단 사례 프롬프트 개선(10장 ACTIVE 2→5)과 검토 도구 (`list_pending_cases`, `review_case`)
- [x] 결정: 판단 사례를 경험 사례와 가정 사례로 나누고 자동 폴백 (ADR-0026)
- [x] 가정 사례 자동 폴백 구현, PENDING 7장 다시 시험 (7장 모두 ACTIVE, 2026-10-18)
- [x] 보기 길이 게이트, `claude -p` 동시 실행 5개 (ADR-0027)
- [x] 판단 사례 전체 실행 (2026-10-18, 279개: ACTIVE 271·PENDING 8)
- [x] 대화에 기억 연결 (`search_experience`, `get_learning_context`에 경험 카드)
- 2단계 완료 확인(경험 카드 인용)과 판단 사례 PENDING 검토는 6단계로 옮겼다(ADR-0034)

## 3. 퀴즈·복습: 객관식·빈칸, FSRS, 숙련도, 약점 (ADR-0019)
- [x] `quiz` 모듈 레이어 폴더 구조 시도, 3단계 끝에 평가 (ADR-0020 → 지금대로 둠, ADR-0043)
- [x] FSRS, 숙련도·약점 계산 (`concept_mastery`, 단기 학습 단계 끔, 최대 간격 180일, 학습 기록 개념을 복습 일정에, ADR-0028)
- [x] 개념 병합 때 학습 기록·숙련도 옮기기 (병합 참여 포트, ADR-0028)
- [x] 학습 맥락에 숙련도·약한 선수 개념, 근본 원인 추적 (2026-11-27, 선수 2단계·근본 원인 후보는 같은 목록에 표시)
- [x] 객관식·빈칸 문제 생성·검증 (약점 반영 출제, 오답 보기 오개념), 출제 지침 (`update_quiz_guideline`), `npm run quiz` (ADR-0029)
- [x] 첫 출제 시험과 정책 조정 (`npm run quiz` 3~4개념, 웹 검색, 근본 원인 둘 이상, 상황 판단형 2:1, 빈칸 제외, ADR-0033)
- [x] 상황 판단형 객관식 (`angle = SCENARIO`, 판단 사례에서 출제, 개념 문제 2 : 상황 판단형 1, ADR-0021·0032·0033). 2026-10-20에 멈췄다(ADR-0038)
- [x] 변형 문제 (`key_point`, `variant_of`, 흔들린 문제 우선, 원래 문제와 비교 검증)
- [x] 복습·채점 도구 (`get_review_set`, `submit_answer`, `report_question`, 없는 문제는 뒤에서 생성, ADR-0030)
- [x] `get_weakness` (트랙별 약점, 근본 원인 후보, 미측정 수, 근본 원인(약점 둘 이상이 기댈 때)을 출제 맨 앞에, ADR-0031·0033)
- 실제 출제 품질 확인·퀴즈 품질 점검은 6단계로 옮겼다(ADR-0034)

## 4. 원격 전환: 모바일·아이패드 (프로토타입 1, 새 ADR)
- [x] 결정: Cloudflare 터널, OAuth 2.1(CIMD, 구글 로그인), WAF 대역 제한, Nest HTTP 어댑터, LaunchAgent, ntfy + 헬스체크, MCP Apps는 6단계 (ADR-0035)
- [x] Streamable HTTP 진입점(Nest HTTP 앱), OAuth 인가 서버(CIMD, 구글 로그인, 동의 화면), Cloudflare 터널·WAF, 커스텀 커넥터 등록 (2026-10-20, claude.ai 웹에서 연결 확인)
- [x] 상시 실행 진입점(LaunchAgent `com.growthassistant.server`, `ops/install.sh`·`ops/uninstall.sh`, 배포 뒤 다시 띄우기). MCP HTTP 서버를 띄운다. 5단계 예약 작업을 같은 프로세스에 둘지는 그때 정한다
- [x] 운영 감시 (LaunchAgent `KeepAlive`, ntfy 운영 알림·같은 종류 1시간 묶기, UptimeRobot `/healthz` 5분 감시, 2026-10-20)
- [x] 모바일·아이패드 수동 점검 (2026-10-20, `docs/manual-check.md` 4단계. 맥미니 Desktop은 로컬 stdio 대신 원격 커넥터를 쓴다)
- [ ] ChatGPT에서 같은 커넥터 시험 (WAF IP 제한 끔, CIMD 허용 호스트에 `chatgpt.com`, ADR-0037). 2026-10-20 연결·`get_review_set`·퀴즈 카드 표시 확인. Claude 쪽(커넥터·Cowork 예약 작업·Desktop 로컬 등록)은 걷어냈고 아침 알림을 켰다. 남은 것: 카드에서 채점, ChatGPT 예약 작업

## 5. 예약 작업: 먼저 말 걸기 (프로토타입 2)
- [x] 결정: HTTP 서버 안의 스케줄러(놓친 실행 DB로 한 번 따라잡기), 새벽 04:00 동기화·추출·추상화(ADR-0038로 뺌)·문제 보충, 아침 07:30 Cowork 예약 작업 시험 + ntfy 저녁 21:00, `sync_now` (ADR-0036)
- [x] 서버 스케줄러, 놓친 실행 복구 (`core/scheduler`, `@nestjs/schedule`, `scheduled_job` 실행 기록으로 그날 한 번 따라잡기, DB advisory 잠금, 실패 운영 알림, 시작 시 DB 대기)
- [x] 새벽 동기화·문제 보충 (04:00: Notion 증분 동기화 → 경험 카드 추출 → 오늘 복습할 개념의 문제 미리 만들기, 최대 10개 개념. 판단 사례 추상화는 ADR-0038로 뺐다)
- [x] 학습 알림 (ntfy 07:30 아침 "오늘 복습 N개"는 기본 꺼짐·설정으로 켬, 21:00 저녁은 평일에 그날 푼 문제가 없을 때만, 누르면 `https://claude.ai/new`, 2026-10-25부터 `https://chatgpt.com/`), 운영 알림 중 토큰 재사용만 `urgent`
- [x] 알림·새벽 보충·`get_review_set`이 같은 "오늘 복습할 개념"(오늘 Asia/Seoul 안에 때가 되는 개념)을 쓰게 맞춤 (2026-10-20)
- [ ] 배포 뒤 Cowork 예약 작업(07:30, 원격 커넥터로 `get_review_set`) 하루 시험, 안 되면 ntfy 아침 알림 켜기
- [ ] 프로토타입 확인: 모바일에서 아침 알림을 받고 복습을 풀어 채점 기록이 쌓임

## 6. 실사용 품질 올리기 (ADR-0034)
- [ ] 학습 범위를 소프트웨어 설계 판단으로 (ADR-0044, 코드·문서 2026-12-12, 배포 전): 트랙 `design` 하나(개념 54개, 가중치 1), 학습 상태 초기화 마이그레이션 `0016_reset_design_curriculum`, 서버 지침·출제 프롬프트·도구 설명·Claude 프로젝트 지침의 예시를 설계로. 남은 것: 개념 목록 사용자 검토, 배포 전 백업·배포, Claude 프로젝트 지침 다시 붙여 넣기
- [ ] 설계 판단 학습 루프 (조사 `docs/research/2026-12-11-design-judgment-learning-loop.md`): 설계가 담긴 커밋을 하루 한 번 묶어 "설계 결정 3줄 → AI가 쓴 코드 먼저 평가 → AI는 질문만 → 고치고 기록". 문제 정의(FRAME)부터
- [x] 학습 범위를 회계·업무 도메인으로 (2026-11-27 배포): 트랙 8개 시드(125개, 가중치 모두 0.2), 학습 상태 초기화 마이그레이션 `0015_reset_curriculum`, Notion 수집 끄기(새벽 작업에서 빼고 `sync_now`·`sync_status`·`search_experience`·`list_pending_cases`·`review_case` 등록 해제), 서버 지침·출제 프롬프트 일반화, 문서. 배포 전 백업 `~/growth-2026-11-27-before-0015.sql.gz`, 출제 지침은 사용자 결정으로 비움. 남은 것: Claude 프로젝트 지침 다시 붙여 넣기 (ADR-0042)
- [x] 경험을 싣지 않은 개념 문제로만, 짧게(질문 150자·2문장, 보기 40자), 숙련도로 각도(동작 원리 → 왜·언제 → 트레이드오프), 상황 판단형·새벽 추상화 멈춤, 문제 풀 정리 마이그레이션 (ADR-0038, 2026-10-20)
- [x] 출처 URL을 걸던 조직 문자열 게이트를 개념 문제에서 빼고, 모델 검증을 Opus 풀이·변형 비교에서 Haiku 보기만 보고 풀기로 바꿈 (ADR-0041, 2026-10-25)
- [ ] 퀴즈 품질 확인·점검 (실제 출제 품질, 평가 세트, 출제 지침 다듬기, `docs/manual-check.md` 3단계)
- [ ] 남은 열린 질문: 변형 "번갈아" 비율, 객관식 보기 4개 고정, 빈칸 다시 넣기 (ADR-0033)
- [ ] 2단계 완료 확인: 대화에서 Claude가 경험 카드를 인용 (`docs/manual-check.md` 2단계)
- [ ] 판단 사례 PENDING 8장 검토 (`docs/manual-check.md` 2단계 "판단 사례 검토")
- [ ] 저녁 오늘의 주제, 일요일 주간 리포트 (`get_daily_topic`, `get_weekly_report`)
- [ ] 무시 누적 감지, 주간 리포트 조정 권고
- [ ] 숙련도 이력과 `get_weakness`의 지난주 대비 변화 (ADR-0031)
- [ ] MCP Apps 퀴즈 화면 (4단계 결정에 따라)
  - [x] 복습 카드: `get_review_set`의 문제를 모두 슬라이드로(진행 점, 이전·다음), 문제마다 보기·확신도·제출로 채점, "만드는 중" 새로고침, 전체 화면 버튼, 호스트 테마 변수. 시험 도구 `try_quiz_card`는 지웠다 (2026-10-20)
  - [x] 더 풀기: 하루 10문제 뒤 "더 풀래"·카드의 "10문제 더 풀기"로 오늘 푼 개념을 뺀 10문제를 더 낸다(`get_review_set` `more`, ADR-0039, 2026-10-20)
  - [ ] 기기 확인: 아이폰 13 mini·아이패드 Pro에서 Claude와 ChatGPT (`docs/manual-check.md` "MCP Apps 복습 카드")
  - [ ] 숙련도 3단계 색, 응답 시간 측정

## 7. 데이터 모델링 학습 게임 (ADR-0046·0047)
- [x] 결정: PWA(Cloudflare Pages), npm workspaces 모노레포 `apps/server`·`apps/web`·`packages/game-core`, 게임 백엔드는 같은 서버 프로세스 (ADR-0046, #87)
- [x] 결정 바꿈: 게임 화면은 PWA 대신 MCP Apps 전체 화면 뷰, 진행은 서버 DB에 턴마다, 복기는 채팅에서 Claude가 (ADR-0047, 2026-12-15). `apps/web`은 만들지 않는다
- [x] 서버를 `apps/server`로 옮김, 동작 변경 없음 (#88, 2026-12-15 배포)
- [x] 정규화 시나리오 1개 텍스트 플레이테스트 (2026-12-15). 예측 칩을 빼고 "깨지면 원인 턴으로 되돌아가 다시 시도"하는 퍼즐형으로 바꿈(사용자 결정, 게임 설계 문서에 제안으로 반영). 난이도는 프로토타입에서 조정
- [x] `packages/game-core`: 시나리오 zod 스키마, 결과 규칙 엔진(결정 목록 → 턴 결과, 순수 함수), 구조 검사(모든 경로), 손으로 쓴 정규화 시나리오 `normalization-01`
- [x] 아이폰 실기기 MCP Apps 시험 (`try_game_view`, 2026-12-15): 전체 화면·`callServerTool`(왕복 약 1.1초)·다시 그리기 됨, `sendMessage`는 한 번 거절하면 되돌릴 수 없음, 진입점은 보류. 결과는 ADR-0047에 적고 시험 도구는 지움
- [x] `game-core` 빌드 방식: tsc `dist`를 서버가 쓰고 릴리스에 넣고, 화면에는 esbuild로 엔진만 묶어 넣는다 (ADR-0048)
- [x] 그 시나리오 하나가 돌아가는 게임: `start_game` 카드·전체 화면 뷰(화면에서 즉시 계산), 화면 전용 도구(`load_game`·`begin_game_run`·`save_game_run`, 서버가 다시 계산해 검증), 판 기록 `game_run`(결정 목록·되돌린 경로) (2026-12-15)
- [x] 채팅 복기: 끝 화면 타임라인과 "복기하기"(거절되면 입력창 안내), `get_game_debrief`(끝난 판만), 복기 진행 지침, 마치면 `record_study_note` (2026-12-15)
- [ ] 아이폰에서 한 판 끝까지 플레이하고 채팅 복기 확인 (`docs/manual-check.md` "데이터 모델링 게임")
- [ ] 이후: 시나리오 생성 예약 작업
