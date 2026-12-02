[CmdletBinding()]
param(
  [string]$EnvFile = (Join-Path $PSScriptRoot '.env.production')
)

$ErrorActionPreference = 'Stop'
$composeFile = Join-Path $PSScriptRoot 'docker-compose.prod.yml'

if (-not (Test-Path -LiteralPath $composeFile -PathType Leaf)) {
  throw "Production Compose file not found: $composeFile"
}

if (-not (Test-Path -LiteralPath $EnvFile -PathType Leaf)) {
  throw "Production env file not found: $EnvFile. Copy .env.production.example and replace all placeholders."
}

$envValues = @{}
foreach ($line in Get-Content -LiteralPath $EnvFile) {
  if ($line -match '^\s*([^#=\s]+)\s*=\s*(.*?)\s*$') {
    $envValues[$Matches[1]] = $Matches[2].Trim('"').Trim("'")
  }
}

$composeText = Get-Content -LiteralPath $composeFile -Raw
$requiredVariables = @(
  [regex]::Matches($composeText, '\$\{([A-Za-z_][A-Za-z0-9_]*)\}') |
    ForEach-Object { $_.Groups[1].Value } |
    Sort-Object -Unique
)
foreach ($name in $requiredVariables) {
  if ([string]::IsNullOrWhiteSpace($envValues[$name])) {
    throw "Production environment value '$name' is missing."
  }
}

$placeholderNames = @(
  $envValues.GetEnumerator() |
    Where-Object { $_.Value -match 'CHANGE_ME|your-domain\.com|example\.com' } |
    ForEach-Object { $_.Key }
)
if ($placeholderNames.Count -gt 0) {
  throw "Production environment contains placeholder values: $($placeholderNames -join ', ')."
}

$requiredSecrets = @(
  'POSTGRES_PASSWORD',
  'DB_PASSWORD',
  'WORKER_DB_PASSWORD',
  'REDIS_PASSWORD',
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
  'PAYROLL_JWT_SECRET',
  'ANALYTICS_JWT_SECRET',
  'WORKER_JWT_SECRET'
)

foreach ($name in $requiredSecrets) {
  $value = $envValues[$name]
  if ($name -match 'JWT' -and $value.Length -lt 64) {
    throw "Production environment value '$name' must be at least 64 characters."
  }

  if ($name -match 'PASSWORD' -and ($value.Length -lt 16 -or $value -in @('postgres', 'redis', 'password'))) {
    throw "Production environment value '$name' must not use a weak or default password."
  }
}

$docker = Get-Command docker -ErrorAction Stop
$configOutput = & $docker.Source compose --env-file $EnvFile -f $composeFile config --format json
if ($LASTEXITCODE -ne 0) {
  throw 'Docker Compose could not validate the production configuration.'
}

$compose = ($configOutput -join [Environment]::NewLine) | ConvertFrom-Json
$services = $compose.services
$expectedPorts = @{
  backend = '3001'
  frontend = '3000'
  'payroll-engine' = '8001'
  analytics = '8002'
}

foreach ($name in $services.PSObject.Properties.Name) {
  if ($expectedPorts.ContainsKey($name)) {
    continue
  }

  $ports = @($services.$name.ports | Where-Object { $null -ne $_ })
  if ($ports.Count -gt 0) {
    throw "Service '$name' must not publish host ports."
  }
}

foreach ($name in $expectedPorts.Keys) {
  $ports = @($services.$name.ports | Where-Object { $null -ne $_ })
  $publishedPorts = @($ports | Where-Object {
    [string]$_.published -eq $expectedPorts[$name] -and
    [string]$_.target -eq $expectedPorts[$name]
  })
  if ($publishedPorts.Count -ne 1 -or $ports.Count -ne 1) {
    throw "Service '$name' must publish port $($expectedPorts[$name]) for configured external access."
  }
}

foreach ($name in @('postgres', 'redis', 'backend', 'frontend', 'payroll-engine', 'analytics')) {
  $healthcheck = $services.$name.healthcheck
  if ($null -eq $healthcheck -or $null -eq $healthcheck.test) {
    throw "Service '$name' must define a health check."
  }

  $testCommand = $healthcheck.test -join ' '
  $expectedHealthPath = switch ($name) {
    'backend' { 'http://localhost:3001/ready' }
    'frontend' { 'http://localhost:3000/' }
    'payroll-engine' { 'http://localhost:8001/health/ready' }
    'analytics' { 'http://localhost:8002/health/ready' }
    'postgres' { 'pg_isready' }
    'redis' { 'redis-cli' }
  }
  if ($testCommand -notlike "*$expectedHealthPath*") {
    throw "Service '$name' health check does not target the expected readiness check."
  }
}

Write-Output 'Production environment and Compose configuration are valid.'
Write-Output 'PostgreSQL and Redis have no published host ports; required application ports and health checks are configured.'
