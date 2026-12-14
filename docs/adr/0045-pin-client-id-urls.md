# ADR-0045: CIMD `client_id`는 허용 호스트가 아니라 정확한 URL 목록으로 받는다

- 상태: 채택
- 날짜: 2026-12-14
- ADR-0035·0037의 "CIMD 허용 호스트(`claude.ai,chatgpt.com`)"를 바꾼다. 나머지(문서 검사, 리디렉트 거부, 5초·5KiB 제한, WAF 끔)는 그대로다.

## 맥락

`GET /authorize`는 로그인을 시작하는 경로라 인증이 없고, WAF IP 제한도 꺼 두었다(ADR-0037). 서버는 `client_id`의 호스트만 보고 그 URL에서 문서를 가져왔다. 문서가 그 `client_id`의 것인지, `redirect_uri`가 등록돼 있는지는 가져온 뒤에야 알 수 있다.

그래서 `client_id=https://claude.ai/<아무 경로>`를 보내면 거절은 되지만 요청은 이미 나간다. 누구나 횟수 제한 없이 이 Mac(집 IP)이 `claude.ai`·`chatgpt.com`의 아무 주소나 부르게 할 수 있다. 로그인이 뚫리는 문제는 아니고, 서버가 남의 요청을 대신 보내는 데 쓰이는 문제다.

2026-10-20부터 12-14까지 운영 로그에 들어온 `client_id`는 둘뿐이다: `https://claude.ai/oauth/mcp-oauth-client-metadata`, `https://chatgpt.com/oauth/client.json`.

## 결정

1. **`client_id`는 허용 목록의 URL과 글자 그대로 같을 때만 받는다.** 목록에 없으면 문서를 가져오지 않고 400 오류 화면이다.
2. **설정은 `OAUTH_CLIENT_ID_HOSTS`(호스트 목록)를 없애고 `OAUTH_CLIENT_IDS`(https URL 목록)로 바꾼다.** 기본값은 위 두 URL과 Claude Code의 `https://claude.ai/oauth/claude-code-client-metadata`(로컬 흐름 시험에서 확인한 값, `docs/ops.md` "OAuth")다. 운영 `.env`는 고치지 않는다. https URL이 아닌 값이 있으면 서버가 시작하지 않는다.

## 결과

- 좋은 점
  - 인증 없는 요청이 일으키는 바깥 요청의 대상이 문서 세 개로 줄어든다.
  - 검사가 "목록에 있는가" 하나라 읽기 쉽다(https·포트·사용자 정보·fragment 검사는 목록의 값이 대신한다).
- 나쁜 점·감수할 것
  - Claude나 ChatGPT가 같은 호스트 안에서 문서 주소만 바꿔도 연결이 막힌다(전에는 따라갔다). 새로 연결할 때와 토큰을 갱신할 때 드러난다. 로그의 `허용하지 않는 client_id: …`를 보고 `OAUTH_CLIENT_IDS`에 넣어 다시 띄운다(`docs/ops.md` "OAUTH").
  - 기본값에 없는 클라이언트를 붙일 때는 로그의 값을 `OAUTH_CLIENT_IDS`에 더한다.
  - 목록의 URL로 되풀이해 보내는 요청은 여전히 요청마다 문서를 가져오고 인가 요청 행을 쓴다. 문서 캐시와 속도 제한은 이 결정에 넣지 않았다.

## 검토한 대안

- **호스트 검사를 두고 문서 캐시(실패한 주소 포함)와 Cloudflare 속도 제한만 더하기:** 주소가 바뀌어도 알아서 따라가지만 아무 경로로 나가는 요청이 남고, 속도 제한이 꼭 있어야 한다. 혼자 쓰는 서버라 주소가 바뀌면 한 줄 고치는 쪽을 골랐다(사용자 결정 2026-12-14).
