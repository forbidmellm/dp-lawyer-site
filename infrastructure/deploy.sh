#!/bin/bash
set -Eeuo pipefail
umask 077
cd /opt/podoprigora
exec 9>/run/lock/podoprigora.lock
flock -w 600 9
[[ $# == 1 && $1 =~ ^[0-9a-f]{40}$ ]] || exit 2
source /etc/podoprigora/release.env
[[ $IMAGE_REPO =~ ^ghcr.io/[a-z0-9._-]+/[a-z0-9._-]+$ ]] || exit 2
export COMPOSE_PROJECT_NAME=${COMPOSE_PROJECT_NAME:-podoprigora}
dc() { docker compose "$@"; }
state=/opt/podoprigora/release.env
if [[ -f $state ]]; then
  source "$state"
fi
old=${SITE_IMAGE:-}
previous=${PREVIOUS_IMAGE:-}
volume=${DATA_VOLUME:-${COMPOSE_PROJECT_NAME}_site_data}
next="$IMAGE_REPO:$1"
docker pull "$next"
export SITE_IMAGE="$next" DATA_VOLUME="$volume"
dc pull caddy
dc config --quiet
if [[ -n $old ]]; then
  export SITE_IMAGE="$old"
  docker volume inspect "$volume" >/dev/null
  docker image inspect "$old" >/dev/null
  dc stop app
  trap 'dc up -d --no-build --no-deps app' ERR
  snapshot="${COMPOSE_PROJECT_NAME}_$(date -u +%Y%m%d%H%M%S)_${1:0:8}"
  docker volume create "$snapshot" >/dev/null
  docker run --rm --network none -v "$volume:/source:ro" -v "$snapshot:/data" "$old" sh -ec 'test -s /source/database.db && cp -a /source/. /data/'
  docker run --rm --network none -v "$snapshot:/data" "$old" node -e "const db=require('better-sqlite3')('/data/database.db',{fileMustExist:true});if(db.pragma('integrity_check',{simple:true})!=='ok')process.exit(1)"
fi
rollback() {
  trap - ERR
  if ! dc stop app; then
    echo 'Failed to stop the new application; release state is unchanged' >&2
    exit 1
  fi
  if [[ -n $old ]]; then
    export SITE_IMAGE="$old" DATA_VOLUME="$snapshot"
    if dc up -d --no-build --wait --wait-timeout 90 app && check_public; then
      if ! printf 'SITE_IMAGE=%s\nDATA_VOLUME=%s\nPREVIOUS_IMAGE=%s\nPREVIOUS_VOLUME=%s\n' "$old" "$snapshot" "$previous" "${PREVIOUS_VOLUME:-}" > "$state.tmp" || ! mv -f "$state.tmp" "$state"; then
        echo 'Rollback running but state update failed; manual intervention required' >&2
      fi
    else
      echo 'Rollback failed; release state is unchanged' >&2
    fi
  fi
  exit 1
}
check_public() {
  local attempt
  for attempt in 1 2 3 4 5; do
    if dc exec -T app node -e "const url = new URL(process.env.APP_ORIGIN); fetch('http://caddy/', {headers: {host: url.host}, redirect: 'manual', signal: AbortSignal.timeout(4000)}).then(r => process.exit(r.ok || (url.protocol === 'https:' && [301,302,307,308].includes(r.status) && r.headers.get('location')?.startsWith(url.origin + '/')) ? 0 : 1)).catch(() => process.exit(1))"; then
      return 0
    fi
    sleep 2
  done
  return 1
}
trap rollback ERR
export SITE_IMAGE="$next"
dc run --rm --no-deps -T migrate
dc up -d --no-build --wait --wait-timeout 90 app caddy
check_public
printf 'SITE_IMAGE=%s
DATA_VOLUME=%s
PREVIOUS_IMAGE=%s
PREVIOUS_VOLUME=%s
' "$next" "$volume" "$old" "${snapshot:-}" > "$state.tmp"
mv "$state.tmp" "$state"
trap - ERR
if [[ -n $previous && $previous != "$old" && $previous != "$next" ]]; then
  docker image rm "$previous" || echo 'Previous image retained' >&2
fi
