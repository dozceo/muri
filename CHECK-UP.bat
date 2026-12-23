@echo off
title Muri check-up
cd /d "%~dp0"
rem Muri walks through the room, takes a picture at each stop and writes a report. Start Muri first.
start "" "node_modules\electron\dist\electron.exe" "%~dp0." --check-up
exit /b 0
