param(
  # Only start AI services + watchdog, skip turbo dev (used for testing).
  [switch]$NoDev,
  # Stop all 3 AI services and the background watchdog.
  [switch]$StopAi,
  # Run Web + API + CVMatching against local PostgreSQL 17 (127.0.0.1:5432/frevia) instead of Supabase.
  [switch]$LocalDb
)

$ErrorActionPreference = 'Stop'

$freviaRoot = Split-Path -Parent $PSScriptRoot
$workspaceRoot = Split-Path -Parent $freviaRoot
Set-Location $freviaRoot

$logDir = Join-Path $freviaRoot ".logs"
if (-not (Test-Path $logDir)) {
  New-Item -ItemType Directory -Path $logDir | Out-Null
}

function Stop-PortListener {
  param([int]$Port)
  $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  if ($conns) {
    $pids = $conns | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($p in $pids) {
      if ($p -gt 4) {
        Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
      }
    }
    Start-Sleep -Milliseconds 500
  }
}

if ($StopAi) {
  $pidFile = Join-Path $logDir "ai-watchdog.pid"
  if (Test-Path $pidFile) {
    $wpid = (Get-Content $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1) -as [int]
    if ($wpid) { Stop-Process -Id $wpid -Force -ErrorAction SilentlyContinue }
    Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
  }
  foreach ($port in @(8000, 8001, 8002)) {
    Stop-PortListener -Port $port
  }
  Write-Host "[dev:all] Stopped AI watchdog and services on ports 8000, 8001, 8002." -ForegroundColor Yellow
  exit 0
}

function Test-ServiceHealth {
  param([string]$HealthUrl)
  try {
    $req = [System.Net.HttpWebRequest]::Create($HealthUrl)
    $req.Method = "GET"
    $req.Timeout = 3000
    $req.ReadWriteTimeout = 3000
    $req.KeepAlive = $false
    $resp = $req.GetResponse()
    $code = [int]$resp.StatusCode
    $resp.Close()
    return ($code -ge 200 -and $code -lt 300)
  } catch {
    return $false
  }
}

function Ensure-AiService {
  param(
    [string]$Name,
    [int]$Port,
    [string]$WorkingDir,
    [string[]]$UvicornArgs,
    [string]$HealthUrl,
    [hashtable]$ExtraEnv = @{},
    [int]$WaitSeconds = 90
  )

  if (-not (Test-Path $WorkingDir)) {
    Write-Warning "[dev:all] $Name directory not found at $WorkingDir - skipping."
    return
  }

  $listening = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  if ($listening) {
    if (Test-ServiceHealth -HealthUrl $HealthUrl) {
      Write-Host "[dev:all] $Name already healthy on port $Port." -ForegroundColor Green
      return
    }
    Write-Warning "[dev:all] Port $Port is occupied by an unresponsive process; restarting $Name..."
    Stop-PortListener -Port $Port
  }

  $slug = $Name.ToLower()
  $outLog = Join-Path $logDir "$slug.out.log"
  $errLog = Join-Path $logDir "$slug.err.log"

  Write-Host "[dev:all] Starting $Name (port $Port)..." -ForegroundColor Cyan
  Write-Host "[dev:all]   dir : $WorkingDir" -ForegroundColor DarkGray
  Write-Host "[dev:all]   logs: $outLog | $errLog" -ForegroundColor DarkGray

  $savedEnv = @{}
  foreach ($k in $ExtraEnv.Keys) {
    $savedEnv[$k] = [System.Environment]::GetEnvironmentVariable($k, "Process")
    [System.Environment]::SetEnvironmentVariable($k, $ExtraEnv[$k], "Process")
  }

  try {
    Start-Process -FilePath "python" `
      -ArgumentList (@("-u") + $UvicornArgs) `
      -WorkingDirectory $WorkingDir `
      -RedirectStandardOutput $outLog `
      -RedirectStandardError $errLog `
      -WindowStyle Hidden
  } finally {
    foreach ($k in $savedEnv.Keys) {
      [System.Environment]::SetEnvironmentVariable($k, $savedEnv[$k], "Process")
    }
  }

  $ready = $false
  for ($i = 0; $i -lt $WaitSeconds; $i++) {
    if (Test-ServiceHealth -HealthUrl $HealthUrl) {
      $ready = $true
      break
    }
    Start-Sleep -Milliseconds 1000
  }

  if ($ready) {
    Write-Host "[dev:all] $Name ready at http://127.0.0.1:$Port" -ForegroundColor Green
  } else {
    Write-Warning "[dev:all] $Name did not respond within ${WaitSeconds}s, check $errLog."
  }
}

$modDir = Join-Path $workspaceRoot "AIModerationContent"

$idDir = Join-Path $workspaceRoot "IDVerification\ai"
if (-not (Test-Path $idDir)) {
  $idDir = Join-Path $freviaRoot "ai-services\id-verification\ai"
}

$cvRepo = Join-Path $workspaceRoot "section-aware-cv-job-matching"
if (-not (Test-Path $cvRepo)) {
  $cvRepo = Join-Path $freviaRoot "ai-services\cv-matching"
}
$cvDir = Join-Path $cvRepo "apps\ai"
$cvSrc = Join-Path $cvRepo "src"

function Get-InfisicalDbUrl {
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    # Use cmd /c with `2>nul` so PowerShell 5.1 neither swallows `--` nor turns Infisical stderr banners into terminating errors.
    $raw = & cmd /c "cd /d `"$freviaRoot`" && infisical export --env=dev --path=/api --format=dotenv 2>nul"
    foreach ($key in @("DATABASE_URL", "DIRECT_URL")) {
      $match = ($raw | Where-Object { $_ -match "^$key=.+" } | Select-Object -First 1)
      if ($match) {
        $val = ($match -replace "^$key=", "").Trim().Trim("'").Trim('"')
        if ($val -match '^postgres') { return $val }
      }
    }
  } catch {} finally {
    $ErrorActionPreference = $prevEap
  }
  return ""
}

