@echo off
title TwinCAT HMI - Stop
echo ============================================================
echo  Sleeve Attach 1.4 HMI - Stopping all processes
echo ============================================================
echo.

echo [1/2] Killing Node.js processes...
taskkill /F /IM node.exe >nul 2>&1
if errorlevel 1 (
    echo [--] No Node.js processes were running.
) else (
    echo [OK] Node.js stopped.
)

echo [2/2] Freeing ports 3000 and 5173...
for /f "tokens=5" %%p in ('netstat -aon ^| findstr ":3000 " 2^>nul') do (
    taskkill /F /PID %%p >nul 2>&1
)
for /f "tokens=5" %%p in ('netstat -aon ^| findstr ":5173 " 2^>nul') do (
    taskkill /F /PID %%p >nul 2>&1
)
echo [OK] Ports cleared.

echo.
echo Done. You can now re-run start.bat safely.
echo.
pause
