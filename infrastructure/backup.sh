#!/bin/bash
set -euo pipefail
umask 077
cd /opt/podoprigora
exec 9>/run/lock/podoprigora.lock
flock -w 600 9
export COMPOSE_PROJECT_NAME=podoprigora
set -a
. ./release.env
set +a
: "${SITE_IMAGE:?}" "${DATA_VOLUME:?}"
docker volume inspect "$DATA_VOLUME" >/dev/null
config=/etc/podoprigora/backup.env
[[ $(stat -c '%u:%a' "$config") == 0:600 && ! -L $config ]] || exit 2
. "$config"
: "${BACKUP_TOKEN:?}" "${AGE_RECIPIENT:?}"
[[ $AGE_RECIPIENT =~ ^age1[a-z0-9]{58}$ ]] || exit 2
repo=forbidmellm/dp-lawyer-backups
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
trap 'exit 1' HUP INT TERM
mkdir "$stage/snapshot"
chown 1000:1000 "$stage/snapshot"
docker compose run --rm --no-deps -T -v "$stage/snapshot:/snapshot" app node scripts/backup.mjs create /data /snapshot/site
cd "$stage"
tag="dp-lawyer-$(date -u +%Y%m%dT%H%M%SZ)"
file="$tag.tar.gz.age"
tar -C snapshot -czf - site | age -r "$AGE_RECIPIENT" -o "$file"
rm -rf -- "$stage/snapshot"
size=$(stat -c %s "$file")
(( size > 0 && size < 2147483648 )) || exit 3
digest=$(sha256sum "$file" | cut -d' ' -f1)
export GH_CONFIG_DIR="$stage/gh" GH_PROMPT_DISABLED=1 GH_HOST=github.com
github() { GH_TOKEN="$BACKUP_TOKEN" gh "$@"; }
api="repos/$repo/releases"
[[ $(github api "repos/$repo" --jq '.private') == true ]] || exit 4
github release create "$tag" "$file" -R "$repo" --title "$tag" --notes "SHA256: $digest" --draft
github api --paginate "$api?per_page=100" | jq -se --arg tag "$tag" 'add | map(select(.tag_name == $tag and .draft)) | select(length == 1) | .[0]' > release.json
release=$(jq -er '.id | numbers' release.json)
asset=$(jq -er --arg file "$file" --argjson size "$size" '
  select((.assets | length) == 1) | .assets[0] |
  select(.name == $file and .state == "uploaded" and .size == $size) | .id | numbers
' release.json)
received=$(github api -H 'Accept: application/octet-stream' "$api/assets/$asset" | sha256sum | cut -d' ' -f1)
[[ $received == "$digest" ]] || exit 5
github api -X PATCH "$api/$release" -F draft=false -f make_latest=false > published.json
jq -e --arg tag "$tag" --argjson asset "$asset" '.tag_name == $tag and .draft == false and .assets[0].id == $asset and .assets[0].state == "uploaded"' published.json >/dev/null
echo "Verified $tag SHA256: $digest"
github api --paginate "$api?per_page=100" | jq -s -r '
  add[] | select(.draft == false and .prerelease == false) |
  select(.tag_name | test("^dp-lawyer-[0-9]{8}T[0-9]{6}Z$")) |
  select(.name == .tag_name and (.assets | length) == 1 and
    .assets[0].name == (.tag_name + ".tar.gz.age") and .assets[0].state == "uploaded")
  | .tag_name
' > tags
grep -Fxq "$tag" tags
LC_ALL=C sort -ru tags > sorted
declare -A days=() weeks=() months=()
while read -r entry; do
  stamp=${entry#dp-lawyer-}
  day=${stamp:0:8}
  week=$(date -u -d "$day" +%G-%V)
  month=${day:0:6}
  keep=0
  if [[ ! -v days[$day] && ${#days[@]} -lt 7 ]]; then days[$day]=1; keep=1; fi
  if [[ ! -v weeks[$week] && ${#weeks[@]} -lt 4 ]]; then weeks[$week]=1; keep=1; fi
  if [[ ! -v months[$month] && ${#months[@]} -lt 3 ]]; then months[$month]=1; keep=1; fi
  if [[ $keep == 0 && $entry != "$tag" ]]; then
    github release delete "$entry" --cleanup-tag --yes -R "$repo"
  fi
done < sorted
