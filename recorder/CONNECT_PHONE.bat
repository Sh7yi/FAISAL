@echo off
title ATLAS: connect the phone
set "TS=%ProgramFiles%\Tailscale\tailscale.exe"
if not exist "%TS%" (
  echo Tailscale is not installed. Get it from https://tailscale.com/download and start this file again.
  pause
  exit /b 1
)
echo Step 1: sign in to Tailscale if a page or a link appears. Use the same account on the phone.
"%TS%" up
if errorlevel 1 (
  echo Tailscale did not connect. Open Tailscale from the Start menu, sign in, and start this file again.
  pause
  exit /b 1
)
echo Step 2: open the recorder for your own devices only. It is not put on the internet.
echo If Tailscale shows a link here, open it once and allow HTTPS.
"%TS%" serve --bg --https=8444 8790
echo.
echo Your address is the https line that ends in :8444. Put it and the key from the recorder window
echo into ATLAS on the phone: More, Recorder.
echo.
"%TS%" serve status
pause
