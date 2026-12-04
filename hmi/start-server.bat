@echo off
title Sleeve Attach HMI - Server
cd /d "%~dp0"

echo.
echo ============================================================
echo  Sleeve Attach 1.4 HMI  ^|  LOCAL SERVER MODE
echo  Runs on the PLC machine - open http://localhost:3000
echo ============================================================
echo.

:: ── Install deps if missing ───────────────────────────────────────────────────
if not exist "node_modules" (
    echo [1/3] Installing server dependencies...
    call npm install
    echo.
)

if not exist "client\node_modules" (
    echo [2/3] Installing client dependencies...
    cd client
    call npm install
    cd ..
    echo.
)

:: ── Build the client (production bundle served by Express) ────────────────────
echo [3/3] Building client...
cd client
call npm run build
if errorlevel 1 (
    echo.
    echo  ERROR: Client build failed. Fix the errors above and try again.
    pause
    exit /b 1
)
cd ..

echo.
echo ============================================================
echo  Starting server...
echo ============================================================
echo.

npm start

echo.
echo  Server stopped.
pause
