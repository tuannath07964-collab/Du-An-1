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
    throw 'Can Maven va JDK 25 de tao backend. Cai Maven hoac build backend/pom.xml truoc.'
}
$javaExecutable = if ($env:JAVA_HOME) {
    Join-Path $env:JAVA_HOME 'bin\java.exe'
} else {
    (Get-Command java.exe -ErrorAction Stop).Source
}
if (-not (Test-Path -LiteralPath $javaExecutable)) {
    throw 'Khong tim thay java.exe trong JAVA_HOME.'
}
$javaVersionOutput = (& $javaExecutable -version 2>&1 | Out-String)
if ($javaVersionOutput -notmatch 'version\s+"?(?<major>\d+)') {
    throw "Khong xac dinh duoc phien ban Java: $javaVersionOutput"
}
if ([int]$Matches['major'] -lt 25) {
    throw "Can JDK 25 tro len; phien ban dang chon la Java $($Matches['major']). Hay dat JAVA_HOME toi JDK 25."
}
if ($env:ANYEN_DB_URL) { $env:ANYEN_REQUIRE_DATABASE = 'true' }
& $javaExecutable -jar $jar $Port
exit $LASTEXITCODE

