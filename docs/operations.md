# Резервирование и эксплуатация

Копия содержит базу, включая обращения и хэши паролей, и зарегистрированные изображения. Доступ к ней должен быть ограничен; храните зашифрованные копии вне сервера, с независимой ротацией и периодической проверкой восстановления. Пока внешнее хранилище и расписание не настроены, автоматической защиты от потери диска нет.

Для локальной установки из корня проекта укажите существующий каталог данных и абсолютный путь к новому каталогу копии (его родитель должен существовать):

```powershell
node scripts/backup.mjs create D:\site-data D:\backups\backup-2026-12-12
node scripts/backup.mjs restore D:\backups\backup-2026-12-12 D:\recovery\restore-2026-12-12
```

Скрипт использует согласованный снимок работающей SQLite, проверяет целостность базы, размеры и контрольные суммы файлов. Восстановление не перезаписывает существующий каталог. При сбое ввода-вывода может остаться неполный новый каталог: он не является готовой копией; после проверки его можно удалить вручную. Копия считается завершённой только при успешном завершении команды и наличии `manifest.json`. Не изменяйте файлы копии во время восстановления. Если в будущем появится удаление медиа, его необходимо синхронизировать с резервированием.

Для контейнера скрипт запускается в образе от пользователя node; источник `/data`, а каталог назначения необходимо заранее отдельно смонтировать с правами записи. Проверку восстановления выполняйте в изолированное место, не подключённое к работающему приложению.

Перед обновлением сохраните копию, проверьте восстановление и сохраните номер текущего образа. Применяйте миграции по инструкции README, затем запускайте новый образ и проверяйте страницы, авторизацию и журналы. При ошибке остановите приложение и восстановите проверенную копию в отдельный каталог; только затем переключите том и вернитесь к предыдущему образу. Не рассчитывайте, что старая версия сможет читать новую схему базы без восстановления.
## VPS podoprigora-prod-01, Debian 13

Выполняйте после согласования выпуска. PR и main проходят quality → сборка на GitHub → только push main публикует GHCR с тегом SHA и вызывает production по SSH. VPS запускает один Nitro и Caddy. Публичные порты 80/TCP и 443/TCP+UDP принадлежат Caddy. Сохраните 22/TCP для SSH. Проверьте docker ps и внешнюю доступность портов, Docker может обходить UFW. Не публикуйте 3000.

### Первичная подготовка

Локально в PowerShell из корня проекта создайте отдельный ключ с пустой парольной фразой. Приватный файл храните вне Git.

```powershell
ssh-keygen -t ed25519 -f "$env:TEMP/podoprigora-ci" -C github-actions
scp "$env:TEMP/podoprigora-ci.pub" compose.yml podovps:/tmp/
scp -r infrastructure podovps:/tmp/
ssh podovps
```

На VPS под admin проверьте сервер и сверьте отпечаток через консоль провайдера.

```bash
hostname
sudo docker compose version
sudo ufw status
sudo ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
sudo cat /etc/ssh/ssh_host_ed25519_key.pub
sudo -i
umask 077
apt-get update
apt-get install -y age gh jq cron sudo util-linux
install -d -m 700 /etc/podoprigora
install -d -m 755 /opt/podoprigora/infrastructure
cd /opt/podoprigora
install -m 644 /tmp/compose.yml .
install -m 644 /tmp/infrastructure/Caddyfile infrastructure/
install -m 755 /tmp/infrastructure/*.sh infrastructure/
read -rp 'Публичный IPv4: ' ip
printf 'APP_ORIGIN=http://%s\nSITE_ADDRESS=:80\n' "$ip" > .env
read -rp 'GHCR owner/repo в нижнем регистре: ' repo
printf 'IMAGE_REPO=ghcr.io/%s\n' "$repo" > /etc/podoprigora/release.env
useradd -m -s /bin/bash deploy
install -d -m 755 /etc/ssh/authorized_keys
printf 'restrict,command="/opt/podoprigora/infrastructure/ssh-deploy.sh" %s\n' "$(cat /tmp/podoprigora-ci.pub)" > /etc/ssh/authorized_keys/deploy
chmod 644 /etc/ssh/authorized_keys/deploy
printf 'Match User deploy\n    AuthorizedKeysFile /etc/ssh/authorized_keys/deploy\n    DisableForwarding yes\n    PermitTTY no\n    ForceCommand /opt/podoprigora/infrastructure/ssh-deploy.sh\nMatch all\n' > /etc/ssh/sshd_config.d/60-podoprigora.conf
printf 'deploy ALL=(root) NOPASSWD: /opt/podoprigora/infrastructure/deploy.sh *\n' > /etc/sudoers.d/podoprigora
visudo -cf /etc/sudoers.d/podoprigora && sshd -t && systemctl reload ssh
docker compose config --quiet
```