function Load-EnvFileIntoMap {
  param([string]$FilePath)
  $map = [ordered]@{}
  if (-not (Test-Path $FilePath)) { return $map }
  foreach ($line in (Get-Content $FilePath)) {
    if (-not $line) { continue }
    $trimmed = $line.Trim()
    if (-not $trimmed -or $trimmed.StartsWith('#')) { continue }
    $idx = $trimmed.IndexOf('=')
    if ($idx -le 0) { continue }
    $k = $trimmed.Substring(0, $idx).Trim()
    $v = $trimmed.Substring($idx + 1).Trim()
    if (($v.StartsWith("'") -and $v.EndsWith("'")) -or ($v.StartsWith('"') -and $v.EndsWith('"'))) {
      if ($v.Length -ge 2) { $v = $v.Substring(1, $v.Length - 2) }
    }
    $map[$k] = $v
  }
  return $map
}

function Get-LocalPgUrl {
  $envDockerPath = Join-Path $workspaceRoot ".env.docker"
  $dockerMap = Load-EnvFileIntoMap -FilePath $envDockerPath
  foreach ($key in @("DATABASE_URL", "DIRECT_URL")) {
    if ($dockerMap.Contains($key) -and $dockerMap[$key] -match 'host\.docker\.internal|127\.0\.0\.1|localhost') {
      return ($dockerMap[$key] -replace 'host\.docker\.internal', '127.0.0.1')
    }
  }
  return "postgresql://postgres:1233@127.0.0.1:5432/frevia"
}

# Keep Ollama models hot in RAM/VRAM indefinitely so idle gaps never cause unload timeouts
$env:OLLAMA_KEEP_ALIVE = "-1"

# Resolve PostgreSQL URL for CVMatching pgvector retrieval
$cvEnv = @{ PORT = "8002"; PYTHONPATH = $cvSrc; OLLAMA_KEEP_ALIVE = "-1"; HF_HUB_DISABLE_XET = "1" }
if ($LocalDb) {
  $localPgUrl = Get-LocalPgUrl
  $cvEnv["DATABASE_URL"] = $localPgUrl
  $dockerEnvMap = Load-EnvFileIntoMap -FilePath (Join-Path $workspaceRoot ".env.docker")
  foreach ($k in @("LLM_PROVIDER", "GEMINI_API_KEY", "GEMINI_MODEL", "OLLAMA_MODEL")) {
    if ($dockerEnvMap.Contains($k) -and $dockerEnvMap[$k]) {
      $cvEnv[$k] = $dockerEnvMap[$k]
    }
  }
  Write-Host "[dev:all] Using LOCAL PostgreSQL 17 for CVMatching (127.0.0.1:5432/frevia)." -ForegroundColor Green
} else {
  $cvEnvFile = Join-Path $cvDir ".env"
  $hasCvDb = (Test-Path $cvEnvFile) -and ((Select-String -Path $cvEnvFile -Pattern '^\s*(DATABASE_URL|DIRECT_URL)\s*=\s*\S+' -Quiet) -eq $true)
  if (-not $hasCvDb) {
    $infDbUrl = Get-InfisicalDbUrl
    if ($infDbUrl) {
      $cvEnv["DATABASE_URL"] = $infDbUrl
      Write-Host "[dev:all] Injected shared PostgreSQL pgvector DATABASE_URL for CVMatching." -ForegroundColor DarkCyan
    }
  }
}

