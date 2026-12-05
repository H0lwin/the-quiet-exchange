# Build and start the production API container.
param([switch]$NoBuild)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$compose = Join-Path $root "docker-compose.prod.yml"
$envFile = Join-Path $root "backend\.env.production"

if (-not (Test-Path $envFile)) {
    throw "Missing backend/.env.production. Copy backend/.env.production.example and fill in SECRET_KEY and ADMIN_PASSWORD first."
}

Push-Location $root
try {
    if ($NoBuild) {
        docker compose -f $compose up -d
    }
    else {
        docker compose -f $compose up -d --build
    }
    if ($LASTEXITCODE -ne 0) { throw "Docker Compose failed" }

    docker compose -f $compose ps
    Start-Sleep -Seconds 2
    try {
        $health = Invoke-RestMethod -Uri "http://127.0.0.1:5000/health" -TimeoutSec 10
        Write-Host "API health: $($health.status)" -ForegroundColor Green
    }
    catch {
        Write-Warning "API did not answer /health yet. Check: docker compose -f docker-compose.prod.yml logs api"
    }
}
finally {
    Pop-Location
}