Если есть AllowUsers, добавьте deploy к действующему списку. Пользователь deploy без группы docker и без записи в /opt. Скрипт root принимает только SHA из 40 hex и фиксированный репозиторий. Ключ допускает повторный выпуск любого доступного SHA этого пакета. Ограничьте запись в пакет и main, защитите workflow и production. Изменения Compose и скриптов устанавливает admin после проверки до выпуска соответствующей версии.

Для приватного пакета в сеансе sudo -i:

```bash
read -rp 'GitHub login: ' login
read -rsp 'PAT classic read:packages: ' token
printf '%s' "$token" | docker login ghcr.io -u "$login" --password-stdin
unset token
chmod 600 /root/.docker/config.json
```

В GitHub Environment production разрешите только main. Variable DEPLOY_HOST — публичный IP без схемы. Secrets DEPLOY_KEY — полный приватный ключ podoprigora-ci, DEPLOY_KNOWN_HOSTS — одна строка IP, пробел, ssh-ed25519 и открытая часть ключа хоста из проверенного вывода. GITHUB_TOKEN выдаётся автоматически для записи пакета. Разрешите Actions доступ к пакету. В ruleset main требуйте PR и успешный job quality. До подтверждения запуска удерживайте выпуск через required reviewers или отложите push main.

### Первый запуск и обновления

После согласования отправьте проверенный коммит в main и проверьте Actions. Чистая установка создаёт пустой том. Для существующей базы остановите старое приложение, сохраните копию и перенесите содержимое data вместе с WAL и uploads в podoprigora_site_data с владельцем 1000:1000. Перед первым выпуском с данными обязательно сохраните независимую копию, автоматический откат доступен со второго выпуска.

Ручной выпуск под root использует тот же сценарий, что CI:

```bash
cd /opt/podoprigora
export COMPOSE_PROJECT_NAME=podoprigora
read -rp 'SHA из успешного main: ' sha
./infrastructure/deploy.sh "$sha"
set -a
. ./release.env
set +a
docker compose ps
docker compose logs --tail 60 app caddy
docker stats --no-stream
df -h
curl -I http://127.0.0.1/
curl -I http://127.0.0.1/admin
```

Ожидаются 200 и 403. HTTP доступен всем, используйте только согласованный публичный контент. Для домена направьте A и при наличии IPv6 AAAA на VPS. В .env задайте SITE_ADDRESS равным имени домена и APP_ORIGIN равным https:// с этим именем без конечного слеша. Выполните docker compose up -d --force-recreate --wait app caddy с экспортированным состоянием. Caddy получает сертификат автоматически. После проверки HTTPS создайте администратора по README.

При ошибке миграции или запуска скрипт останавливает новую версию и подключает сохранённый том к предыдущему образу. После первого неудачного выпуска проверьте том вручную. При обрыве питания проверьте docker volume ls и журналы перед повтором. Ручной откат возвращает данные на момент снимка. Остановите автоматические выпуски на время ремонта.

```bash
cd /opt/podoprigora
export COMPOSE_PROJECT_NAME=podoprigora
. ./release.env
docker volume inspect "${PREVIOUS_VOLUME:?}"
docker image inspect "${PREVIOUS_IMAGE:?}"
docker compose stop app
cp release.env release.before-rollback
printf 'SITE_IMAGE=%s\nDATA_VOLUME=%s\n' "$PREVIOUS_IMAGE" "$PREVIOUS_VOLUME" > release.env
set -a
. ./release.env
set +a
docker compose up -d --no-build --wait app
```

После приёмки удаляйте только проверенные неиспользуемые старые тома снимков по индивидуальному имени через docker volume rm, сверив release.env, release.before-rollback и docker inspect. Не используйте down -v. Контролируйте свободное место перед каждым выпуском.

### Внешнее резервирование и восстановление

Репозиторий `forbidmellm/dp-lawyer-backups` должен быть приватным и иметь хотя бы один коммит в основной ветке (при необходимости создайте README через GitHub). Отключите Actions в репозитории копий. Используйте отдельный fine-grained PAT с Resource owner forbidmellm, Only select repositories → dp-lawyer-backups, Contents: Read and write и автоматическим Metadata: Read. Доступ нужен для создания, скачивания и удаления релизов и тегов. Проверьте срок действия PAT. Ключ SSH деплоя и токен GHCR для резервирования не используются.

