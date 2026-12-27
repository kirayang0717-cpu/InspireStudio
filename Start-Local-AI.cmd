@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js 24 or 26 is required. Manual mode: open frontend\dist\InspireStudio.html
  pause
  exit /b 1
)
node.exe ".\local-ai\start.mjs" %1
if errorlevel 1 pause
