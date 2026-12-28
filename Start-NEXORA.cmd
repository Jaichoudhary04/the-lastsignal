@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo NEXORA online play needs Node.js 20.11 or later on the host computer.
  echo For solo play, open dist\index.html in Chrome or Edge.
  pause
  exit /b 1
)
echo Starting NEXORA at http://127.0.0.1:4173
node tools\serve.mjs
pause

