# Back up the live database (uses the running container when available).
param([int]$Keep = 14)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$compose = Join-Path $root "docker-compose.prod.yml"

Push-Location $root
try {
    $running = docker compose -f $compose ps --status running --quiet 2>$null
    if ($running) {
        docker compose -f $compose exec -T api python scripts/backup_db.py --output /data/backups --keep $Keep
        if ($LASTEXITCODE -ne 0) { throw "Backup failed" }
    }
    else {
        $python = Join-Path $root "backend\.venv\Scripts\python.exe"
        if (-not (Test-Path $python)) { $python = "python" }
        & $python backend\scripts\backup_db.py --keep $Keep
        if ($LASTEXITCODE -ne 0) { throw "Backup failed" }
    }
}
finally {
    Pop-Location
}
