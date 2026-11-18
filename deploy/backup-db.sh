#!/usr/bin/env bash
# Бэкап базы на сервере (таймер tyiyn-backup каждую ночь и deploy-app.sh перед миграцией, от пользователя postgres).
# На сервере лежит копией в /usr/local/bin/tyiyn-backup-db (владелец root).
#   sudo -u postgres tyiyn-backup-db <база> <папка>
# Хранит последние 14 копий; более старые переносит в <папка>/_old (не удаляет — по правилу пользователя;
# одна копия ~ 1–10 МБ, места хватит на годы).
# Восстановить: sudo -u postgres pg_restore --clean --if-exists -d <база> <файл.dump>
set -euo pipefail

DB="${1:?база}"
DIR="${2:?папка}"
KEEP=14

mkdir -p "$DIR/_old"
FILE="$DIR/${DB}_$(date +%Y-%m-%d_%H%M).dump"
pg_dump -Fc -f "$FILE" "$DB"

SIZE=$(stat -c %s "$FILE")
if (( SIZE < 1024 )); then
  echo "Дамп подозрительно маленький ($SIZE байт): $FILE" >&2
  exit 1
fi
echo "Готово: $FILE ($((SIZE / 1024)) КБ)"

# Старше 14 последних — в _old
ls -1t "$DIR"/*.dump | tail -n +$((KEEP + 1)) | while read -r old; do mv "$old" "$DIR/_old/"; done
