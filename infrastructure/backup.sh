#!/bin/sh
set -eu
cd /opt/podoprigora
umask 077
exec 9>/run/lock/podoprigora.lock
flock -w 600 9
export COMPOSE_PROJECT_NAME=podoprigora
. ./release.env
set -a
. /etc/podoprigora/backup.env
set +a
: "${RESTIC_REPOSITORY:?}" "${RESTIC_PASSWORD_FILE:?}"
case "$RESTIC_REPOSITORY" in
  sftp:*|s3:https://*|rest:https://*) ;;
  *) exit 2 ;;
esac
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
chown 1000:1000 "$stage"
docker compose run --rm --no-deps -T -v "$stage:/snapshot" app node scripts/backup.mjs create /data /snapshot/site
cd "$stage"
restic backup --tag dp-lawyer site
restic forget --tag dp-lawyer --group-by host,tags --keep-daily 7 --keep-weekly 4 --keep-monthly 3 --prune
