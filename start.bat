@echo off
title Elevator Request System - Standalone
echo ========================================================
echo  Elevator Request System - Standalone Launcher
echo ========================================================
echo.
echo [1/2] Starting Backend (Port 5000)...
start "Elevator Backend" cmd /k "cd /d %~dp0backend && npm install && npm start"
timeout /t 4 /nobreak >nul

echo [2/2] Starting Frontend (Port 5173)...
start "Elevator Frontend" cmd /k "cd /d %~dp0frontend && npm install && npm run dev"
timeout /t 3 /nobreak >nul

echo.
echo ========================================================
echo  Backend:  http://localhost:5000
echo  Frontend: http://localhost:5173
echo  Docker:   NOT REQUIRED
echo ========================================================
start http://localhost:5173
pause