#### Windows, PowerShell

Для Debian 13 с age 1.2.1 нужен обычный получатель X25519 вида age1 и ещё 58 символов. Используем совместимый генератор 1.2.1. Не используйте гибридный age1pq с этой версией сервера. Выполняйте вне проекта в защищённом локальном каталоге. Сохраните вторую копию закрытого ключа на отдельном зашифрованном носителе. Приватный ключ не передавайте на VPS, GitHub или в CI.

```powershell
$vault = Join-Path $env:LOCALAPPDATA 'PodoprigoraBackup'
New-Item -ItemType Directory -Force $vault | Out-Null
icacls $vault /inheritance:r /grant:r "$([System.Security.Principal.WindowsIdentity]::GetCurrent().Name):(OI)(CI)F"
$zip = Join-Path $vault 'age.zip'
Invoke-WebRequest https://github.com/FiloSottile/age/releases/download/v1.2.1/age-v1.2.1-windows-amd64.zip -OutFile $zip
Expand-Archive $zip -DestinationPath $vault -Force
$keygen = Join-Path $vault 'age/age-keygen.exe'
$age = Join-Path $vault 'age/age.exe'
& $age --version
$key = Join-Path $vault 'lawyer.agekey'
& $keygen -o $key
$recipient = & $keygen -y $key
if ($recipient -cnotmatch '^age1[a-z0-9]{58}$') { throw 'Проверьте тип ключа' }
$recipient
scp infrastructure/backup.sh infrastructure/dp-lawyer-backup podovps:/tmp/
ssh podovps
```

Повторно используйте сохранённый ключ через -y. Генерация новой пары не позволит читать прежние копии. Для обновления уже установленного сервера достаточно двух файлов из команды scp. При первоначальной подготовке ставьте cron только после проверки восстановления.

#### Debian 13, настройка под root

```bash
sudo -i
set -eu
umask 077
cd /opt/podoprigora
apt-get update
apt-get install -y age gh jq cron util-linux
age --version
gh --version
gh release delete --help | grep cleanup-tag
install -d -m 700 /etc/podoprigora
install -o root -g root -m 755 /tmp/backup.sh infrastructure/backup.sh
bash -n infrastructure/backup.sh
test -s release.env
read -rp 'Открытый ключ age1: ' recipient
[[ $recipient =~ ^age1[a-z0-9]{58}$ ]]
read -rsp 'Отдельный fine-grained PAT: ' token
echo
[[ $token =~ ^github_pat_[A-Za-z0-9_]+$ ]]
cfg=$(mktemp /etc/podoprigora/backup.env.XXXXXXXX)
printf 'AGE_RECIPIENT=%s\nBACKUP_TOKEN=%s\n' "$recipient" "$token" > "$cfg"
unset token
chmod 600 "$cfg"
mv -f "$cfg" /etc/podoprigora/backup.env
env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/root /bin/bash /opt/podoprigora/infrastructure/backup.sh
```

Файл /opt/podoprigora/release.env создаётся успешным выпуском и содержит SITE_IMAGE и DATA_VOLUME. При отсутствии файла дождитесь согласованного первого выпуска. При настройке со старой версией убедитесь, что образ содержит scripts/backup.mjs. Скрипт читает состояние под общей блокировкой с deploy.sh и экспортирует обе переменные для Compose. База и медиа попадают в закрытый временный каталог, архив tar.gz передаётся потоком в age. В черновик попадает только .tar.gz.age размером менее 2 ГиБ. После повторного скачивания и сверки SHA-256 скрипт публикует релиз и запускает ротацию. При ошибке проверьте черновики вручную. После аварийного отключения проверьте незавершённые временные каталоги. Запишите строку Verified с хешем отдельно от GitHub.

Для проверки совместимости и первого восстановления возьмите тег и SHA-256 из вывода VPS. На Windows в том же PowerShell из корня проекта используйте локальный GitHub CLI с доступом на чтение и Docker Desktop. Выполняйте на диске с шифрованием. Закрытый ключ читает только локальный age. В PowerShell используйте файл для двоичного вывода.

