@echo off
setlocal
cd /d %~dp0

powershell -ExecutionPolicy Bypass -File ".\scripts\setup-local-ai.ps1"
if errorlevel 1 (
    echo.
    echo Setup failed. Please check errors and try again.
    pause
    exit /b 1
)

start "SmartQuiz Server" cmd /k "cd /d %~dp0 && npm run dev"
