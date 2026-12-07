@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not installed on this computer.
  echo   Install it once from https://nodejs.org  (the big green LTS button),
  echo   then double-click this file again.
  echo.
  pause
  exit /b
)
echo.
echo   HSK Games is starting. Your browser will open in a moment.
echo   Keep this window open while you play. Close it to stop the game.
echo.
start "" http://localhost:3000
node server.js
pause
