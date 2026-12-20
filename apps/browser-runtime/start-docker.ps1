$ErrorActionPreference = 'Stop'
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
Set-Location -LiteralPath $projectRoot
# Some Docker Desktop versions put Unicode working paths in a BuildKit ASCII header.
# Use the compatible builder for the one-click Windows entry point.
$env:DOCKER_BUILDKIT = '0'
$env:COMPOSE_BAKE = 'false'
$env:COMPOSE_DOCKER_CLI_BUILD = '0'
docker info --format '{{.OSType}}' 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    docker --context default info --format '{{.OSType}}' 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Please start Docker Desktop first.' }
    $env:DOCKER_CONTEXT = 'default'
}
docker compose up -d --build
if ($LASTEXITCODE -ne 0) { throw 'Docker startup failed. See the build log above.' }
Write-Host 'Workbench: http://localhost:3001'
