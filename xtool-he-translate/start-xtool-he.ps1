# Launches xTool Studio in Hebrew-translation mode (ASCII-only to avoid cmd encoding issues).
$ErrorActionPreference = 'Stop'
$port = 9222

$candidates = @(
  (Join-Path $env:LOCALAPPDATA 'Programs\xTool Studio\xTool Studio.exe'),
  'C:\Program Files\xTool Studio\xTool Studio.exe'
)
$exe = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $exe) { Write-Host 'xTool Studio.exe not found' -ForegroundColor Red; exit 1 }

$running = Get-Process 'xTool Studio' -ErrorAction SilentlyContinue
if ($running) {
  Write-Host 'xTool Studio is running. Closing it to enable translation mode...' -ForegroundColor Yellow
  Write-Host '(If you have unsaved work, press Ctrl+C now and save first.)' -ForegroundColor Yellow
  Start-Sleep -Seconds 3
  $running | Stop-Process -Force
  Start-Sleep -Seconds 2
}

Write-Host "Launching xTool Studio (debug mode, port $port)..." -ForegroundColor Cyan
Start-Process $exe -ArgumentList "--remote-debugging-port=$port"
Start-Sleep -Seconds 5

Write-Host 'Injecting Hebrew translation... keep this window open.' -ForegroundColor Cyan
node (Join-Path $PSScriptRoot 'inject.js')