```powershell
$repo = 'forbidmellm/dp-lawyer-backups'
gh auth status
gh release list -R $repo --limit 15
$tag = Read-Host 'Тег dp-lawyer-YYYYMMDDTHHMMSSZ'
if ($tag -cnotmatch '^dp-lawyer-[0-9]{8}T[0-9]{6}Z$') { throw 'Неверный тег' }
$expected = Read-Host 'SHA256 из журнала Verified'
$work = Join-Path $vault ([guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory $work | Out-Null
$file = "$tag.tar.gz.age"
gh release download $tag -R $repo -p $file -D $work
$encrypted = Join-Path $work $file
if ((Get-FileHash $encrypted -Algorithm SHA256).Hash -ne $expected) { throw 'SHA256 не совпадает' }
$tarball = Join-Path $work 'snapshot.tar.gz'
& $age -d -i $key -o $tarball $encrypted
if ($LASTEXITCODE) { throw 'Ошибка age' }
tar -tzf $tarball
if ($LASTEXITCODE) { throw 'Ошибка архива' }
tar -xzf $tarball -C $work
if ($LASTEXITCODE) { throw 'Ошибка распаковки' }
node scripts/backup.mjs restore "$work/site" "$work/recovered"
if ($LASTEXITCODE) { throw 'Ошибка проверки SQLite или медиа' }
Get-ChildItem "$work/recovered"
```

Для последующих восстановлений в новом сеансе задайте $vault, $key и $age как в первом блоке. Можно повторно скачать релиз, получив ожидаемую сумму командой gh release view $tag -R $repo --json body --jq .body (сумма из того же источника проверяет передачу, независимую проверку даёт сохранённый журнал). Возвращать данные на сервер следует только по SSH. Для тренировки достаточно успешного локального восстановления. После проверки удалите временный каталог $work с открытыми данными.

#### Включение расписания после приёмки

```bash
sudo install -o root -g root -m 644 /tmp/dp-lawyer-backup /etc/cron.d/dp-lawyer-backup
sudo systemctl enable --now cron
timedatectl
sudo journalctl -u cron --since today
```

Ежедневно в 03:00 по времени VPS. Скрипт оставляет последнюю копию за каждый из 7 последних представленных дней, 4 ISO-недель и 3 месяцев UTC. Одна копия может занимать несколько позиций. Удаляются только опубликованные штатные релизы с именем и тегом dp-lawyer-YYYYMMDDTHHMMSSZ и единственным соответствующим вложением, вместе с их тегами. Проверьте доступность удаления в настройках репозитория. Следите за возрастом последнего релиза, сроком PAT, свободным местом и ежемесячно повторяйте восстановление. Сохраните старые внешние копии до завершения приёмки.

#### Восстановление на VPS в новый том

При необходимости перенесите проверенный каталог site по SSH из PowerShell. Доступ к распакованным данным ограничьте владельцем.

```powershell
$remoteStage = ssh podovps 'umask 077 && mktemp -d'
if ($remoteStage -notmatch '^/tmp/tmp\.[a-zA-Z0-9]+$') { throw 'Проверьте временный путь' }
scp -r "$work/site" "podovps:$remoteStage/"
$remoteStage
```

Под root на сервере выберите образ, совместимый с восстановленной схемой. Выполняйте при приостановленных выпусках.

```bash
set -eu
cd /opt/podoprigora
exec 9>/run/lock/podoprigora.lock
flock -w 600 9
export COMPOSE_PROJECT_NAME=podoprigora
set -a
. ./release.env
set +a
read -rp 'Каталог из PowerShell: ' stage
[[ $stage =~ ^/tmp/tmp\.[A-Za-z0-9]+$ ]]
test -f "$stage/site/manifest.json"
chown -R 1000:1000 "$stage"
recovered="podoprigora_restore_$(date +%s)"
docker volume create "$recovered"
docker run --rm --network none -v "$stage:/snapshot:ro" -v "$recovered:/data" "$SITE_IMAGE" node scripts/backup.mjs restore /snapshot/site /data/restored
docker run --rm --network none -v "$recovered:/data" "$SITE_IMAGE" sh -ec 'cp -a /data/restored/. /data/ && rm -r /data/restored'
DATA_VOLUME="$recovered" docker compose run --rm --no-deps -T migrate
docker compose stop app
cp release.env release.before-restore
sed -i "s/^DATA_VOLUME=.*/DATA_VOLUME=$recovered/" release.env
export DATA_VOLUME="$recovered"
docker compose up -d --no-build --wait app
flock -u 9
```