# 1. AI Moderation Content -> Port 8000
Ensure-AiService `
  -Name "AIModerationContent" `
  -Port 8000 `
  -WorkingDir $modDir `
  -UvicornArgs @("-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8000", "--timeout-keep-alive", "75", "--workers", "1") `
  -HealthUrl "http://127.0.0.1:8000/health" `
  -ExtraEnv @{ PORT = "8000" } `
  -WaitSeconds 90

# 2. ID Verification (eKYC) -> Port 8001
Ensure-AiService `
  -Name "IDVerification" `
  -Port 8001 `
  -WorkingDir $idDir `
  -UvicornArgs @("-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8001", "--timeout-keep-alive", "75", "--workers", "1") `
  -HealthUrl "http://127.0.0.1:8001/healthz" `
  -ExtraEnv @{ PORT = "8001" } `
  -WaitSeconds 90

# 3. Section-Aware CV-Job Matching -> Port 8002
Ensure-AiService `
  -Name "CVMatching" `
  -Port 8002 `
  -WorkingDir $cvDir `
  -UvicornArgs @("-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8002", "--timeout-keep-alive", "75", "--workers", "1") `
  -HealthUrl "http://127.0.0.1:8002/healthz" `
  -ExtraEnv $cvEnv `
  -WaitSeconds 90

# Start background keep-alive & auto-restart watchdog so idle services stay warm and self-heal
$watchdogScript = Join-Path $PSScriptRoot "ai-watchdog.ps1"
if (Test-Path $watchdogScript) {
  $wdArgs = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", $watchdogScript, "-IntervalSeconds", "30")
  if ($LocalDb) { $wdArgs += "-LocalDb" }
  Start-Process -FilePath "powershell" `
    -ArgumentList $wdArgs `
    -WorkingDirectory $freviaRoot `
    -WindowStyle Hidden
  Write-Host "[dev:all] AI keep-alive & auto-restart watchdog active (30s interval)." -ForegroundColor Green
}

if ($NoDev) {
  Write-Host "[dev:all] -NoDev: skipping 'pnpm run dev'."
  exit 0
}

$env:AI_MODERATION_URL = "http://127.0.0.1:8000/api/v1"
$env:AI_SERVICE_URL = "http://127.0.0.1:8001"
$env:FREVIA_AI_MATCHING_URL = "http://127.0.0.1:8002"
$env:FREVIA_AI_URL = "http://127.0.0.1:8002"
$env:FREVIA_LOCAL_AI_MODERATION_URL = "http://127.0.0.1:8000/api/v1"
$env:FREVIA_LOCAL_AI_SERVICE_URL = "http://127.0.0.1:8001"
$env:FREVIA_LOCAL_AI_MATCHING_URL = "http://127.0.0.1:8002"

if ($LocalDb) {
  # Load non-DB secrets from .env.docker (or Infisical fallback), then force local PostgreSQL 17
  $envDockerPath = Join-Path $workspaceRoot ".env.docker"
  $localEnvMap = Load-EnvFileIntoMap -FilePath $envDockerPath
  if ($localEnvMap.Count -eq 0) {
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    $rawApi = & cmd /c "cd /d `"$freviaRoot`" && infisical export --env=dev --path=/api --format=dotenv 2>nul"
    $rawWeb = & cmd /c "cd /d `"$freviaRoot`" && infisical export --env=dev --path=/web --format=dotenv 2>nul"
    $ErrorActionPreference = $prevEap
    foreach ($line in @($rawApi) + @($rawWeb)) {
      if (-not $line -or $line.Trim().StartsWith('#')) { continue }
      $idx = $line.IndexOf('=')
      if ($idx -le 0) { continue }
      $k = $line.Substring(0, $idx).Trim()
      $v = $line.Substring($idx + 1).Trim().Trim("'").Trim('"')
      $localEnvMap[$k] = $v
    }
  }
  foreach ($k in $localEnvMap.Keys) {
    [System.Environment]::SetEnvironmentVariable($k, $localEnvMap[$k], "Process")
  }

  $localPgUrl = Get-LocalPgUrl
  $env:DATABASE_URL = $localPgUrl
  $env:DIRECT_URL = $localPgUrl
  $env:PORT = "3002"
  $env:NODE_ENV = "development"
  $env:APP_URL = "http://localhost:3001"
  $env:NEXT_URL = "http://localhost:3001"
  $env:NESTJS_API_URL = "http://localhost:3002"
  $env:NEXT_PUBLIC_SOCKET_URL = "http://localhost:3002"
  $env:AI_MODERATION_URL = "http://127.0.0.1:8000/api/v1"
  $env:AI_SERVICE_URL = "http://127.0.0.1:8001"
  $env:FREVIA_AI_MATCHING_URL = "http://127.0.0.1:8002"
  $env:FREVIA_AI_URL = "http://127.0.0.1:8002"

  Write-Host "[dev:all] Starting turbo dev:local (web :3001 + api :3002) with LOCAL PostgreSQL 17..." -ForegroundColor Green
  pnpm exec turbo run dev:local
  exit $LASTEXITCODE
}

Write-Host "[dev:all] Starting turbo dev (web + api)..." -ForegroundColor Cyan
pnpm run dev
exit $LASTEXITCODE
