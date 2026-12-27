#!/usr/bin/env bash
set -Eeuo pipefail

# Run inside an isolated container with Docker CLI, socket, and repo at /repo.
# Set TEST_APP_IMAGE to the locally built runtime image before running.
# Only the explicitly generated Compose project and image tag are removed.
: "${TEST_APP_IMAGE:?Set TEST_APP_IMAGE to a locally built application image}"
project="deploytest$(tr -d '-' < /proc/sys/kernel/random/uuid)"
[[ "$project" =~ ^deploytest[0-9a-f]{32}$ ]]
export COMPOSE_PROJECT_NAME="$project"
sha=1111111111111111111111111111111111111111
second_sha=2222222222222222222222222222222222222222
failure_sha=3333333333333333333333333333333333333333
health_sha=4444444444444444444444444444444444444444
recovery_sha=5555555555555555555555555555555555555555
repo="ghcr.io/testowner/$project"
export TEST_IMAGE="$repo:$sha"
first_image="$TEST_IMAGE"
second_image="$repo:$second_sha"
failure_image="$repo:$failure_sha"
health_image="$repo:$health_sha"
recovery_image="$repo:$recovery_sha"
export REAL_DOCKER
REAL_DOCKER=$(command -v docker)
mkdir -p /opt/podoprigora /etc/podoprigora /tmp/deploy-test-bin
cp /repo/infrastructure/deploy.sh /opt/podoprigora/deploy.sh
cat > /opt/podoprigora/compose.yml <<'YAML'
services:
  app:
    image: ${SITE_IMAGE}
    environment:
      DATABASE_PATH: /data/database.db
      APP_ORIGIN: http://localhost
      NUXT_PUBLIC_SITE_URL: http://localhost
    volumes:
      - site_data:/data
  migrate:
    image: ${SITE_IMAGE}
    profiles: [operations]
    environment:
      DATABASE_PATH: /data/database.db
    volumes:
      - site_data:/data
    command: ['node', 'scripts/migrate.mjs']
  caddy:
    image: caddy:2.10.2
    command: ['caddy', 'reverse-proxy', '--from', ':80', '--to', 'app:3000']
    depends_on:
      - app
volumes:
  site_data:
    name: ${DATA_VOLUME:-${COMPOSE_PROJECT_NAME}_site_data}
YAML
printf 'IMAGE_REPO=%s\n' "$repo" > /etc/podoprigora/release.env
cat > /tmp/deploy-test-bin/docker <<'WRAPPER'
#!/usr/bin/env bash
set -euo pipefail
# A locally tagged image stands in for a registry download. All other Docker
# operations, including Compose and containers, use the actual Docker daemon.
if [[ ${1:-} == pull && ${2:-} == "$TEST_IMAGE" ]]; then
  exec "$REAL_DOCKER" image inspect "$TEST_IMAGE" >/dev/null
