@echo off
title Restart Muri
cd /d "%~dp0"
rem For when the room is stuck. Closes this copy of Muri only, then opens it again. Nothing you wrote is lost.
powershell -NoProfile -Command "$d = (Resolve-Path '.\node_modules\electron\dist').Path; Get-Process electron -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($d) } | Stop-Process -Force"
timeout /t 2 /nobreak >nul
start "" "node_modules\electron\dist\electron.exe" "%~dp0."
exit /b 0
