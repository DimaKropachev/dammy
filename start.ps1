param([string]$PgBin = 'C:\Program Files\PostgreSQL\18\bin', [int]$Port=38172, [int]$DbPort=26481, [switch]$SkipBuild)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Force .local | Out-Null
if (!$SkipBuild) {
    npm.cmd ci --prefix web --no-audit --no-fund
    if ($LASTEXITCODE) {throw 'npm ci failed'}
    npm.cmd run build --prefix web
    if ($LASTEXITCODE) {throw 'UI build failed'}
    go build -o .local/printly.exe ./cmd/server
    if ($LASTEXITCODE) {throw 'Go build failed'}
}
foreach($file in @('db.key','admin.key','manager.key')) {
    if (!(Test-Path ".local/$file")) {
        [IO.File]::WriteAllText("$PSScriptRoot\.local\$file",[guid]::NewGuid().ToString('N'))
    }
}
if (!(Test-Path .local/db/PG_VERSION)) {
    & "$PgBin/initdb.exe" -D .local/db -U printly -A scram-sha-256 --pwfile=.local/db.key -E UTF8 --locale=C
    if ($LASTEXITCODE) {throw 'initdb failed'}
}
& "$PgBin/pg_ctl.exe" -D .local/db status | Out-Null
$owned=$LASTEXITCODE -ne 0
if ($owned) {
    & "$PgBin/pg_ctl.exe" -D .local/db -l .local/db.log -o "-h 127.0.0.1 -p $DbPort -B 128MB -N 40" start
    if ($LASTEXITCODE) {throw 'Postgres failed. See .local/db.log'}
}
try {
    $key=Get-Content .local/db.key -Raw
    $env:DATABASE_URL="postgres://printly:$key@127.0.0.1:$DbPort/postgres?sslmode=disable"
    $env:ADMIN_EMAIL='admin@printly.local'
    $env:ADMIN_PASSWORD=Get-Content .local/admin.key -Raw
    $env:MANAGER_EMAIL='manager@dammi.local'
    $env:MANAGER_PASSWORD=Get-Content .local/manager.key -Raw
    $env:DEMO_SMS='true'
    $env:ADDR="127.0.0.1:$Port"
    & .local/printly.exe
} finally {
    if ($owned) { & "$PgBin/pg_ctl.exe" -D .local/db stop -m fast }
}
