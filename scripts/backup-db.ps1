# Бэкап БД BarberKassa: pg_dump внутри Docker-контейнера -> backups\barber_kassa_ГГГГ-ММ-ДД_ЧЧММ.dump
# Хранит последние $Keep копий (по умолчанию 14), более старые — в папку backups\_old (ничего не удаляется).
# Запуск: npm run db:backup   или   powershell -File scripts\backup-db.ps1
# Восстановление: см. docs\TZ.md (Журнал), команда pg_restore внизу этого файла.
param(
  [int]$Keep = 14,
  [string]$Container = "barber-kassa-db",
  [string]$Db = "barber_kassa",
  [string]$User = "barber"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$dir = Join-Path $root "backups"
New-Item -ItemType Directory -Force $dir | Out-Null

$name = "barber_kassa_{0}.dump" -f (Get-Date -Format "yyyy-MM-dd_HHmm")
$tmp = "/tmp/$name"
$out = Join-Path $dir $name

# Дамп пишем внутри контейнера и копируем наружу (перенаправление > в PowerShell 5.1 портит бинарные данные).
docker exec $Container pg_dump -U $User -Fc -f $tmp $Db
if ($LASTEXITCODE -ne 0) { throw "pg_dump завершился с ошибкой ($LASTEXITCODE)" }
docker cp "${Container}:$tmp" $out
if ($LASTEXITCODE -ne 0) { throw "docker cp завершился с ошибкой ($LASTEXITCODE)" }
docker exec $Container rm -f $tmp | Out-Null

$size = (Get-Item $out).Length
if ($size -lt 1024) { throw "Дамп подозрительно маленький ($size байт): $out" }
Write-Host ("Готово: {0} ({1:N1} КБ)" -f $out, ($size / 1KB))

# Ротация: лишние старые копии перемещаем в backups\_old, не удаляем.
$old = Join-Path $dir "_old"
$files = Get-ChildItem $dir -Filter "barber_kassa_*.dump" | Sort-Object Name -Descending
if ($files.Count -gt $Keep) {
  New-Item -ItemType Directory -Force $old | Out-Null
  $files | Select-Object -Skip $Keep | ForEach-Object {
    Move-Item $_.FullName (Join-Path $old $_.Name) -Force
    Write-Host "В архив: $($_.Name)"
  }
}

# Восстановление в ПУСТУЮ базу (пример):
#   docker cp backups\ФАЙЛ.dump barber-kassa-db:/tmp/r.dump
#   docker exec barber-kassa-db pg_restore -U barber -d barber_kassa --clean --if-exists /tmp/r.dump
