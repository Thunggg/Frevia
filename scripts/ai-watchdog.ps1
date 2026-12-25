param(
  [int]$IntervalSeconds = 30,
  [switch]$LocalDb
)

$ErrorActionPreference = 'Continue'

$freviaRoot = Split-Path -Parent $PSScriptRoot
$workspaceRoot = Split-Path -Parent $freviaRoot
$logDir = Join-Path $freviaRoot ".logs"
if (-not (Test-Path $logDir)) {
  New-Item -ItemType Directory -Path $logDir | Out-Null
}

$watchdogLog = Join-Path $logDir "ai-watchdog.log"
$pidFile = Join-Path $logDir "ai-watchdog.pid"

# Prevent duplicate watchdog instances
if (Test-Path $pidFile) {
  $oldPidRaw = (Get-Content $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
  if ($oldPidRaw -and ($oldPidRaw -as [int])) {
    $oldProc = Get-Process -Id ([int]$oldPidRaw) -ErrorAction SilentlyContinue
    if ($oldProc -and $oldProc.Id -ne $PID) {
      exit 0
    }
  }
}
Set-Content -Path $pidFile -Value $PID -Encoding ASCII

function Write-WatchLog {
  param([string]$Message)
  $ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
  Add-Content -Path $watchdogLog -Value "[$ts] $Message"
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

$cvExtraEnv = @{ PORT = "8002"; PYTHONPATH = $cvSrc; OLLAMA_KEEP_ALIVE = "-1"; HF_HUB_DISABLE_XET = "1" }
if ($LocalDb) {
  $localPgUrl = "postgresql://postgres:1233@127.0.0.1:5432/frevia"
  $envDockerPath = Join-Path $workspaceRoot ".env.docker"
  if (Test-Path $envDockerPath) {
    foreach ($line in (Get-Content $envDockerPath)) {
      if ($line -match '^\s*(DATABASE_URL|DIRECT_URL)\s*=\s*(.+)$') {
        $val = $Matches[2].Trim().Trim("'").Trim('"')
        if ($val -match 'host\.docker\.internal|127\.0\.0\.1|localhost') {
          $localPgUrl = $val -replace 'host\.docker\.internal', '127.0.0.1'
          break
        }
      }
    }
  }
  $cvExtraEnv["DATABASE_URL"] = $localPgUrl
} else {
  $cvEnvFile = Join-Path $cvDir ".env"
  $hasCvDb = (Test-Path $cvEnvFile) -and ((Select-String -Path $cvEnvFile -Pattern '^\s*(DATABASE_URL|DIRECT_URL)\s*=\s*\S+' -Quiet) -eq $true)
  if (-not $hasCvDb) {
    try {
      # Use cmd /c with `2>nul` so PowerShell 5.1 neither swallows `--` nor fails on Infisical stderr banners.
      $rawDb = & cmd /c "cd /d `"$freviaRoot`" && infisical export --env=dev --path=/api --format=dotenv 2>nul"
      foreach ($key in @("DATABASE_URL", "DIRECT_URL")) {
        $match = ($rawDb | Where-Object { $_ -match "^$key=.+" } | Select-Object -First 1)
        if ($match) {
          $val = ($match -replace "^$key=", "").Trim().Trim("'").Trim('"')
          if ($val -match '^postgres') {
            $cvExtraEnv["DATABASE_URL"] = $val
            break
          }
        }
      }
    } catch {}
  }
}

$now = Get-Date
$services = @(
  @{
    Name = "AIModerationContent"
    Port = 8000
    WorkingDir = $modDir
    HealthUrl = "http://127.0.0.1:8000/health"
    UvicornArgs = @("-u", "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8000", "--timeout-keep-alive", "75", "--workers", "1")
    ExtraEnv = @{ PORT = "8000" }
    Failures = 0
    StartedAt = $now
    GraceSeconds = 120
  },
  @{
    Name = "IDVerification"
    Port = 8001
    WorkingDir = $idDir
    HealthUrl = "http://127.0.0.1:8001/healthz"
    UvicornArgs = @("-u", "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8001", "--timeout-keep-alive", "75", "--workers", "1")
    ExtraEnv = @{ PORT = "8001" }
    Failures = 0
    StartedAt = $now
    GraceSeconds = 120
  },
  @{
    Name = "CVMatching"
    Port = 8002
    WorkingDir = $cvDir
    HealthUrl = "http://127.0.0.1:8002/healthz"
    UvicornArgs = @("-u", "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8002", "--timeout-keep-alive", "75", "--workers", "1")
    ExtraEnv = $cvExtraEnv
    Failures = 0
    StartedAt = $now
    GraceSeconds = 240
  }
)

function Test-Health {
  param([string]$Url)
  try {
    $req = [System.Net.HttpWebRequest]::Create($Url)
    $req.Method = "GET"
    $req.Timeout = 8000
    $req.ReadWriteTimeout = 8000
    $req.KeepAlive = $false
    $resp = $req.GetResponse()
    $code = [int]$resp.StatusCode
    $resp.Close()
    return ($code -ge 200 -and $code -lt 300)
  } catch {
    return $false
  }
}

function Test-PortListening {
  param([int]$Port)
  $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  return ($null -ne $conns -and @($conns).Count -gt 0)
}

function Stop-PortProcess {
  param([int]$Port)
  $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  if ($conns) {
    $pids = $conns | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($p in $pids) {
      if ($p -gt 4) {
        try {
          Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
        } catch {}
      }
    }
    Start-Sleep -Milliseconds 600
  }
}

function Restart-ServiceEntry {
  param([hashtable]$Svc)
  if (-not (Test-Path $Svc.WorkingDir)) {
    Write-WatchLog "SKIP $($Svc.Name): directory not found ($($Svc.WorkingDir))"
    return
  }
  Stop-PortProcess -Port $Svc.Port

  $slug = $Svc.Name.ToLower()
  $outLog = Join-Path $logDir "$slug.out.log"
  $errLog = Join-Path $logDir "$slug.err.log"

  $saved = @{}
  foreach ($k in $Svc.ExtraEnv.Keys) {
    $saved[$k] = [System.Environment]::GetEnvironmentVariable($k, "Process")
    [System.Environment]::SetEnvironmentVariable($k, $Svc.ExtraEnv[$k], "Process")
  }

  try {
    Start-Process -FilePath "python" `
      -ArgumentList $Svc.UvicornArgs `
      -WorkingDirectory $Svc.WorkingDir `
      -RedirectStandardOutput $outLog `
      -RedirectStandardError $errLog `
      -WindowStyle Hidden
    $Svc.StartedAt = Get-Date
    $Svc.Failures = 0
    Write-WatchLog "RESTARTED $($Svc.Name) on port $($Svc.Port)"
  } catch {
    Write-WatchLog "FAILED to restart $($Svc.Name): $($_.Exception.Message)"
  } finally {
    foreach ($k in $saved.Keys) {
      [System.Environment]::SetEnvironmentVariable($k, $saved[$k], "Process")
    }
  }
}

Write-WatchLog "Watchdog started (PID=$PID, interval=${IntervalSeconds}s) monitoring ports 8000, 8001, 8002."

while ($true) {
  Start-Sleep -Seconds $IntervalSeconds
  foreach ($svc in $services) {
    if (-not (Test-Path $svc.WorkingDir)) { continue }
    $ageSec = ((Get-Date) - $svc.StartedAt).TotalSeconds

    # Case 1: Port not listening at all (process crashed/exited) -> restart immediately after short 20s boot window
    if (-not (Test-PortListening -Port $svc.Port)) {
      if ($ageSec -lt 20) { continue }
      Write-WatchLog "CRASHED $($svc.Name) (port $($svc.Port) not listening) -> restarting immediately"
      Restart-ServiceEntry -Svc $svc
      continue
    }

    # Case 2: Port is listening -> ping health endpoint to keep warm & detect frozen server
    $ok = Test-Health -Url $svc.HealthUrl
    if ($ok) {
      if ($svc.Failures -gt 0) {
        Write-WatchLog "RECOVERED $($svc.Name) on port $($svc.Port)"
      }
      $svc.Failures = 0
    } else {
      # During startup warmup / heavy model download, do not kill a live listening server
      if ($ageSec -lt $svc.GraceSeconds) {
        continue
      }
      $svc.Failures += 1
      Write-WatchLog "WARN $($svc.Name) (port $($svc.Port)) busy/unresponsive ($($svc.Failures)/4)"
      if ($svc.Failures -ge 4) {
        Restart-ServiceEntry -Svc $svc
      }
    }
  }
}
