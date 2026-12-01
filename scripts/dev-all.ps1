param(
  # Chi khoi dong AI service, khong chay turbo dev (dung de test script).
  [switch]$NoDev
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$aiPort = 8002
$aiListening = Get-NetTCPConnection -LocalPort $aiPort -State Listen -ErrorAction SilentlyContinue

if (-not $aiListening) {
  Write-Host "[dev:all] Khoi dong AI eKYC service (port $aiPort)..." -ForegroundColor Cyan
  Start-Process -FilePath "python" `
    -ArgumentList "-m", "uvicorn", "app.main:app", `
      "--app-dir", "ai-services/id-verification/ai", `
      "--host", "127.0.0.1", "--port", "$aiPort" `
    -WorkingDirectory $root `
    -WindowStyle Minimized

  $ready = $false
  for ($i = 0; $i -lt 60; $i++) {
    try {
      Invoke-WebRequest -Uri "http://127.0.0.1:$aiPort/healthz" -TimeoutSec 2 -UseBasicParsing | Out-Null
      $ready = $true
      break
    } catch {
      Start-Sleep -Milliseconds 1000
    }
  }

  if ($ready) {
    Write-Host "[dev:all] AI service san sang tai http://127.0.0.1:$aiPort" -ForegroundColor Green
  } else {
    Write-Warning "[dev:all] AI service chua san sang sau 60s, kiem tra cua so uvicorn."
  }
} else {
  Write-Host "[dev:all] AI service da chay san tren port $aiPort." -ForegroundColor Green
}

if ($NoDev) {
  Write-Host "[dev:all] -NoDev: bo qua 'pnpm run dev'."
  exit 0
}

Write-Host "[dev:all] Chay turbo dev (web + api)..." -ForegroundColor Cyan
pnpm run dev
exit $LASTEXITCODE
