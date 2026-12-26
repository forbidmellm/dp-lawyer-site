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
apt-get install -y restic cron sudo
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

Под root задайте отдельный внешний репозиторий restic и проверьте ключ сервера SFTP. Пример использует настроенный в /root/.ssh/config алиас backup-store с отдельным ключом и StrictHostKeyChecking yes. Храните пароль также вне VPS.

```bash
cd /opt/podoprigora
umask 077
openssl rand -base64 36 > /etc/podoprigora/restic-password
printf 'RESTIC_REPOSITORY=sftp:backup-store:/backups/podoprigora\nRESTIC_PASSWORD_FILE=/etc/podoprigora/restic-password\n' > /etc/podoprigora/backup.env
set -a
. /etc/podoprigora/backup.env
. ./release.env
set +a
export COMPOSE_PROJECT_NAME=podoprigora
restic init
sh infrastructure/backup.sh
restic snapshots
restic check
install -m 644 /tmp/infrastructure/dp-lawyer-backup /etc/cron.d/dp-lawyer-backup
systemctl enable --now cron
```

Инициализацию выполняйте только для нового репозитория. При восстановлении используйте исходный пароль. Ежедневно в 03:00 по времени VPS сохраняются 7 дневных, 4 недельных и 3 месячных копии. Проверяйте возраст последнего снимка и ежемесячно выполняйте восстановление в изолированное место.

```bash
stage=$(mktemp -d)
restic restore latest --tag dp-lawyer --target "$stage"
chown -R 1000:1000 "$stage"
recovered="podoprigora_restore_$(date +%s)"
docker volume create "$recovered"
docker run --rm --network none -v "$stage:/snapshot:ro" -v "$recovered:/data" "$SITE_IMAGE" node scripts/backup.mjs restore /snapshot/site /data/restored
docker run --rm --network none -v "$recovered:/data" "$SITE_IMAGE" sh -ec 'cp -a /data/restored/. /data/'
docker run --rm --network none -v "$recovered:/data" "$SITE_IMAGE" node scripts/migrate.mjs
```

Для переключения после проверки остановите app, сохраните release.env, задайте DATA_VOLUME равным имени восстановленного тома в release.env и экспортируйте его. Выполните docker compose up -d --no-build --wait app. Сохраните прежний том до приёмки.
