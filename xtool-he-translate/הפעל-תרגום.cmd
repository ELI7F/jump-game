@echo off
title xTool Studio - Hebrew Translation
echo Starting xTool Studio in Hebrew...
echo Keep this window open (you can minimize it). To stop: close this window.
powershell -ExecutionPolicy Bypass -NoProfile -File "%~dp0start-xtool-he.ps1"
echo.
echo Finished. You can close this window.
pause >nul
