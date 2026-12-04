@echo off
title SA HMI - Server (port 3000)
cd /d "%~dp0"
echo.
echo  Starting ADS backend server...
echo  Press Ctrl+C to stop.
echo.
npm start
echo.
echo  Server stopped.
pause
