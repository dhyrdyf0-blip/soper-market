$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

function Get-MySqlPort($file) {
    $server = $false
    foreach ($line in Get-Content -LiteralPath $file) {
        if ($line -match '^\s*\[([^\]]+)\]') { $server = $Matches[1] -eq 'mysqld' }
        if ($server -and $line -match '^\s*port\s*=\s*["'']?(\d+)') {
            $number = [int]$Matches[1]
            if ($number -lt 1 -or $number -gt 65535) { throw 'Invalid port in my.ini' }
            return $number
        }
    }
    return 3306
}

function Test-LocalPort($number) {
    $client = New-Object System.Net.Sockets.TcpClient
    try { return $client.ConnectAsync('127.0.0.1', $number).Wait(200) -and $client.Connected }
    catch { return $false }
    finally { $client.Dispose() }
}

function Start-Qitaf {
    $root = 'C:\xampp'
    if (!(Test-Path "$root\php\php.exe")) {
        $root = Read-Host 'Path to XAMPP folder (e.g. D:\xampp)'
    }
    $php = "$root\php\php.exe"
    $ini = "$root\mysql\bin\my.ini"
    $mysqld = "$root\mysql\bin\mysqld.exe"
    foreach ($file in @($php,$ini,$mysqld)) {
        if (!(Test-Path -LiteralPath $file)) { throw "Missing file: $file" }
    }
    & $php -r "exit(PHP_VERSION_ID >= 80100 && extension_loaded('pdo_mysql') && extension_loaded('curl') ? 0 : 1);"
    if ($LASTEXITCODE -ne 0) { throw 'Use XAMPP PHP 8.1+ with pdo_mysql and curl enabled.' }
    if (!(Test-Path xampp.local.php)) { Copy-Item xampp.example.php xampp.local.php }
    $port = Get-MySqlPort $ini
    $env:QITAF_XAMPP_PORT = "$port"
    Write-Host "Checking XAMPP MySQL on port $port ..."
    if (!(Test-LocalPort $port)) {
        $running = Get-Process -Name mysqld -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $mysqld }
        if (!$running) {
            Write-Host 'Starting XAMPP MySQL ...'
            Start-Process -FilePath $mysqld -WorkingDirectory $root -ArgumentList "--defaults-file=`"$ini`" --standalone" -WindowStyle Hidden
        }
        for ($i=0; $i -lt 60 -and !(Test-LocalPort $port); $i++) { Start-Sleep -Milliseconds 500 }
    }
    if (!(Test-LocalPort $port)) { throw "MySQL did not start. Check MySQL Logs in XAMPP (port $port)." }
    $listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
        Where-Object { $_.LocalAddress -in @('127.0.0.1','0.0.0.0','::') } | Select-Object -First 1
    if ($listener) {
        $process = Get-Process -Id $listener.OwningProcess
        if ($process.Path -and $process.Path -ne $mysqld) { throw "Port $port belongs to another application. Check MySQL in XAMPP." }
    }

    & $php setup.php --check-owner
    if ($LASTEXITCODE -eq 21) {
        $secret = Read-Host 'Enter your existing MySQL password' -AsSecureString
        $env:QITAF_XAMPP_PASSWORD = [System.Net.NetworkCredential]::new('', $secret).Password
        & $php setup.php --check-owner
    }
    if ($LASTEXITCODE -eq 21) { throw 'MySQL rejected the login. Check the user in xampp.local.php.' }
    if ($LASTEXITCODE -eq 20) {
        do {
            $secret = Read-Host 'Create Qitaf admin password (12-72 ASCII characters)' -AsSecureString
            $password = [System.Net.NetworkCredential]::new('', $secret).Password
        } until ($password -cmatch '^[!-~]{12,72}$')
        $password | & $php setup.php
        $password = $null
    }
    if ($LASTEXITCODE -ne 0) { throw 'Could not initialize Qitaf.' }

    $webPort = 8387
    while (Test-LocalPort $webPort) {
        $webPort++
        if ($webPort -gt 8400) { throw 'No free port between 8387 and 8400.' }
    }
    $url = "http://127.0.0.1:$webPort/market/"
    $server = Start-Process -FilePath $php -ArgumentList "-S 127.0.0.1:$webPort -t public commerce/router.php" -WorkingDirectory $PSScriptRoot -NoNewWindow -PassThru
    Remove-Item Env:QITAF_XAMPP_PASSWORD -ErrorAction SilentlyContinue
    try {
        for ($i=0; $i -lt 30 -and !(Test-LocalPort $webPort); $i++) { Start-Sleep -Milliseconds 200 }
        if ($server.HasExited -or !(Test-LocalPort $webPort)) { throw 'PHP server failed to start.' }
        Write-Host "Qitaf: $url   Login: owner@qitaf.local   Press Ctrl+C to stop."
        try { Start-Process $url } catch { Write-Host "Open $url in Chrome." }
        Wait-Process -Id $server.Id
    } finally {
        if (!$server.HasExited) { $server.Kill() }
    }
}

try { Start-Qitaf } catch { Write-Host $_.Exception.Message -ForegroundColor Red; exit 1 }
