param(
  [switch]$WithTests,
  [switch]$WithPerf,
  [switch]$BuildOnly
)

$ErrorActionPreference = "Stop"
$ApiDir = Join-Path $PSScriptRoot "api"
$AppDir = Join-Path $PSScriptRoot "app"
$EnvExample = Join-Path $PSScriptRoot ".env.example"

foreach ($target in @((Join-Path $ApiDir ".env"), (Join-Path $AppDir ".env"))) {
  if (-not (Test-Path $target) -and (Test-Path $EnvExample)) {
    Copy-Item $EnvExample $target
    Write-Host "Created $target from .env.example"
  }
}

Push-Location $ApiDir
try {
  if (-not (Test-Path "node_modules")) {
    npm install
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  }

  npm run build
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

  if ($WithTests) {
    npm run test:all
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  }

  if ($WithPerf) {
    npm run perf:explain
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  }

  if ($BuildOnly) { exit 0 }

  Write-Host "API listening on http://localhost:3000/health"
  npm run start:prod
} finally {
  Pop-Location
}
