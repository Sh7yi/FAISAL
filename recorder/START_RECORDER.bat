@echo off
title ATLAS recorder
cd /d "%~dp0"
set "NODE=node"
where node >nul 2>nul
if not errorlevel 1 goto version
set "NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if exist "%NODE%" goto version
echo The recorder needs the free program Node.js, version 22 or newer.
echo Install it from https://nodejs.org and start this file again.
pause
exit /b 1
:version
"%NODE%" -e "process.exit(+process.versions.node.split('.')[0]>=22?0:1)"
if errorlevel 1 (
  echo This Node.js is too old. Install version 22 or newer from https://nodejs.org and start this file again.
  pause
  exit /b 1
)
"%NODE%" recorder.mjs
pause
