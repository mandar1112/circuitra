$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path '.venv\Scripts\python.exe')) {
    throw 'Virtual environment missing. Run: py -3.12 -m venv .venv; .\.venv\Scripts\Activate.ps1; pip install -r requirements.txt'
}
& '.\.venv\Scripts\python.exe' -m app
