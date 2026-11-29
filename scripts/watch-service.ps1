param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('Api', 'Web')]
  [string]$Service
)

$ErrorActionPreference = 'Continue'
$RootDir = Split-Path -Parent $PSScriptRoot
$LogDir = Join-Path $RootDir 'logs'
New-Item -ItemType Directory -Path $LogDir -Force | Out-Null

if ($Service -eq 'Api') {
  $WorkDir = Join-Path $RootDir 'src\School.Api'
  $TargetCmd = 'dotnet'
  $TargetArgs = @((Join-Path $WorkDir 'bin\Release\net9.0\School.Api.dll'), '--urls', 'http://localhost:5000', '--contentRoot', $WorkDir)
  $CheckPath = $TargetArgs[0]
  $LogFile = Join-Path $LogDir 'api-24x7.log'
  $Label = 'School.Api on http://localhost:5000'
} else {
  $WorkDir = Join-Path $RootDir 'src\School.Web'
  $TargetCmd = 'node'
  $TargetArgs = @((Join-Path $WorkDir 'node_modules\next\dist\bin\next'), 'start', '-p', '3001')
  $CheckPath = Join-Path $WorkDir '.next\BUILD_ID'
  $LogFile = Join-Path $LogDir 'web-24x7.log'
  $Label = 'School.Web on http://localhost:3001'
}

if (-not (Test-Path $CheckPath)) {
  throw "Missing build artifact '$CheckPath'. Run scripts/run-24x7.ps1 -Rebuild first."
}

Set-Location $WorkDir
while ($true) {
  $startMsg = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [WATCHDOG] Starting $Label..."
  Write-Host $startMsg
  Add-Content -Path $LogFile -Value $startMsg -Encoding utf8
  & $TargetCmd @TargetArgs 2>&1 | Tee-Object -FilePath $LogFile -Append
  $exitMsg = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [WATCHDOG] $Label exited ($LASTEXITCODE). Restarting in 3s..."
  Write-Host $exitMsg
  Add-Content -Path $LogFile -Value $exitMsg -Encoding utf8
  Start-Sleep -Seconds 3
}
