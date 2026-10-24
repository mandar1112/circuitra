$ErrorActionPreference = 'Stop'
$model = 'qwen3.5:4b-q4_K_M'

Write-Host 'Circuitra AI model setup' -ForegroundColor Cyan
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
    throw 'Ollama is not installed or is not in PATH. Install it from https://ollama.com/download and reopen PowerShell.'
}

$ollama = Get-Process -Name 'ollama' -ErrorAction SilentlyContinue
try {
    Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/tags' -TimeoutSec 3 | Out-Null
} catch {
    Write-Host 'Ollama API is not responding. Start the Ollama desktop app, then run this script again.' -ForegroundColor Yellow
    throw
}

Write-Host "Pulling $model (this is a multi-GB download)..." -ForegroundColor Cyan
ollama pull $model
if ($LASTEXITCODE -ne 0) { throw "Failed to pull $model" }

$envPath = Join-Path $PSScriptRoot '.env'
$examplePath = Join-Path $PSScriptRoot '.env.example'
if (-not (Test-Path $envPath)) {
    Copy-Item $examplePath $envPath
}
$content = Get-Content $envPath -Raw
if ($content -match '(?m)^AI_MODEL=.*$') {
    $content = [regex]::Replace($content, '(?m)^AI_MODEL=.*$', "AI_MODEL=$model")
} else {
    $content += "`r`nAI_MODEL=$model`r`n"
}
if ($content -match '(?m)^AI_NUM_CTX=.*$') {
    $content = [regex]::Replace($content, '(?m)^AI_NUM_CTX=.*$', 'AI_NUM_CTX=4096')
} else {
    $content += "`r`nAI_NUM_CTX=4096`r`n"
}
Set-Content -Path $envPath -Value $content -Encoding UTF8
Write-Host "Configured AI_MODEL=$model in .env" -ForegroundColor Green
Write-Host 'Next: run .\run_backend.ps1, then open http://127.0.0.1:8000/docs' -ForegroundColor Green
Write-Host 'If memory use is too high on a 4 GB GPU, change AI_MODEL to qwen3.5:2b-q4_K_M and run ollama pull qwen3.5:2b-q4_K_M.' -ForegroundColor Yellow
