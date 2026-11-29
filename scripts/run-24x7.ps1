param(
  [switch]$Rebuild
)

$ErrorActionPreference = 'Stop'
$RootDir = Split-Path -Parent $PSScriptRoot
$ApiDir = Join-Path $RootDir 'src\School.Api'
$WebDir = Join-Path $RootDir 'src\School.Web'
$LogDir = Join-Path $RootDir 'logs'
$ApiDll = Join-Path $ApiDir 'bin\Release\net9.0\School.Api.dll'
$WebBuildId = Join-Path $WebDir '.next\BUILD_ID'
$WatchScript = Join-Path $PSScriptRoot 'watch-service.ps1'

New-Item -ItemType Directory -Path $LogDir -Force | Out-Null

# Stop any prior 24/7 watchdogs cleanly before restarting
$StopScript = Join-Path $PSScriptRoot 'stop-24x7.ps1'
if (Test-Path $StopScript) {
  & $StopScript
}

if ($Rebuild -or -not (Test-Path $ApiDll)) {
  Write-Host '[24x7] Building School.Api (Release)...'
  dotnet build (Join-Path $ApiDir 'School.Api.csproj') -c Release
  if ($LASTEXITCODE -ne 0) { throw 'School.Api Release build failed.' }
}

if ($Rebuild -or -not (Test-Path $WebBuildId)) {
  Write-Host '[24x7] Building School.Web (Production)...'
  Push-Location $WebDir
  try {
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'School.Web production build failed.' }
  } finally {
    Pop-Location
  }
}

$apiProc = Start-Process -FilePath 'powershell.exe' -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$WatchScript`" -Service Api" -WindowStyle Hidden -PassThru
$webProc = Start-Process -FilePath 'powershell.exe' -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$WatchScript`" -Service Web" -WindowStyle Hidden -PassThru

$apiProc.Id | Set-Content -Path (Join-Path $LogDir 'api-watchdog.pid')
$webProc.Id | Set-Content -Path (Join-Path $LogDir 'web-watchdog.pid')

Write-Host "[24x7] Started API Watchdog PID=$($apiProc.Id), Web Watchdog PID=$($webProc.Id)"

$ready = $false
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 1
  $apiUp = Get-NetTCPConnection -LocalPort 5000 -State Listen -ErrorAction SilentlyContinue
  $webUp = Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue
  if ($apiUp -and $webUp) {
    $ready = $true
    break
  }
}

if (-not $ready) {
  throw 'Timed out waiting for ports 5000 and 3001 to start listening. Check logs/ folder.'
}

Write-Host '[24x7] Both School.Api (http://localhost:5000) and School.Web (http://localhost:3001) are LIVE with auto-restart watchdogs!'