fi
exec "$REAL_DOCKER" "$@"
WRAPPER
chmod 755 /tmp/deploy-test-bin/docker
export PATH="/tmp/deploy-test-bin:$PATH"
cleanup() {
  local status=$?
  set +e
  if [[ "$COMPOSE_PROJECT_NAME" =~ ^deploytest[0-9a-f]{32}$ ]]; then
    export SITE_IMAGE="$TEST_IMAGE" DATA_VOLUME="${DATA_VOLUME:-${COMPOSE_PROJECT_NAME}_site_data}"
    if (( status != 0 )); then
      echo "Integration test failed (exit $status). Compose status and logs:" >&2
      docker compose -f /opt/podoprigora/compose.yml ps -a >&2
      docker compose -f /opt/podoprigora/compose.yml logs --no-color --tail 150 >&2
      docker ps -a --filter "label=com.docker.compose.project=$COMPOSE_PROJECT_NAME" >&2
    fi
    docker compose -f /opt/podoprigora/compose.yml down --volumes --remove-orphans || status=1
    docker rm -f "${project}_image_guard" >/dev/null 2>&1 || true
    docker volume rm "${project}_manual" >/dev/null 2>&1 || true
    while IFS= read -r candidate; do
      if [[ "$candidate" == "${project}_site_data" || "$candidate" =~ ^${project}_[0-9]{14}_[0-9a-f]{8}$ ]]; then
        docker volume rm "$candidate" || status=1
      fi
    done < <(docker volume ls -q --filter "name=$project")
    for candidate in "$first_image" "$second_image" "$failure_image" "$health_image" "$recovery_image"; do
      if docker image inspect "$candidate" >/dev/null 2>&1; then
        docker image rm "$candidate" >/dev/null || status=1
      fi
    done
  fi
  trap - EXIT
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
"$REAL_DOCKER" image tag "$TEST_APP_IMAGE" "$TEST_IMAGE"
bash /opt/podoprigora/deploy.sh "$sha"
cd /opt/podoprigora
[[ -f release.env ]]
# shellcheck disable=SC1091
set -a
source release.env
set +a
[[ "$SITE_IMAGE" == "$TEST_IMAGE" ]]
[[ "$DATA_VOLUME" == "${project}_site_data" ]]
[[ -z "$PREVIOUS_IMAGE" && -z "$PREVIOUS_VOLUME" ]]
container=$(docker compose ps -q app)
[[ -n "$container" ]]
[[ $(docker inspect -f '{{.State.Running}} {{.State.Health.Status}}' "$container") == 'true healthy' ]]
docker compose exec -T app node -e "const fs=require('node:fs');const D=require('better-sqlite3');if(!fs.existsSync('/data/database.db'))process.exit(1);const db=new D('/data/database.db',{readonly:true,fileMustExist:true});if(db.pragma('integrity_check',{simple:true})!=='ok')process.exit(1);if(!db.prepare(\"select 1 from sqlite_master where type='table' and name='practice_areas'\").get())process.exit(1);db.close()"
echo "PASS first deployment: running, healthy, SQLite and release.env verified"
docker compose exec -T -e ADMIN_USERNAME=integration-admin -e ADMIN_PASSWORD=integration-password-1 app node scripts/create-admin.mjs
docker compose exec -T app node --input-type=module < /repo/tests/integration/admin-http.mjs

# Store representative database and media content through the running app.
docker compose exec -T app node -e "const fs=require('node:fs');const D=require('better-sqlite3');const db=new D('/data/database.db');db.prepare('insert into app_metadata (key,value) values (?,?)').run('integration-update','preserved-value');fs.mkdirSync('/data/uploads',{recursive:true});fs.writeFileSync('/data/uploads/integration-test.webp','preserved-image');db.prepare('insert into media_files (id,filename,size,created_at) values (?,?,?,?)').run('integration-id','integration-test.webp',15,'2026-01-01');db.close()"

# A distinct image ID ensures Compose really recreates the application.
mkdir -p /tmp/deploy-test-image
printf 'FROM %s\nLABEL integration.release=second\n' "$first_image" > /tmp/deploy-test-image/Dockerfile
docker build -t "$second_image" /tmp/deploy-test-image
first_container="$container"
export TEST_IMAGE="$second_image"
bash /opt/podoprigora/deploy.sh "$second_sha"
set -a
source release.env
set +a
[[ "$SITE_IMAGE" == "$second_image" ]]
[[ "$DATA_VOLUME" == "${project}_site_data" ]]
[[ "$PREVIOUS_IMAGE" == "$first_image" ]]
[[ "$PREVIOUS_VOLUME" =~ ^${project}_[0-9]{14}_[0-9a-f]{8}$ ]]
docker volume inspect "$PREVIOUS_VOLUME" >/dev/null
[[ $(docker volume inspect -f '{{ index .Labels "ru.podoprigora.snapshot" }}' "$PREVIOUS_VOLUME") == "$project" ]]
old_snapshot="$PREVIOUS_VOLUME"
docker volume create "${project}_manual" >/dev/null
docker create --name "${project}_image_guard" "$first_image" >/dev/null
container=$(docker compose ps -q app)
[[ -n "$container" && "$container" != "$first_container" ]]
[[ $(docker inspect -f '{{.State.Running}} {{.State.Health.Status}}' "$container") == 'true healthy' ]]
[[ $(docker inspect -f '{{.Image}}' "$container") == $(docker image inspect -f '{{.Id}}' "$second_image") ]]
docker compose exec -T app node -e "const fs=require('node:fs');const D=require('better-sqlite3');const db=new D('/data/database.db',{readonly:true,fileMustExist:true});const row=db.prepare('select value from app_metadata where key=?').get('integration-update');const media=db.prepare('select filename,size from media_files where id=?').get('integration-id');if(row?.value!=='preserved-value'||media?.filename!=='integration-test.webp'||media?.size!==15||fs.readFileSync('/data/uploads/integration-test.webp','utf8')!=='preserved-image'||db.pragma('integrity_check',{simple:true})!=='ok')process.exit(1);db.close()"
echo "PASS successful update: new image, healthy container, SQLite and uploads preserved"

# The failing migration changes both database and file before returning failure.
cat > /tmp/deploy-test-image/migrate.mjs <<'MIGRATION'
import { writeFileSync } from 'node:fs'
import Database from 'better-sqlite3'
const db = new Database('/data/database.db')
db.prepare('update app_metadata set value = ? where key = ?').run('damaged-value', 'integration-update')
db.close()
writeFileSync('/data/uploads/integration-test.webp', 'damaged-image')
process.exit(1)
MIGRATION
printf 'FROM %s\nUSER root\nCOPY migrate.mjs /app/scripts/migrate.mjs\nUSER node\n' "$second_image" > /tmp/deploy-test-image/Dockerfile
docker build -t "$failure_image" /tmp/deploy-test-image
export TEST_IMAGE="$failure_image"
if bash /opt/podoprigora/deploy.sh "$failure_sha"; then
  echo 'Expected migration failure' >&2
  exit 1
fi
docker volume inspect "$old_snapshot" >/dev/null
docker volume inspect "${project}_manual" >/dev/null

# Confirm the injected migration did run and changed the original volume.
docker run --rm --network none -v "${project}_site_data:/data" "$second_image" node -e "const fs=require('node:fs');const D=require('better-sqlite3');const db=new D('/data/database.db',{readonly:true});if(db.prepare('select value from app_metadata where key=?').get('integration-update')?.value!=='damaged-value'||fs.readFileSync('/data/uploads/integration-test.webp','utf8')!=='damaged-image')process.exit(1);db.close()"

set -a
source release.env
set +a
[[ "$SITE_IMAGE" == "$second_image" ]]
[[ "$DATA_VOLUME" =~ ^${project}_[0-9]{14}_[0-9a-f]{8}$ ]]
[[ "$PREVIOUS_IMAGE" == "$first_image" ]]
container=$(docker compose ps -q app)
[[ -n "$container" ]]
[[ $(docker inspect -f '{{.State.Running}} {{.State.Health.Status}}' "$container") == 'true healthy' ]]
[[ $(docker inspect -f '{{.Image}}' "$container") == $(docker image inspect -f '{{.Id}}' "$second_image") ]]
[[ $(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Name}}{{end}}{{end}}' "$container") == "$DATA_VOLUME" ]]
docker compose exec -T app node -e "const fs=require('node:fs');const D=require('better-sqlite3');const db=new D('/data/database.db',{readonly:true,fileMustExist:true});const row=db.prepare('select value from app_metadata where key=?').get('integration-update');const media=db.prepare('select filename,size from media_files where id=?').get('integration-id');if(row?.value!=='preserved-value'||media?.filename!=='integration-test.webp'||media?.size!==15||fs.readFileSync('/data/uploads/integration-test.webp','utf8')!=='preserved-image'||db.pragma('integrity_check',{simple:true})!=='ok')process.exit(1);db.close()"
echo "PASS failed migration: previous image, SQLite, uploads and release.env restored"

# The migration completes and changes data, but the new image never becomes healthy.
cat > /tmp/deploy-test-image/migrate.mjs <<'MIGRATION'
import './migrate-original.mjs'
import { writeFileSync } from 'node:fs'
import Database from 'better-sqlite3'
const db = new Database('/data/database.db')
db.prepare('update app_metadata set value = ? where key = ?').run('health-migration-value', 'integration-update')
db.close()
writeFileSync('/data/uploads/integration-test.webp', 'health-migration-image')
console.log('PASS health scenario migration completed')
MIGRATION
printf 'FROM %s\nUSER root\nRUN cp /app/scripts/migrate.mjs /app/scripts/migrate-original.mjs\nCOPY migrate.mjs /app/scripts/migrate.mjs\nHEALTHCHECK --interval=1s --timeout=1s --start-period=0s --retries=1 CMD exit 1\nUSER node\n' "$second_image" > /tmp/deploy-test-image/Dockerfile
docker build -t "$health_image" /tmp/deploy-test-image
before_health_volume="$DATA_VOLUME"
export TEST_IMAGE="$health_image"
if bash /opt/podoprigora/deploy.sh "$health_sha"; then
  echo 'Expected healthcheck failure' >&2
  exit 1
fi
docker volume inspect "$old_snapshot" >/dev/null
docker run --rm --network none -v "$before_health_volume:/data" "$second_image" node -e "const fs=require('node:fs');const D=require('better-sqlite3');const db=new D('/data/database.db',{readonly:true});if(db.prepare('select value from app_metadata where key=?').get('integration-update')?.value!=='health-migration-value'||fs.readFileSync('/data/uploads/integration-test.webp','utf8')!=='health-migration-image')process.exit(1);db.close()"
set -a
source release.env
set +a
[[ "$SITE_IMAGE" == "$second_image" && "$DATA_VOLUME" != "$before_health_volume" ]]
container=$(docker compose ps -q app)
[[ $(docker inspect -f '{{.State.Running}} {{.State.Health.Status}}' "$container") == 'true healthy' ]]
[[ $(docker inspect -f '{{.Image}}' "$container") == $(docker image inspect -f '{{.Id}}' "$second_image") ]]
[[ $(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Name}}{{end}}{{end}}' "$container") == "$DATA_VOLUME" ]]
docker compose exec -T app node -e "const fs=require('node:fs');const D=require('better-sqlite3');const db=new D('/data/database.db',{readonly:true});if(db.prepare('select value from app_metadata where key=?').get('integration-update')?.value!=='preserved-value'||fs.readFileSync('/data/uploads/integration-test.webp','utf8')!=='preserved-image'||db.pragma('integrity_check',{simple:true})!=='ok')process.exit(1);db.close()"
echo 'PASS failed healthcheck: previous image, SQLite, uploads and release.env restored'

printf 'FROM %s\nLABEL integration.release=recovery\n' "$second_image" > /tmp/deploy-test-image/Dockerfile
docker build -t "$recovery_image" /tmp/deploy-test-image
export TEST_IMAGE="$recovery_image"
bash /opt/podoprigora/deploy.sh "$recovery_sha"
set -a
source release.env
set +a
[[ "$SITE_IMAGE" == "$recovery_image" && "$PREVIOUS_IMAGE" == "$second_image" ]]
docker volume inspect "$DATA_VOLUME" "$PREVIOUS_VOLUME" "${project}_manual" >/dev/null
if docker volume inspect "$old_snapshot" >/dev/null 2>&1; then
  echo 'Obsolete labeled rollback snapshot was not removed' >&2
  exit 1
fi
docker image inspect "$first_image" >/dev/null
container=$(docker compose ps -q app)
[[ $(docker inspect -f '{{.State.Running}} {{.State.Health.Status}}' "$container") == 'true healthy' ]]
[[ $(docker inspect -f '{{.Image}}' "$container") == $(docker image inspect -f '{{.Id}}' "$recovery_image") ]]
[[ $(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Name}}{{end}}{{end}}' "$container") == "$DATA_VOLUME" ]]
docker compose exec -T app node -e "const fs=require('node:fs');const D=require('better-sqlite3');const db=new D('/data/database.db',{readonly:true});if(db.prepare('select value from app_metadata where key=?').get('integration-update')?.value!=='preserved-value'||fs.readFileSync('/data/uploads/integration-test.webp','utf8')!=='preserved-image')process.exit(1);db.close()"
echo 'PASS deployment after rollback: new image and restored data retained'
