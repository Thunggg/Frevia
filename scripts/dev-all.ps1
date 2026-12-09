param(
  # Only start AI services, skip turbo dev (used for testing).
  [switch]$NoDev
)

$ErrorActionPreference = 'Stop'

$freviaRoot = Split-Path -Parent $PSScriptRoot
$workspaceRoot = Split-Path -Parent $freviaRoot
Set-Location $freviaRoot

$logDir = Join-Path $freviaRoot ".logs"
if (-not (Test-Path $logDir)) {
  New-Item -ItemType Directory -Path $logDir | Out-Null
}

function Ensure-AiService {
  param(
    [string]$Name,
    [int]$Port,
    [string]$WorkingDir,
    [string[]]$UvicornArgs,
    [string]$HealthUrl
  )

  $listening = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  if ($listening) {
    Write-Host "[dev:all] $Name already running on port $Port." -ForegroundColor Green
    return
  }

  $slug = $Name.ToLower()
  $outLog = Join-Path $logDir "$slug.out.log"
  $errLog = Join-Path $logDir "$slug.err.log"

  Write-Host "[dev:all] Starting $Name (port $Port)..." -ForegroundColor Cyan
  Write-Host "[dev:all]   logs: $outLog | $errLog" -ForegroundColor DarkGray
  Start-Process -FilePath "python" `
    -ArgumentList (@("-u") + $UvicornArgs) `
    -WorkingDirectory $WorkingDir `
    -RedirectStandardOutput $outLog `
    -RedirectStandardError $errLog `
    -WindowStyle Hidden

  $ready = $false
  for ($i = 0; $i -lt 60; $i++) {
    try {
      Invoke-WebRequest -Uri $HealthUrl -TimeoutSec 2 -UseBasicParsing | Out-Null
      $ready = $true
      break
    } catch {
      Start-Sleep -Milliseconds 1000
    }
  }

  if ($ready) {
    Write-Host "[dev:all] $Name ready at http://127.0.0.1:$Port" -ForegroundColor Green
  } else {
    Write-Warning "[dev:all] $Name did not respond within 60s, check the uvicorn window."
  }
}

$modDir = Join-Path $workspaceRoot "AIModerationContent"
$idDir = Join-Path $workspaceRoot "IDVerification\ai"
if (-not (Test-Path $idDir)) {
  $idDir = Join-Path $freviaRoot "ai-services\id-verification\ai"
}

Ensure-AiService `
  -Name "AIModerationContent" `
  -Port 8000 `
  -WorkingDir $modDir `
  -UvicornArgs @("-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8000") `
  -HealthUrl "http://127.0.0.1:8000/health"

Ensure-AiService `
  -Name "IDVerification" `
  -Port 8001 `
  -WorkingDir $idDir `
  -UvicornArgs @("-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8001") `
  -HealthUrl "http://127.0.0.1:8001/healthz"

if ($NoDev) {
  Write-Host "[dev:all] -NoDev: skipping 'pnpm run dev'."
  exit 0
}

$env:AI_MODERATION_URL = "http://127.0.0.1:8000/api/v1"
$env:AI_SERVICE_URL = "http://127.0.0.1:8001"
$env:FREVIA_AI_URL = "http://127.0.0.1:8002"

Write-Host "[dev:all] Starting turbo dev (web + api)..." -ForegroundColor Cyan
pnpm run dev
exit $LASTEXITCODE
