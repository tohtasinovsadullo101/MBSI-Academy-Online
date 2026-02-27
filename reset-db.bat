@echo off
start "SmartQuiz Reset DB" cmd /k "cd /d %~dp0 && npm run reset:db"
