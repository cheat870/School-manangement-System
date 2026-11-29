$ErrorActionPreference = 'SilentlyContinue'
$RootDir = Split-Path -Parent $PSScriptRoot
$LogDir = Join-Path $RootDir 'logs'

function Stop-ProcessTree([int]$ParentId) {
  $children = Get-CimInstance Win32_Process | Where-Object { $_.ParentProcessId -eq $ParentId }
  foreach ($child in $children) {
    Stop-ProcessTree -ParentId $child.ProcessId
  }
  Stop-Process -Id $ParentId -Force -ErrorAction SilentlyContinue
}

foreach ($pidFile in @('api-watchdog.pid', 'web-watchdog.pid')) {
  $path = Join-Path $LogDir $pidFile
  if (Test-Path $path) {
    $pidVal = (Get-Content $path | Select-Object -First 1).Trim()
    if ($pidVal -match '^\d+$') {
      Stop-ProcessTree -ParentId ([int]$pidVal)
    }
    Remove-Item $path -Force -ErrorAction SilentlyContinue
  }
}

# Clean up any leftover listeners on 5000 / 3001
foreach ($port in @(5000, 3001)) {
  $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  foreach ($c in $conns) {
    Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue
  }
}

Write-Host '[24x7] Stopped School.Api and School.Web services.'
