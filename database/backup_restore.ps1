<#
.SYNOPSIS
    Backup and Restore automation script for SchoolManagementSystem MySQL database.
.DESCRIPTION
    Provides automated mysqldump backup with timestamps, and restoration procedures.
#>

param(
    [Parameter(Mandatory=$true)]
    [ValidateSet("backup", "restore")]
    [string]$Action,

    [string]$BackupFile = "",
    [string]$DbUser = "root",
    [string]$DbPassword = "",
    [string]$DbName = "SchoolManagementSystem",
    [string]$DbHost = "127.0.0.1",
    [int]$DbPort = 3306
)

$MySqlDumpPath = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe"
$MySqlPath = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"
$BackupDir = Join-Path $PSScriptRoot "backups"

if (!(Test-Path $BackupDir)) {
    New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
}

if ($Action -eq "backup") {
    $Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
    $OutputFile = Join-Path $BackupDir "backup_${DbName}_${Timestamp}.sql"

    Write-Host "Creating backup of $DbName to $OutputFile..." -ForegroundColor Cyan

    $PasswordArg = if ($DbPassword) { "-p$DbPassword" } else { "" }
    & $MySqlDumpPath -h $DbHost -P $DbPort -u $DbUser $PasswordArg --routines --triggers --single-transaction --default-character-set=utf8mb4 $DbName > $OutputFile

    if ($LASTEXITCODE -eq 0) {
        Write-Host "Backup completed successfully: $OutputFile" -ForegroundColor Green
    } else {
        Write-Host "Backup failed with exit code $LASTEXITCODE" -ForegroundColor Red
    }
}
elseif ($Action -eq "restore") {
    if ([string]::IsNullOrWhiteSpace($BackupFile) -or !(Test-Path $BackupFile)) {
        Write-Host "Error: Valid BackupFile path must be provided for restore operation." -ForegroundColor Red
        exit 1
    }

    Write-Host "Restoring $DbName from $BackupFile..." -ForegroundColor Yellow

    $PasswordArg = if ($DbPassword) { "-p$DbPassword" } else { "" }
    & $MySqlPath -h $DbHost -P $DbPort -u $DbUser $PasswordArg --default-character-set=utf8mb4 $DbName < $BackupFile

    if ($LASTEXITCODE -eq 0) {
        Write-Host "Restore completed successfully." -ForegroundColor Green
    } else {
        Write-Host "Restore failed with exit code $LASTEXITCODE" -ForegroundColor Red
    }
}
