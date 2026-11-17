#!/usr/bin/env bash
# Выкладка новой версии на сервере. Вызывает deploy/push.ps1 с компьютера после загрузки архива.
#   sudo bash deploy-app.sh /tmp/tyiyn.tar
set -euo pipefail

ARCHIVE="${1:?архив с кодом}"
BASE=/opt/tyiyn
APP="$BASE/app"
APP_USER=tyiyn

echo "== Код =="
# Старую версию не удаляем, а откладываем рядом (на случай отката) — хранится одна предыдущая
rm -rf "$BASE/app.prev"
[[ -d "$APP" ]] && mv "$APP" "$BASE/app.prev"
mkdir -p "$APP"
tar -xf "$ARCHIVE" -C "$APP"
# Фото — вне папки приложения, чтобы выкладка их не трогала
ln -sfn "$BASE/storage" "$APP/storage"
chown -R "$APP_USER:$APP_USER" "$APP"

run() { sudo -u "$APP_USER" bash -c "cd $APP && set -a && source $BASE/.env && set +a && $*"; }

echo "== Библиотеки =="
run "npm ci --include=dev --no-audit --no-fund"  # NODE_ENV=production иначе пропустит инструменты сборки
run "npx prisma generate"  # npm 11 может не запускать postinstall — генерируем явно
echo "== База: миграции =="
run "npx prisma migrate deploy"
echo "== Сборка =="
run "npx next build"

echo "== Перезапуск =="
systemctl restart tyiyn.service
sleep 3
systemctl --no-pager --lines=5 status tyiyn.service
curl -fsS -o /dev/null -w "Приложение отвечает: %{http_code}\n" http://127.0.0.1:3000/login
