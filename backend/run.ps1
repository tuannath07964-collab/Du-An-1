param([int]$Port=8081)
$ErrorActionPreference = 'Stop'
$runtimeDirectory = Join-Path $env:TEMP "AnYen-backend-$Port"
New-Item -ItemType Directory -Path $runtimeDirectory -Force | Out-Null
if (-not $env:ANYEN_DB_URL -and -not $env:ANYEN_STAFF_KEY) {
    $keyPath = Join-Path $runtimeDirectory 'staff-key.txt'
    if (-not (Test-Path -LiteralPath $keyPath)) {
        [IO.File]::WriteAllText($keyPath,[Guid]::NewGuid().ToString('N'))
    }
    $env:ANYEN_STAFF_KEY = [IO.File]::ReadAllText($keyPath).Trim()
    Write-Host "Ma truy cap trang nhan vien: $keyPath"
}
$maven = Get-Command mvn.cmd -ErrorAction SilentlyContinue
$jar = Join-Path $PSScriptRoot 'target\reservation-server-0.1.0.jar'
if ($maven) {
    & $maven.Source -f (Join-Path $PSScriptRoot 'pom.xml') package
    if ($LASTEXITCODE) { throw 'Khong dong goi duoc backend bang Maven.' }
}
if (-not (Test-Path -LiteralPath $jar)) {
    throw 'Can Maven va JDK 21 de tao backend. Cai Maven hoac build backend/pom.xml truoc.'
}
if ($env:ANYEN_DB_URL) { $env:ANYEN_REQUIRE_DATABASE = 'true' }
& java -jar $jar $Port
exit $LASTEXITCODE

