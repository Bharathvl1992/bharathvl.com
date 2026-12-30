<# :
@echo off
set "PC_TEMPERATURE_HELPER=%~f0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& ([ScriptBlock]::Create((Get-Content -Raw -LiteralPath $env:PC_TEMPERATURE_HELPER))) %*"
exit /b
#>
# PC temperature helper for the widgets at https://bharathvl.com/apps/widgets/
#
# What it does: reads the temperature, load and memory numbers Windows already keeps,
#               and hands them to the widgets page open on this same computer.
# What it does not do: it changes no settings, installs nothing, needs no administrator rights,
#               and never uses the internet. It listens on 127.0.0.1, which other
#               computers cannot reach, and answers only bharathvl.com and localhost pages.
# To run it:    double-click this file. Windows normally blocks scripts, so the lines at the
#               top allow this one file for this one run. No Windows setting is changed.
# To stop it:   close its window.

param([int]$Port = 47821)
$ErrorActionPreference = 'Stop'
$link = Join-Path ([Environment]::GetFolderPath('Startup')) 'PC temperature helper.lnk'
$smi = Join-Path $env:SystemRoot 'System32\nvidia-smi.exe'
if (-not (Test-Path $smi)) { $smi = $null }
$script:last = $null
$script:cpu = $null
$script:lastAt = [DateTime]::MinValue

function Read-Sensors {
    # Never read more than once a second, however many pages ask.
    if ($script:last -and ([DateTime]::UtcNow - $script:lastAt).TotalMilliseconds -lt 1000) { return $script:last }
    $zones = @(); $load = $null; $used = $null; $total = $null; $gpu = $null
    try {
        # Tenths of a kelvin. Readings that cannot be real (sensor missing) are left out.
        $zones = @(Get-CimInstance Win32_PerfFormattedData_Counters_ThermalZoneInformation | ForEach-Object {
            $c = [math]::Round($_.HighPrecisionTemperature / 10 - 273.15, 1)
            if ($c -gt 5 -and $c -lt 125) { $c }
        })
    } catch { }
    try {
        # How busy the processor was since the last reading.
        $cpu = Get-CimInstance Win32_PerfRawData_PerfOS_Processor -Filter "Name='_Total'"
        if ($script:cpu -and $cpu.Timestamp_Sys100NS -gt $script:cpu.Timestamp_Sys100NS) {
            $idle = ($cpu.PercentProcessorTime - $script:cpu.PercentProcessorTime) / ($cpu.Timestamp_Sys100NS - $script:cpu.Timestamp_Sys100NS)
            $load = [int][math]::Min(100, [math]::Max(0, 100 * (1 - $idle)))
        }
        $script:cpu = $cpu
    } catch { }
    try {
        $os = Get-CimInstance Win32_OperatingSystem -Property TotalVisibleMemorySize, FreePhysicalMemory
        $total = [math]::Round($os.TotalVisibleMemorySize / 1MB, 1)
        $used = [math]::Round(($os.TotalVisibleMemorySize - $os.FreePhysicalMemory) / 1MB, 1)
    } catch { }
    if ($smi) {
        try {
            $line = & $smi --query-gpu=temperature.gpu,utilization.gpu,name --format=csv,noheader,nounits | Select-Object -First 1
            $p = $line -split ',\s*', 3
            if ($p[0] -match '^\d+$') { $gpu = @{ c = [int]$p[0]; load = $(if ($p[1] -match '^\d+$') { [int]$p[1] } else { $null }); name = $p[2] } }
        } catch { }
    }
    $script:last = @{ v = 1; zones = $zones; load = $load; used = $used; total = $total; gpu = $gpu } | ConvertTo-Json -Compress -Depth 4
    $script:lastAt = [DateTime]::UtcNow
    return $script:last
}

