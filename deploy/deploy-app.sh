#!/usr/bin/env bash
# Выкладка новой версии на сервере. Вызывает deploy/push.ps1 с компьютера после загрузки архива.
#   sudo bash deploy-app.sh /tmp/tyiyn.tar
#
# Порядок (сайт работает на старой версии почти всё время):
#   1) новая версия распаковывается и собирается в отдельной папке releases/<время>
#   2) бэкап базы → миграции
#   3) переключение ссылки app → новая версия и перезапуск (простой — секунды)
#   4) не отвечает — ссылка возвращается на прежнюю версию
# Любая ошибка на шагах 1–2 — выкладка прерывается, старая версия продолжает работать.
set -euo pipefail

ARCHIVE="${1:?архив с кодом}"
BASE=/opt/tyiyn
APP_USER=tyiyn
DB=tyiyn
PORT=3000
NEW="$BASE/releases/$(date +%Y%m%d-%H%M%S)"

run_in() { local dir="$1"; shift; sudo -u "$APP_USER" bash -c "cd '$dir' && set -a && source $BASE/.env && set +a && $*"; }
health() { curl -fsS -o /dev/null --max-time 10 "http://127.0.0.1:$PORT/login"; }

# Первая выкладка по старой схеме (app — обычная папка) → превращаем её в релиз
if [[ -d "$BASE/app" && ! -L "$BASE/app" ]]; then
  mv "$BASE/app" "$BASE/releases/legacy"
  ln -sfn "$BASE/releases/legacy" "$BASE/app"
fi
PREV="$(readlink -f "$BASE/app" 2>/dev/null || true)"

echo "== Код → $NEW =="
mkdir -p "$NEW"
tar -xf "$ARCHIVE" -C "$NEW"
# Фото — вне папки версии, чтобы выкладка их не трогала
ln -sfn "$BASE/storage" "$NEW/storage"
chown -R "$APP_USER:$APP_USER" "$NEW"
# Скрипт бэкапа — системный (root), обновляем из новой версии
install -o root -g root -m 755 "$NEW/deploy/backup-db.sh" /usr/local/bin/tyiyn-backup-db

echo "== Библиотеки =="
run_in "$NEW" "npm ci --include=dev --no-audit --no-fund"  # NODE_ENV=production иначе пропустит инструменты сборки
run_in "$NEW" "npx prisma generate"  # npm 11 может не запускать postinstall — генерируем явно
echo "== Сборка (сайт пока работает на старой версии) =="
run_in "$NEW" "npx next build"

echo "== Бэкап базы перед миграцией =="
# Первая выкладка — база пустая, бэкапить нечего (и пустой дамп скрипт считает ошибкой)
if [[ -n "$(sudo -u postgres psql -d "$DB" -tAc "select to_regclass('public._prisma_migrations')")" ]]; then
  sudo -u postgres /usr/local/bin/tyiyn-backup-db "$DB" "$BASE/backups"
else
  echo "База пустая (первая выкладка) — бэкап не нужен"
fi
echo "== База: миграции =="
run_in "$NEW" "npx prisma migrate deploy"

echo "== Переключение и перезапуск =="
ln -sfn "$NEW" "$BASE/app.tmp" && mv -T "$BASE/app.tmp" "$BASE/app"
systemctl restart tyiyn.service

ok=0
for _ in $(seq 1 20); do
  if health; then ok=1; break; fi
  sleep 1
done
if (( ok == 0 )); then
  echo "!! Новая версия не отвечает — возвращаю прежнюю ($PREV)" >&2
  journalctl -u tyiyn.service -n 30 --no-pager >&2 || true
  if [[ -n "$PREV" && -d "$PREV" ]]; then
    ln -sfn "$PREV" "$BASE/app.tmp" && mv -T "$BASE/app.tmp" "$BASE/app"
    systemctl restart tyiyn.service
    echo "!! Прежняя версия запущена. Миграции базы НЕ откатываются — бэкап до них в $BASE/backups" >&2
  fi
  exit 1
fi
echo "Приложение отвечает: $(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/login")"

# Старые версии не удаляются (правило: ничего не удалять без согласия) — только напоминание
COUNT=$(find "$BASE/releases" -mindepth 1 -maxdepth 1 -type d | wc -l)
if (( COUNT > 5 )); then
  echo "Версий в $BASE/releases: $COUNT (каждая ~0,5–1 ГБ). Место: $(df -h "$BASE" | awk 'NR==2 {print $4}') свободно."
  echo "Старые можно убрать вручную, оставив последние 3 (см. deploy/README.md)."
fi
