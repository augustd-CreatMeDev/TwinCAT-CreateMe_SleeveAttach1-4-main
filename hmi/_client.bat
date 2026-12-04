@echo off
title SA HMI - Client (port 5173)
cd /d "%~dp0client"
echo.
echo  Starting Vite dev server...
echo  Press Ctrl+C to stop.
echo.
npm run dev
echo.
echo  Client stopped.
pause