function Send-Reply($stream, [string]$status, [string]$type, [string]$text, [string]$origin) {
    $body = [Text.Encoding]::UTF8.GetBytes($text)
    $head = "HTTP/1.1 $status`r`nContent-Type: $type; charset=utf-8`r`nContent-Length: $($body.Length)`r`nCache-Control: no-store`r`nX-Content-Type-Options: nosniff`r`nVary: Origin`r`nConnection: close`r`n"
    if ($origin) { $head += "Access-Control-Allow-Origin: $origin`r`nAccess-Control-Allow-Methods: GET`r`nAccess-Control-Allow-Private-Network: true`r`n" }
    $bytes = [Text.Encoding]::ASCII.GetBytes($head + "`r`n") + $body
    $stream.Write($bytes, 0, $bytes.Length)
}

function Receive-Request($client) {
    $client.SendTimeout = 1000
    $stream = $client.GetStream(); $stream.ReadTimeout = 400
    $buf = New-Object byte[] 8192; $n = 0; $text = ''
    while ($n -lt $buf.Length -and $text -notmatch "`r`n`r`n") {
        $got = $stream.Read($buf, $n, $buf.Length - $n)
        if ($got -le 0) { return }
        $n += $got; $text = [Text.Encoding]::ASCII.GetString($buf, 0, $n)
    }
    $lines = $text -split "`r`n"; $verb, $path, $null = $lines[0] -split ' '
    $h = @{}; foreach ($l in $lines[1..($lines.Length - 1)]) { $i = $l.IndexOf(':'); if ($i -gt 0) { $h[$l.Substring(0, $i).Trim().ToLower()] = $l.Substring($i + 1).Trim() } }
    # The name asked for must be this computer itself, so no other site can pose as it.
    if ($h['host'] -notin "127.0.0.1:$Port", "localhost:$Port") { Send-Reply $stream '403 Forbidden' 'text/plain' 'Not allowed.'; return }
    $origin = $h['origin']
    if (-not $origin) { Send-Reply $stream '200 OK' 'text/plain' 'The PC temperature helper is running. Open https://bharathvl.com/apps/widgets/ to see the readings.'; return }
    if ($origin -cnotmatch '^(https://(www\.)?bharathvl\.com|http://(localhost|127\.0\.0\.1)(:\d{1,5})?)$') { Send-Reply $stream '403 Forbidden' 'text/plain' 'Not allowed.'; return }
    if ($verb -eq 'OPTIONS') { Send-Reply $stream '204 No Content' 'text/plain' '' $origin; return }
    if ($verb -ne 'GET' -or $path -ne '/temps') { Send-Reply $stream '404 Not Found' 'text/plain' 'Not found.' $origin; return }
    Send-Reply $stream '200 OK' 'application/json' (Read-Sensors) $origin
}

function Show-Help {
    Write-Host ''
    Write-Host '  PC temperature helper is running.' -ForegroundColor Green
    Write-Host '  Go back to the widgets page and press Connect.'
    Write-Host ''
    Write-Host '  Keep this window open (you can minimise it). Close it to stop.'
    if (Test-Path $link) { Write-Host '  It starts with Windows. Press S to turn that off.' } else { Write-Host '  Press S if you want it to start with Windows.' }
}

function Switch-Startup {
    if (Test-Path $link) { Remove-Item -LiteralPath $link; return }
    $s = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
    $s.TargetPath = $env:PC_TEMPERATURE_HELPER
    $s.WindowStyle = 7
    $s.Description = 'Shows PC temperatures in the widgets at bharathvl.com'
    $s.Save()
}

$server = New-Object Net.Sockets.TcpListener ([Net.IPAddress]::Loopback), $Port
$server.ExclusiveAddressUse = $true
try { $server.Start() } catch { Write-Host "`n  The helper is already running in another window.`n"; Start-Sleep 4; exit 1 }
try { $Host.UI.RawUI.WindowTitle = 'PC temperature helper' } catch { }
Show-Help
try {
    while ($true) {
        if ($server.Pending()) {
            $client = $server.AcceptTcpClient()
            try { Receive-Request $client } catch { } finally { $client.Close() }
        } else {
            try { if ([Console]::KeyAvailable -and [Console]::ReadKey($true).Key -eq 'S') { Switch-Startup; Clear-Host; Show-Help } } catch { }
            Start-Sleep -Milliseconds 50
        }
    }
} finally { $server.Stop() }
