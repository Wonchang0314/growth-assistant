# C4 레벨 1: 시스템 컨텍스트

growth-assistant와 사용자, 외부 시스템의 관계.

```mermaid
flowchart TB
    user["👤 사용자<br/>(소프트웨어 설계 판단을 공부하는 한 사람)"]
    ga["growth-assistant<br/>개인 AI 어시스턴트<br/>(튜터 모듈)"]
    desktop["Claude Desktop<br/>(로컬 stdio, 원격이 안 될 때만)"]
    claude["Claude<br/>(구독, claude CLI)<br/>+ 웹 검색"]
    notion["Notion<br/>회고·트러블슈팅 기록<br/>(수집 꺼 둠)"]
    connector["Claude 앱 (웹·Desktop·모바일)<br/>원격 커스텀 커넥터"]
    google["Google 로그인<br/>(본인 확인)"]
    ntfy["ntfy<br/>운영·학습 알림 (휴대폰)"]

    user -. "원격이 안 될 때" .-> desktop
    user -- "튜터링 대화, 퀴즈 풀이" --> connector
    desktop -. "MCP 도구 호출 (stdio)" .-> ga
    connector -- "MCP 도구 호출 (HTTPS, OAuth)" --> ga
    ga -- "연결할 때 본인 확인" --> google
    ga -- "출제·검증·추출 요청" --> claude
    ga -. "변경된 페이지 수집 (꺼 둠, CLI로만)" .-> notion
    ga -- "운영 알림, 학습 알림" --> ntfy
    ntfy -- "푸시" --> user
```

| 요소 | 역할 |
|---|---|
| 사용자 | 유일한 사용자. 지금은 소프트웨어 설계 판단 커리큘럼을 공부한다(ADR-0044). Claude 앱(웹·Desktop·모바일)에서 원격 커넥터로 상호작용한다 (ADR-0018·0035) |
| Claude Desktop (로컬 stdio) | 1단계에서 쓴 로컬 연결. 2026-10-20부터 Desktop도 원격 커넥터를 쓰고, 원격이 안 될 때만 stdio로 대신 붙인다 |
| Claude | Claude 앱은 대화를, `claude` CLI는 대화 밖 작업(출제·검증, CLI로 돌릴 때 경험 추출)을 맡는다. 상태는 없다 |
| Notion | 과거 경험의 유일한 원천. 읽기만 한다 (ADR-0023). 2026-11-27부터 수집을 꺼 두어 서버가 읽지 않고, `npm run sync`를 손으로 돌릴 때만 읽는다 (ADR-0042) |
| Claude 앱 (원격 커스텀 커넥터) | 인터페이스. 웹·Desktop·모바일에서 같은 도구를 쓴다. 대화는 Claude 앱의 모델이 하고, Anthropic 서버가 공개 주소의 `/mcp`를 OAuth 토큰으로 부른다 (ADR-0035). ChatGPT도 같은 커넥터로 시험 중이다 (ADR-0037). 개발 작업 중에는 Claude Code(데스크톱, Paseo)가 같은 커넥터로 설계 선택 카드를 띄운다(설계 문서 7.9, 배포 전) |
| Google 로그인 | 커넥터를 연결할 때 본인인지 확인한다(OIDC, 허용 이메일). 구글 토큰은 쓰지 않고 버린다 (ADR-0035) |
| ntfy | 운영 알림(토큰 재사용, 허용 안 된 로그인, Claude CLI 인증 오류, 예약 작업 실패)과 학습 알림(아침 "오늘 복습 N개", 저녁 복습 안 함)을 휴대폰 앱으로 보낸다. 서버가 사용자에게 먼저 닿는 유일한 경로다. 종류·시각·건수(학습 알림은 개수)만 보내고 자세한 내용은 서버 로그에 둔다 (ADR-0035·0036) |
