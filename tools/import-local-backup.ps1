param(
  [Parameter(Mandatory = $true, Position = 0)]
  [string]$BackupFile,
  [Parameter(Mandatory = $true, Position = 1)]
  [ValidateSet('--dry-run', '--commit')]
  [string]$Mode
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$jar = Join-Path $root 'backend\target\reservation-server-0.1.0.jar'
if (-not (Test-Path -LiteralPath $jar -PathType Leaf)) {
  throw 'Backend JAR not found. Run mvn -f backend/pom.xml package first.'
}
if (-not (Test-Path -LiteralPath $BackupFile -PathType Leaf)) {
  throw 'Backup file not found.'
}

& java -cp $jar vn.anyen.tools.LocalDataImportCli $BackupFile $Mode
exit $LASTEXITCODE
