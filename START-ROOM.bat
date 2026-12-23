@echo off
title Muri
cd /d "%~dp0"
if not exist "node_modules\electron\dist\electron.exe" (
  echo.
  echo  First run: installing the Muri app. This takes about 2 minutes.
  echo.
  call npm install --no-audit --no-fund
  if not exist "node_modules\electron\dist\electron.exe" call node node_modules\electron\install.js
  if not exist "node_modules\electron\dist\electron.exe" (
    echo.
    echo  The install did not finish. Check your internet connection and run START-ROOM.bat again.
    pause
    exit /b 1
  )
)
start "" "node_modules\electron\dist\electron.exe" "%~dp0."
exit /b 0
