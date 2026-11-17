#!/usr/bin/env bash
# Первая настройка сервера (Ubuntu 24.04 на Oracle Cloud Always Free) для «Тыйын».
# Запуск на сервере ОДИН раз:  sudo bash setup-server.sh tyiyn.duckdns.org
#
# Ставит: PostgreSQL, Node.js 24, Caddy (HTTPS от Let's Encrypt сам), службы автозапуска,
# ежедневный бэкап базы и ночное обслуживание фото. Приложение кладёт deploy-app.sh.
set -euo pipefail

DOMAIN="${1:?Укажите адрес: sudo bash setup-server.sh tyiyn.duckdns.org}"
APP_USER=tyiyn
BASE=/opt/tyiyn
DB=tyiyn
PORT=3000

echo "== Пакеты =="
apt-get update
apt-get install -y curl ca-certificates gnupg postgresql postgresql-contrib debian-keyring debian-archive-keyring apt-transport-https netfilter-persistent

# Node.js 24 (LTS) — официальный репозиторий NodeSource
if ! command -v node >/dev/null || [[ "$(node -v)" != v24* ]]; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
fi

# Caddy — официальный репозиторий
if ! command -v caddy >/dev/null; then
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update && apt-get install -y caddy
fi

echo "== Пользователь и папки =="
id "$APP_USER" >/dev/null 2>&1 || useradd --system --create-home --home-dir "$BASE" --shell /usr/sbin/nologin "$APP_USER"
mkdir -p "$BASE/app" "$BASE/storage" "$BASE/backups"
chown -R "$APP_USER:$APP_USER" "$BASE"

echo "== База данных =="
if [[ ! -f "$BASE/.env" ]]; then
  DB_PASS="$(openssl rand -hex 24)"
  sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL
CREATE USER $DB WITH PASSWORD '$DB_PASS';
CREATE DATABASE $DB OWNER $DB;
SQL
  cat > "$BASE/.env" <<ENV
DATABASE_URL="postgresql://$DB:$DB_PASS@localhost:5432/$DB?schema=public"
NODE_ENV=production
PORT=$PORT
ENV
  chown "$APP_USER:$APP_USER" "$BASE/.env"
  chmod 600 "$BASE/.env"
  echo "Создан $BASE/.env (пароль базы — только там)"
else
  echo "$BASE/.env уже есть — базу не трогаю"
fi

echo "== Порты 80/443 =="
# В образах Ubuntu от Oracle входящие закрыты iptables — открываем веб (ещё нужно правило в Security List, см. deploy/README.md)
for p in 80 443; do
  iptables -C INPUT -p tcp --dport "$p" -m state --state NEW -j ACCEPT 2>/dev/null ||
    iptables -I INPUT 6 -p tcp --dport "$p" -m state --state NEW -j ACCEPT
done
netfilter-persistent save

echo "== HTTPS (Caddy) =="
cat > /etc/caddy/Caddyfile <<CADDY
$DOMAIN {
  encode zstd gzip
  reverse_proxy 127.0.0.1:$PORT
}
CADDY
systemctl reload caddy || systemctl restart caddy

echo "== Службы =="
cat > /etc/systemd/system/tyiyn.service <<UNIT
[Unit]
Description=Tyiyn (Next.js)
After=network.target postgresql.service

[Service]
User=$APP_USER
WorkingDirectory=$BASE/app
EnvironmentFile=$BASE/.env
ExecStart=/usr/bin/npx next start -p $PORT
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
UNIT

cat > /etc/systemd/system/tyiyn-backup.service <<UNIT
[Unit]
Description=Tyiyn: бэкап базы

[Service]
Type=oneshot
User=postgres
ExecStart=/bin/bash $BASE/app/deploy/backup-db.sh $DB $BASE/backups
UNIT
cat > /etc/systemd/system/tyiyn-backup.timer <<UNIT
[Unit]
Description=Tyiyn: бэкап базы каждую ночь

[Timer]
OnCalendar=*-*-* 03:00:00
Persistent=true

[Install]
WantedBy=timers.target
UNIT

cat > /etc/systemd/system/tyiyn-photos.service <<UNIT
[Unit]
Description=Tyiyn: сжатие старых и удаление просроченных фото

[Service]
Type=oneshot
User=$APP_USER
WorkingDirectory=$BASE/app
EnvironmentFile=$BASE/.env
ExecStart=/usr/bin/npx tsx scripts/photo-maintenance.ts --apply
UNIT
cat > /etc/systemd/system/tyiyn-photos.timer <<UNIT
[Unit]
Description=Tyiyn: обслуживание фото каждую ночь

[Timer]
OnCalendar=*-*-* 03:30:00
Persistent=true

[Install]
WantedBy=timers.target
UNIT

# Бэкапы пишет postgres — даём ему папку
chown postgres:postgres "$BASE/backups"
systemctl daemon-reload
systemctl enable tyiyn-backup.timer tyiyn-photos.timer
systemctl start tyiyn-backup.timer tyiyn-photos.timer
systemctl enable tyiyn.service

echo
echo "Готово. Дальше: залить приложение (deploy/push.ps1 с компьютера), затем открыть https://$DOMAIN"
