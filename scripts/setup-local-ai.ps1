$ErrorActionPreference = 'Stop'

function Set-Or-AddEnvLine {
    param(
        [Parameter(Mandatory = $true)][string[]]$Lines,
        [Parameter(Mandatory = $true)][string]$Key,
        [Parameter(Mandatory = $true)][string]$Value
    )
    $prefix = "$Key="
    for ($i = 0; $i -lt $Lines.Length; $i++) {
        if ($Lines[$i].StartsWith($prefix)) {
            $Lines[$i] = "$prefix$Value"
            return ,$Lines
        }
    }
    return ,($Lines + "$prefix$Value")
}

function New-SecureSecret {
    $bytes = New-Object byte[] 48
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    return [Convert]::ToBase64String($bytes)
}

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$envPath = Join-Path $projectRoot '.env'
$envExamplePath = Join-Path $projectRoot '.env.example'
$nodeModulesPath = Join-Path $projectRoot 'node_modules'

if (-not (Test-Path $envPath)) {
    if (Test-Path $envExamplePath) {
        Copy-Item -LiteralPath $envExamplePath -Destination $envPath -Force
        Write-Host ".env created from .env.example" -ForegroundColor Green
    } else {
        New-Item -Path $envPath -ItemType File | Out-Null
        Write-Host ".env created" -ForegroundColor Green
    }
}

$lines = Get-Content -Path $envPath
if (-not $lines) { $lines = @() }

$openAiLine = ($lines | Where-Object { $_ -like 'OPENAI_API_KEY=*' } | Select-Object -First 1)
$openAiKey = ''
if ($openAiLine) {
    $openAiKey = ($openAiLine -replace '^OPENAI_API_KEY=', '').Trim()
}

if (-not $openAiKey) {
    Write-Host ""
    Write-Host "OpenAI API key topilmadi." -ForegroundColor Yellow
    Write-Host "ChatGPT darajasida AI ishlashi uchun API key kiriting." -ForegroundColor Yellow
    $inputKey = Read-Host "OPENAI_API_KEY ni kiriting (skiplash uchun bo'sh qoldiring)"
    if ($inputKey) {
        $lines = Set-Or-AddEnvLine -Lines $lines -Key 'OPENAI_API_KEY' -Value $inputKey
        Write-Host "OPENAI_API_KEY saqlandi." -ForegroundColor Green
    } else {
        Write-Host "API key kiritilmadi. AI fallback rejimida ishlaydi." -ForegroundColor Yellow
    }
}

$jwtLine = ($lines | Where-Object { $_ -like 'JWT_SECRET=*' } | Select-Object -First 1)
$jwtSecret = ''
if ($jwtLine) {
    $jwtSecret = ($jwtLine -replace '^JWT_SECRET=', '').Trim()
}
if (-not $jwtSecret -or $jwtSecret -eq 'change_me' -or $jwtSecret -eq 'dev_secret_change_me') {
    $newSecret = New-SecureSecret
    $lines = Set-Or-AddEnvLine -Lines $lines -Key 'JWT_SECRET' -Value $newSecret
    Write-Host "JWT_SECRET avtomatik yangilandi." -ForegroundColor Green
}

Set-Content -Path $envPath -Value $lines -Encoding UTF8

if (-not (Test-Path $nodeModulesPath)) {
    Write-Host "Dependencies o'rnatilmoqda (npm install)..." -ForegroundColor Cyan
    Push-Location $projectRoot
    try {
        npm install
    } finally {
        Pop-Location
    }
}

Write-Host "Setup yakunlandi." -ForegroundColor Green
