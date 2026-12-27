@echo off
title ATLAS recorder
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo The recorder needs the free program Node.js, version 22 or newer.
  echo Install it from https://nodejs.org and start this file again.
  pause
  exit /b 1
)
node recorder.mjs
pause
