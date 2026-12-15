#!/usr/bin/env bash
# 검사(테스트 포함)와 빌드를 거친 코드를 새 릴리스 디렉터리에 배포하고, DB 마이그레이션을 적용한 뒤 current를 바꾼다.
# 상시 실행 서버와 (등록했다면) Claude Desktop의 stdio 서버는 current를 띄우므로, 개발 중인 작업 트리를 고쳐도 도구가 깨지지 않는다.
# 상시 실행 MCP HTTP 서버(LaunchAgent, ops/install.sh)가 등록돼 있으면 current를 바꾼 뒤 다시 띄운다.
# 실행 중인 릴리스의 파일을 덮어쓰지 않도록 릴리스마다 디렉터리를 따로 만든다. 최근 3개만 남긴다.
#   ~/.growth-assistant/app/releases/<시각>/{package.json, package-lock.json, node_modules, apps/server/{dist, package.json},
#                                           packages/game-core/{dist, scenarios, package.json}, dist -> apps/server/dist}
#   ~/.growth-assistant/app/current -> releases/<시각>
#   ~/.growth-assistant/app/node -> 배포에 쓴 node (Claude Desktop 설정이 가리키는 고정 경로)
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
source "$PROJECT_DIR/ops/common.sh"
KEEP_RELEASES=3

cd "$PROJECT_DIR"
[[ -f .env ]] || { echo ".env가 없다. cp .env.example .env 후 값을 채운다." >&2; exit 1; }
want="v$(tr -d '[:space:]' < .nvmrc)"
[[ "$(node --version)" == "$want" ]] || { echo "node $(node --version)로는 배포하지 않는다. .nvmrc의 $want로 바꾼다 (nvm install)." >&2; exit 1; }
npm ci --no-audit --no-fund
npm run check   # 타입 검사, 린트, 형식, 테스트 (DB 테스트에 Docker가 필요하다)
npm run build

release="$APP_DIR/releases/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$release/apps/server" "$release/packages/game-core"
# lockfile은 워크스페이스 루트에 하나뿐이라 루트 package.json과 서버 package.json을 함께 두고, 서버 워크스페이스의 운영 의존성만 깐다.
# 서버가 import하는 워크스페이스 패키지 game-core는 빌드 산출물(dist)과 시나리오만 두고 npm이 node_modules에 링크한다 (ADR-0048).
cp package.json package-lock.json "$release/"
cp -R apps/server/dist apps/server/package.json "$release/apps/server/"
cp -R packages/game-core/dist packages/game-core/scenarios packages/game-core/package.json "$release/packages/game-core/"
(cd "$release" && npm ci --workspace apps/server --omit=dev --ignore-scripts --no-audit --no-fund)
# LaunchAgent(plist)와 Desktop 설정이 가리키는 current/dist 경로를 그대로 둔다. node는 링크의 실제 경로로 모듈을 찾는다.
ln -s apps/server/dist "$release/dist"

# MCP 서버는 시작할 때 마이그레이션하지 않으므로 current를 바꾸기 전에 적용한다.
GROWTH_ENV_FILE="$PROJECT_DIR/.env" node "$release/dist/migrate.js"
# 시드 개념(dist/core/knowledge/seed/*.yaml)을 반영한다. 여러 번 돌려도 결과가 같다.
GROWTH_ENV_FILE="$PROJECT_DIR/.env" node "$release/dist/seed.js"

ln -sfn "$release" "$APP_DIR/current"
# Desktop은 셸을 거치지 않아 nvm의 PATH를 모른다. 버전이 바뀌어도 설정을 다시 넣지 않도록 고정 경로의 링크를 바꾼다.
ln -sfn "$(command -v node)" "$APP_DIR/node"
echo "배포함: $release (node $want)"

# 상시 실행 서버는 링크를 시작할 때만 따라가므로 다시 띄운다(-k: 떠 있는 것을 끄고 띄운다). 등록하지 않았으면 건너뛴다.
if agent_loaded; then
    launchctl kickstart -k "$AGENT_TARGET"
    echo "상시 실행 서버를 새 릴리스로 다시 띄웠다: $AGENT_LABEL"
fi

# 오래된 릴리스를 지운다 (current는 항상 가장 최근 것이다).
ls -1d "$APP_DIR"/releases/*/ | sort -r | tail -n +$((KEEP_RELEASES + 1)) | while read -r old; do
    rm -rf "$old"
done

echo "Claude Desktop에 로컬 stdio 서버를 등록해 쓴다면 Desktop을 다시 시작해야 새 릴리스를 띄운다."
