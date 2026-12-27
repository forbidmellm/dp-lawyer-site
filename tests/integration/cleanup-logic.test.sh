#!/usr/bin/env bash
set -Eeuo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
cat > "$stage/docker" <<'DOCKER'
#!/usr/bin/env bash
set -eu
printf '%s\n' "$*" >> "$CALLS"
case "$1 $2" in
  'volume inspect') printf '%s\n' "${TEST_LABEL:-}" ;;
  'volume rm') [[ ${FAIL_REMOVE:-0} == 0 ]] ;;
  'ps -aq') printf '%s' "${TEST_USERS:-}" ;;
  'image rm') [[ ${FAIL_REMOVE:-0} == 0 ]] ;;
  *) exit 2 ;;
esac
DOCKER
chmod +x "$stage/docker"
export PATH="$stage:$PATH" CALLS="$stage/calls"
export COMPOSE_PROJECT_NAME=project IMAGE_REPO=ghcr.io/test/site
export volume=project_site_data snapshot=project_20261226132924_aaaaaaaa
export previous_volume=project_20261226132923_bbbbbbbb
export old="$IMAGE_REPO:1111111111111111111111111111111111111111"
export next="$IMAGE_REPO:2222222222222222222222222222222222222222"
export previous="$IMAGE_REPO:3333333333333333333333333333333333333333"
sed -n '/^# Only the previously recorded rollback snapshot/,$p' "$root/infrastructure/deploy.sh" > "$stage/cleanup.sh"
[[ -s "$stage/cleanup.sh" ]]
run_cleanup() { : > "$CALLS"; bash -e "$stage/cleanup.sh"; }
export TEST_LABEL=project TEST_USERS=''
run_cleanup
grep -Fxq "volume rm $previous_volume" "$CALLS"
grep -Fxq "image rm $previous" "$CALLS"
export TEST_LABEL=''
run_cleanup
! grep -q '^volume rm ' "$CALLS"
export TEST_LABEL=project TEST_USERS=stopped-container
run_cleanup
! grep -q '^image rm ' "$CALLS"
export previous_volume="$volume" TEST_USERS=''
run_cleanup
! grep -q '^volume rm ' "$CALLS"
export previous_volume="$snapshot"
run_cleanup
! grep -q '^volume rm ' "$CALLS"
export previous_volume=project_restore_123
run_cleanup
! grep -q '^volume rm ' "$CALLS"
export previous_volume=project_20261226132923_bbbbbbbb FAIL_REMOVE=1
run_cleanup
echo 'PASS cleanup guards and nonfatal removal errors'
