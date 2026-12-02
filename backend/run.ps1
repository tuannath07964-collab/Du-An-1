param([int]$Port=8081)
$ErrorActionPreference = 'Stop'
$jdkCandidates = @($env:JAVA_HOME) + @(Get-ChildItem "$env:ProgramFiles\Java\jdk-*" -Directory -ErrorAction SilentlyContinue | Sort-Object Name -Descending | ForEach-Object FullName)
$jdk = $jdkCandidates | Where-Object { $_ -and (Test-Path -LiteralPath (Join-Path $_ 'bin\javac.exe')) } | Select-Object -First 1
if ($jdk) {
    $compiler = Join-Path $jdk 'bin\javac.exe'
    $runtime = Join-Path $jdk 'bin\java.exe'
} else {
    $compiler = (Get-Command javac.exe).Source
    $runtime = (Get-Command java.exe).Source
}
$classes = Join-Path $env:TEMP "AnYen-backend-$Port\classes"
New-Item -ItemType Directory -Path $classes -Force | Out-Null
$sources = @(Get-ChildItem (Join-Path $PSScriptRoot 'src\main\java') -Recurse -Filter '*.java' | ForEach-Object FullName)
& $compiler --release 21 -encoding UTF-8 -d $classes @sources
if ($LASTEXITCODE) { throw 'Khong bien dich duoc backend. Can JDK 21.' }
if (-not $env:ANYEN_STAFF_KEY) {
    $keyPath = Join-Path (Split-Path $classes) 'staff-key.txt'
    if (-not (Test-Path -LiteralPath $keyPath)) {
        [IO.File]::WriteAllText($keyPath,[Guid]::NewGuid().ToString('N'))
    }
    $env:ANYEN_STAFF_KEY = [IO.File]::ReadAllText($keyPath).Trim()
    Write-Host "Ma truy cap trang nhan vien: $keyPath"
}
$resources = Join-Path $PSScriptRoot 'src\main\resources'
& $runtime -cp "$classes;$resources" vn.anyen.Server $Port
exit $LASTEXITCODE