Проверьте страницы и изображения. При ошибке верните release.before-restore в release.env, заново экспортируйте состояние через set -a и выполните docker compose up -d --no-build --wait app. Сохраните прежний том до приёмки. Удалите расшифрованные временные файлы на обеих машинах после восстановления.

### Интеграционный тест деплоя

После успешного выпуска скрипт под общей блокировкой может удалить только прежний снимок из `PREVIOUS_VOLUME`, если у тома есть метка `ru.podoprigora.snapshot` с именем проекта и имя соответствует шаблону снимка. Текущий том и новый снимок защищены; Docker не удалит том, используемый контейнером. Старые снимки без метки, ручные восстановления и снимки неудачных выпусков автоматически не удаляются. Следите за свободным местом и проверяйте такие тома вручную. Устаревший образ из `PREVIOUS_IMAGE` удаляется только при совпадении репозитория и SHA-тега и при отсутствии контейнеров, ссылающихся на него. Ошибка очистки не отменяет успешный выпуск.

Тест запускает реальный `infrastructure/deploy.sh` в отдельном контейнере с уникальным Compose-проектом и тестовыми томами. Проверяются первый выпуск, обновление, ошибка миграции и восстановление SQLite, uploads и `release.env`. Для pull используется локальный тестовый тег, без обращения к production-реестру. При ошибке тест выводит состояние и логи до очистки. В CI используется отдельный GitHub-hosted runner, без production-секретов.

Для локального запуска из корня проекта требуется Docker Engine и доступ к сети для установки bash и util-linux в `docker:27-cli` и получения Caddy. Тест использует Docker socket, поэтому выполняйте его только в доверенной локальной среде.

Linux:

```bash
docker build -t dp-lawyer:integration .
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
  -v "$PWD:/repo:ro" -e TEST_APP_IMAGE=dp-lawyer:integration \
  docker:27-cli sh -ec 'apk add --no-cache bash util-linux >/dev/null && bash /repo/tests/integration/deploy.test.sh'
```

Windows PowerShell с Docker Desktop:

```powershell
docker build -t dp-lawyer:integration .
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v "${PWD}:/repo:ro" -e TEST_APP_IMAGE=dp-lawyer:integration docker:27-cli sh -ec 'apk add --no-cache bash util-linux >/dev/null && bash /repo/tests/integration/deploy.test.sh'
```

При штатном завершении и обрабатываемой ошибке тест удаляет созданные им контейнеры, сеть, тома и тестовые теги образов. При принудительном завершении Docker или хоста проверьте оставшиеся ресурсы с префиксом `deploytest` вручную. Исходный образ `dp-lawyer:integration` сохраняется для повторного запуска.

### Восстановление административного доступа

Все администраторы равноправны. При потере доступа оператор VPS может задать **временный пароль существующему пользователю** и разблокировать его. Сохраните резервную копию, затем выполните под root, не записывая пароль в историю команд:

```bash
cd /opt/podoprigora
export COMPOSE_PROJECT_NAME=podoprigora
set -a
. ./release.env
set +a
read -rp 'Логин существующего администратора: ' ADMIN_USERNAME
read -rsp 'Новый временный пароль: ' ADMIN_PASSWORD
echo
export ADMIN_USERNAME ADMIN_PASSWORD
docker compose run --rm --no-deps -e ADMIN_USERNAME -e ADMIN_PASSWORD app node scripts/recover-admin.mjs
unset ADMIN_USERNAME ADMIN_PASSWORD
```

У пользователя будут отозваны сессии, после входа он должен сменить временный пароль. Если учётных записей ещё нет, вместо recovery используйте команду первичного создания из README. Никому не передавайте пароль в открытом виде; повторное создание первого администратора не заменяет существующего.

Перед обновлением с миграцией проверьте восстановление резервной копии. Откат приложения к старой версии требует восстановления соответствующего снимка данных; изменения после снимка могут быть потеряны.

Для нового пароля требуется не менее 12 кодовых точек Unicode и не более 72 байт UTF-8; пробелы сохраняются. Для входа действующего администратора минимальная длина нового пароля не применяется.

Ограничение попыток работает в памяти одного процесса и сбрасывается при перезапуске. Для каждого логина и каждой учётной записи при смене пароля действуют отдельные лимиты: пять запросов за 15 минут; успешная операция сбрасывает соответствующий индивидуальный счётчик. Для обеих операций также действует общий предел 100 запросов за 15 минут, который успешные запросы не сбрасывают. При достижении общего предела временно ограничиваются все администраторы.
