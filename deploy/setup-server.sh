#!/usr/bin/env bash
# Первая настройка сервера (Ubuntu 24.04: Oracle Cloud Always Free или любой VPS) для «Тыйын».
# Повторный запуск безопасен: базу и .env не трогает, остальное перезаписывает.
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

echo "== Подкачка (swap) =="
# На сервере с 1–2 ГБ памяти сборка Next.js падает от нехватки памяти — даём 2 ГБ подкачки
MEM_MB=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
if (( MEM_MB < 4000 )) && ! swapon --show | grep -q .; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo "Подкачка 2 ГБ включена (памяти: ${MEM_MB} МБ)"
fi

echo "== Пользователь и папки =="
id "$APP_USER" >/dev/null 2>&1 || useradd --system --create-home --home-dir "$BASE" --shell /usr/sbin/nologin "$APP_USER"
mkdir -p "$BASE/releases" "$BASE/storage" "$BASE/backups"
chown "$APP_USER:$APP_USER" "$BASE" "$BASE/releases" "$BASE/storage"
# 711: другие пользователи (postgres для бэкапов) могут пройти в папку, но не видят список файлов.
# Ubuntu 24.04 создаёт домашние папки с 750 — тогда postgres не попал бы в backups/.
chmod 711 "$BASE"
chmod 750 "$BASE/storage"
# Бэкапы пишет postgres
chown postgres:postgres "$BASE/backups"
chmod 700 "$BASE/backups"

# Скрипт бэкапа — в системную папку (владелец root): сервис postgres не должен запускать файл,
# который может менять приложение (иначе взлом приложения = права суперпользователя базы)
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
install -o root -g root -m 755 "$SRC_DIR/backup-db.sh" /usr/local/bin/tyiyn-backup-db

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
# В образах Ubuntu от Oracle входящие закрыты iptables (правило REJECT) — открываем веб перед ним
# (ещё нужно правило в Security List, см. deploy/README.md). На обычном VPS этого правила нет.
if iptables -S INPUT | grep -q -- '-j REJECT'; then
  for p in 80 443; do
    iptables -C INPUT -p tcp --dport "$p" -m state --state NEW -j ACCEPT 2>/dev/null ||
      iptables -I INPUT "$(iptables -L INPUT --line-numbers | awk '/REJECT/ {print $1; exit}')" -p tcp --dport "$p" -m state --state NEW -j ACCEPT
  done
  netfilter-persistent save
fi
if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  ufw allow 80/tcp && ufw allow 443/tcp
fi

echo "== HTTPS (Caddy) =="
cat > /etc/caddy/Caddyfile <<CADDY
$DOMAIN {
  encode zstd gzip
  # Больше 3 МБ запросов не бывает (фото ≤ 2 МБ) — огромные тела отрезаем здесь, до приложения
  request_body {
    max_size 3MB
  }
  header -Server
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
# Только 127.0.0.1: снаружи приложение доступно лишь через Caddy (HTTPS), даже если откроют порт
ExecStart=/usr/bin/npx next start -H 127.0.0.1 -p $PORT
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
ExecStart=/usr/local/bin/tyiyn-backup-db $DB $BASE/backups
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

systemctl daemon-reload
systemctl enable tyiyn-backup.timer tyiyn-photos.timer
systemctl start tyiyn-backup.timer tyiyn-photos.timer
systemctl enable tyiyn.service

echo
echo "Готово. Дальше: залить приложение (deploy/push.ps1 с компьютера), затем открыть https://$DOMAIN"
echo "Проверка бэкапа: sudo systemctl start tyiyn-backup && ls -l $BASE/backups"
