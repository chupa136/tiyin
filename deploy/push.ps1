# Выложить текущую версию (последний коммит) на сервер. Запуск с компьютера:
#   powershell -File deploy\push.ps1 -Server ubuntu@<IP-сервера> -Key $HOME\.ssh\tyiyn_oracle
# Берётся только закоммиченный код (git archive) — незакоммиченное и секреты (.env) не уходят.
param(
  [Parameter(Mandatory = $true)][string]$Server,
  [string]$Key = "$HOME\.ssh\tyiyn_oracle"
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$tar = Join-Path $env:TEMP "tyiyn.tar"

Push-Location $root
try {
  $dirty = git status --porcelain
  if ($dirty) { Write-Warning "Есть незакоммиченные изменения — на сервер уйдёт только последний коммит." }
  git archive --format=tar -o $tar HEAD
  if ($LASTEXITCODE -ne 0) { throw "git archive завершился с ошибкой" }
} finally { Pop-Location }

Write-Host "Загружаю $([math]::Round((Get-Item $tar).Length / 1MB, 1)) МБ на $Server ..."
scp -i $Key $tar "${Server}:/tmp/tyiyn.tar"
if ($LASTEXITCODE -ne 0) { throw "scp завершился с ошибкой" }
ssh -i $Key $Server "sudo bash -c 'tar -xOf /tmp/tyiyn.tar deploy/deploy-app.sh > /tmp/deploy-app.sh && bash /tmp/deploy-app.sh /tmp/tyiyn.tar'"
if ($LASTEXITCODE -ne 0) { throw "выкладка на сервере завершилась с ошибкой" }
Write-Host "Готово."
