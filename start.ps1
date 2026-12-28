[CmdletBinding()]
param(
    [string]$ApiPath,
    [string]$PostgresBin,
    [ValidateRange(1024, 65535)][int]$DatabasePort = 55440,
    [switch]$SetupOnly
)

$ErrorActionPreference = 'Stop'
if (!$ApiPath) { $ApiPath = Join-Path $PSScriptRoot '../trail-conditions-api' }
$ApiPath = (Resolve-Path -LiteralPath $ApiPath).Path
if (!$PostgresBin) { $PostgresBin = Join-Path $ApiPath '.venv/postgresql/pgsql/bin' }
$python = Join-Path $ApiPath '.venv/Scripts/python.exe'
$state = Join-Path $PSScriptRoot '.local/startup'
$data = Join-Path $state 'postgres'
$passwordFile = Join-Path $state 'database-password'
$apiProcess = $null
$startedDatabase = $false
$savedEnvironment = @{}
foreach ($name in @('Path', 'TRAIL_DATABASE_URL', 'TRAIL_REDIS_URL', 'TRAIL_API_TARGET', 'TRAIL_ENVIRONMENT', 'TRAIL_AUTH_ALLOWED_ORIGINS')) {
    $savedEnvironment[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
}

function Invoke-Checked([string]$Program, [string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed (exit $LASTEXITCODE)." }
}

function Assert-FreePort([int]$Port) {
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
    try { $listener.Start() }
    catch { throw "Port $Port is already in use. Stop the existing service and retry." }
    finally { $listener.Stop() }
}

try {
    foreach ($tool in @('pg_ctl.exe', 'initdb.exe', 'psql.exe', 'createdb.exe')) {
        if (!(Test-Path -LiteralPath (Join-Path $PostgresBin $tool))) {
            throw "Missing $tool. Install PostgreSQL with PostGIS and pass -PostgresBin <bin directory>."
        }
    }
    if (!(Test-Path -LiteralPath $python)) {
        throw "Missing $python. Create the API virtual environment and install it with: python -m pip install -e '$ApiPath'"
    }
    if (!$SetupOnly) {
        $nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
        if (!$nodeCommand) {
            $nodeDirectories = @(
                "$env:ProgramFiles\nodejs",
                "$env:LOCALAPPDATA\Programs\nodejs",
                "$env:USERPROFILE\scoop\apps\nodejs\current",
                "$env:USERPROFILE\scoop\apps\nodejs-lts\current",
                "$env:USERPROFILE\.volta\bin",
                $env:NVM_SYMLINK,
                $env:FNM_MULTISHELL_PATH
            )
            foreach ($directory in $nodeDirectories) {
                if ($directory -and (Test-Path -LiteralPath (Join-Path $directory 'node.exe'))) {
                    $env:Path = "$directory;$env:Path"
                    $nodeCommand = Get-Command node.exe -ErrorAction Stop
                    break
                }
            }
        }
        if (!$nodeCommand) { throw 'Node could not be found on PATH or in standard Windows install locations. In Git Bash, run node --version and type -a node to check your installation.' }
        $node = $nodeCommand.Source
        $nodeVersion = & $node --version
        if ($LASTEXITCODE -ne 0 -or $nodeVersion -notmatch '^v(\d+)\.' -or [int]$Matches[1] -lt 24) {
            throw "This project requires Node 24 or newer. Found $nodeVersion at $node."
        }
        Write-Host "Using Node $nodeVersion from $node"
        Assert-FreePort 8000
        Assert-FreePort 5173
    }
    New-Item -ItemType Directory -Force -Path $state | Out-Null
    if (!(Test-Path -LiteralPath $passwordFile)) {
        if (Test-Path -LiteralPath (Join-Path $data 'PG_VERSION')) {
            throw 'The database password file is missing. Restore it before starting this database.'
        }
        $bytes = New-Object byte[] 32
        $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
        [System.IO.File]::WriteAllText($passwordFile, ([BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()))
    }
    $password = [System.IO.File]::ReadAllText($passwordFile).Trim()
    $env:TRAIL_DATABASE_URL = "postgresql+psycopg://trail_dev:${password}@127.0.0.1:${DatabasePort}/trail_conditions"
    # Redis remains optional; honor any existing Redis configuration.
    $env:TRAIL_ENVIRONMENT = 'development'
    $env:TRAIL_AUTH_ALLOWED_ORIGINS = '["http://127.0.0.1:8000","http://localhost:8000","http://127.0.0.1:5173","http://localhost:5173"]'
    $env:TRAIL_API_TARGET = 'http://127.0.0.1:8000'
    if (!(Test-Path -LiteralPath (Join-Path $data 'PG_VERSION'))) {
        Invoke-Checked (Join-Path $PostgresBin 'initdb.exe') @('-D', $data, '-U', 'trail_dev', '--encoding=UTF8', '--locale=C', '--auth=scram-sha-256', "--pwfile=$passwordFile")
    }
    & (Join-Path $PostgresBin 'pg_ctl.exe') status -D $data *> $null
    if ($LASTEXITCODE -ne 0) {
        Assert-FreePort $DatabasePort
        # Start hidden and keep the server independent of the pg_ctl process.
        $pgOptions = "-h 127.0.0.1 -p $DatabasePort"
        $pgStart = Start-Process -FilePath (Join-Path $PostgresBin 'pg_ctl.exe') -ArgumentList @('start', '-D', "`"$data`"", '-l', "`"$(Join-Path $state 'postgres.log')`"", '-o', "`"$pgOptions`"", '-w') -WindowStyle Hidden -PassThru
        $pgStart.WaitForExit()
        if ($pgStart.ExitCode -ne 0) { throw "PostgreSQL failed to start. See $state/postgres.log" }
        $startedDatabase = $true
    }
    Push-Location $ApiPath
    try {
        # Use the URL through Settings so credentials never appear in command arguments.
        $databaseSetup = @'
from sqlalchemy import create_engine, text
from trail_conditions.config import get_settings
url = get_settings().database_url.get_secret_value()
engine = create_engine(url.rsplit('/', 1)[0] + '/postgres', isolation_level='AUTOCOMMIT')
with engine.connect() as connection:
    if not connection.scalar(text("SELECT 1 FROM pg_database WHERE datname = 'trail_conditions'")):
        connection.execute(text('CREATE DATABASE trail_conditions'))
engine.dispose()
engine = create_engine(url)
with engine.begin() as connection:
    connection.execute(text('CREATE EXTENSION IF NOT EXISTS postgis'))
engine.dispose()
'@
        $databaseSetupPath = Join-Path $state 'setup-database.py'
        [System.IO.File]::WriteAllText($databaseSetupPath, $databaseSetup)
        Invoke-Checked $python @($databaseSetupPath)
        Invoke-Checked $python @('-m', 'alembic', 'upgrade', 'head')
        Invoke-Checked $python @('-m', 'trail_conditions.seed')
        Invoke-Checked $python @('-c', 'from trail_conditions.health import database_ready; assert database_ready()')
        if ($SetupOnly) { Write-Host 'Database setup and readiness check passed.'; return }
        $apiProcess = Start-Process -FilePath $python -ArgumentList @('-m', 'uvicorn', 'trail_conditions.main:app', '--host', '127.0.0.1', '--port', '8000') -WorkingDirectory $ApiPath -WindowStyle Hidden -RedirectStandardOutput (Join-Path $state 'api.log') -RedirectStandardError (Join-Path $state 'api-error.log') -PassThru
    } finally { Pop-Location }
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        if ($apiProcess.HasExited) { throw "API exited. See $state/api-error.log" }
        try {
            $response = Invoke-RestMethod 'http://127.0.0.1:8000/ready' -TimeoutSec 2
            if ($response.status -eq 'ready') { $ready = $true; break }
        } catch { Start-Sleep -Milliseconds 500 }
    }
    if (!$ready) { throw "API readiness timed out. See $state/api-error.log" }
    Push-Location $PSScriptRoot
    try {
        if (!(Test-Path 'node_modules/.modules.yaml') -or !(Test-Path 'node_modules/vite/bin/vite.js')) {
            $pnpmCommand = Get-Command pnpm.cmd -ErrorAction SilentlyContinue
            if ($pnpmCommand) {
                Invoke-Checked $pnpmCommand.Source @('install', '--frozen-lockfile')
            } else {
                $npxCommand = Get-Command npx.cmd -ErrorAction SilentlyContinue
                if (!$npxCommand) { throw 'Dependency installation requires npm/npx. Install Node.js 24 or newer with npm, reopen the VS Code terminal, and retry.' }
                $packageManager = (Get-Content (Join-Path $PSScriptRoot 'package.json') -Raw | ConvertFrom-Json).packageManager
                Write-Host "Installing frontend dependencies using npx $packageManager..."
                Invoke-Checked $npxCommand.Source @('--yes', $packageManager, 'install', '--frozen-lockfile')
            }
        }
        Write-Host 'API ready: http://127.0.0.1:8000/docs'
        Write-Host 'Web app: http://127.0.0.1:5173 (Ctrl+C to stop)'
        Invoke-Checked $node @('node_modules/vite/bin/vite.js')
    } finally { Pop-Location }
} finally {
    if ($apiProcess -and !$apiProcess.HasExited) { Stop-Process -Id $apiProcess.Id }
    if ($startedDatabase) {
        & (Join-Path $PostgresBin 'pg_ctl.exe') stop -D $data -m fast -w
    }
    foreach ($name in $savedEnvironment.Keys) {
        [Environment]::SetEnvironmentVariable($name, $savedEnvironment[$name], 'Process')
    }
}
