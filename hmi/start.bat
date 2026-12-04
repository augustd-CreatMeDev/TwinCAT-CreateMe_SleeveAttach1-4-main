@echo off
title Sleeve Attach HMI
cd /d "%~dp0"

echo ============================================================
echo  Sleeve Attach HMI Launcher
echo ============================================================
echo.

:: Install server deps if missing
if not exist "node_modules" (
    echo Installing server dependencies...
    call npm install
)

:: Install client deps if missing
if not exist "client\node_modules" (
    echo Installing client dependencies...
    cd client
    call npm install
    cd ..
)

echo.
echo Starting servers...
start "SA HMI - Server" cmd /k call "%~dp0_server.bat"
start "SA HMI - Client" cmd /k call "%~dp0_client.bat"

echo Waiting for servers to start...
timeout /t 5 /nobreak
start http://localhost:5173

echo.
echo Done - HMI running at http://localhost:5173
echo Close the two server windows to stop.
pause
