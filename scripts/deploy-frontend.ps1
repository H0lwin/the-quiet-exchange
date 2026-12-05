# Build the frontend for production and deploy the Cloudflare/Nitro output.
# Set VITE_API_URL in .env.production (or the environment) before running.
param([switch]$SkipChecks)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root

try {
    if (-not $SkipChecks) {
        npm run typecheck
        if ($LASTEXITCODE -ne 0) { throw "TypeScript check failed" }
        npm test
        if ($LASTEXITCODE -ne 0) { throw "Frontend tests failed" }
    }

    if (-not (Test-Path ".env.production") -and -not $env:VITE_API_URL) {
        Write-Host "VITE_API_URL is not set: the build will call /api on the same origin." -ForegroundColor Yellow
    }

    npm run build
    if ($LASTEXITCODE -ne 0) { throw "Frontend build failed" }

    npx nitro deploy --prebuilt
    if ($LASTEXITCODE -ne 0) { throw "Frontend deployment failed" }
}
finally {
    Pop-Location
}
