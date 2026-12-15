@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File ".\xampp.ps1"
if errorlevel 1 (
 pause
 exit /b 1
)
