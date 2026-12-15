@echo off
setlocal
cd /d "%~dp0"
set "PHP=C:\xampp\php\php.exe"
if exist "%~d0\xampp\php\php.exe" set "PHP=%~d0\xampp\php\php.exe"
if not exist "%PHP%" set /p "PHP=Enter full path to XAMPP php.exe without quotes: "
if not exist "%PHP%" goto error
if not exist xampp.local.php copy /y xampp.example.php xampp.local.php >nul
if not exist xampp.local.php goto error
"%PHP%" -r "exit(PHP_VERSION_ID >= 80100 && extension_loaded('pdo_mysql') && extension_loaded('curl') ? 0 : 1);"
if errorlevel 1 (
 echo Enable pdo_mysql and curl in XAMPP PHP 8.1 or newer.
 goto error
)
"%PHP%" setup.php --check-owner
if "%errorlevel%"=="20" goto create
if errorlevel 1 goto error
goto serve
:create
powershell.exe -NoProfile -Command "$pw=Read-Host 'New admin password - 12 to 72 ASCII characters' -AsSecureString; [System.Net.NetworkCredential]::new('', $pw).Password | & $env:PHP setup.php; exit $LASTEXITCODE"
if errorlevel 1 goto error
:serve
echo Open http://127.0.0.1:8387/market/ in Chrome. Keep this window open.
"%PHP%" -S 127.0.0.1:8387 -t public commerce/router.php
if errorlevel 1 goto error
exit /b 0
:error
echo Check XAMPP MySQL, xampp.local.php and the PHP path.
pause
exit /b 1
