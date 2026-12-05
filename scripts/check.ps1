# Full local verification before a release.
param([switch]$SkipInstall)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root

try {
    $python = Join-Path $root "backend\.venv\Scripts\python.exe"
    if (-not (Test-Path $python)) { $python = "python" }

    if (-not $SkipInstall) { npm ci }
    npm run typecheck
    if ($LASTEXITCODE -ne 0) { throw "TypeScript check failed" }

    npm test
    if ($LASTEXITCODE -ne 0) { throw "Frontend tests failed" }

    & $python -m pytest backend/tests -q
    if ($LASTEXITCODE -ne 0) { throw "Backend tests failed" }

    npm run build
    if ($LASTEXITCODE -ne 0) { throw "Frontend build failed" }

    Write-Host "All production checks passed." -ForegroundColor Green
}
finally {
    Pop-Location
}
