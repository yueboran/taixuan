param(
    [Parameter(Mandatory=$false)][string]$ProfilePath,
    [Parameter(Mandatory=$false)][int]$Port = 43830
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)

$windowScriptPath = $PSCommandPath
. (Join-Path $PSScriptRoot '../page-studio/integration/interactive-process.ps1')
if ([InteractiveProcess]::DesktopName() -ne 'Default') {
    $resultFile = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString('N') + '.window-result')
    $scriptPath = $windowScriptPath.Replace("'", "''")
    $profileArg = ([string]$ProfilePath).Replace("'", "''")
    $outputArg = $resultFile.Replace("'", "''")
    $command = "try { & '$scriptPath' -ProfilePath '$profileArg' -Port $Port | Out-File -Encoding utf8 '$outputArg' } catch { 'failed' | Out-File -Encoding utf8 '$outputArg' }"
    $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($command))
    try {
        [void][InteractiveProcess]::Start((Get-Command powershell.exe).Source, "-NoProfile -ExecutionPolicy Bypass -EncodedCommand $encoded", 'WinSta0\Default', 0)
        for ($i=0; $i -lt 100; $i++) {
            if (Test-Path -LiteralPath $resultFile) {
                $result = Get-Content -LiteralPath $resultFile -Raw -Encoding utf8
                if ($result -match '^\s*visible\s*$') { Write-Output 'visible'; exit 0 }
                if ($result -match '^\s*failed\s*$') { throw 'Dedicated browser window is not visible.' }
            }
            Start-Sleep -Milliseconds 100
        }
        throw 'Desktop window detection timed out.'
    } finally { Remove-Item -LiteralPath $resultFile -ErrorAction SilentlyContinue }
}

Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class ReaderWindow {
 public delegate bool Callback(IntPtr hwnd, IntPtr data);
 [DllImport("user32.dll")] public static extern bool EnumWindows(Callback callback, IntPtr data);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint processId);
 [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hwnd);
 [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hwnd);
 [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hwnd, int command);
 [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr hwnd, System.Text.StringBuilder name, int size);
}
'@

# Locate owners via Port or ProfilePath
$owners = @(Get-CimInstance Win32_Process -Filter "name = 'chrome.exe' OR name = 'msedge.exe'" | Where-Object {
    $_.CommandLine -and (
        $(if ($ProfilePath) { $_.CommandLine.Contains($ProfilePath.Trim('"').Replace('/', '\')) -or $_.CommandLine.Contains($ProfilePath) } else { $_.CommandLine.Contains("--remote-debugging-port=$Port") })
    ) -and $_.CommandLine -notmatch '--type='
} | Select-Object -ExpandProperty ProcessId)

if ($owners.Count -eq 0) {
    throw "Dedicated browser process is not running."
}

# Poll for window handle up to 5 seconds
$visibleFound = $false
for ($attempt = 0; $attempt -lt 25; $attempt++) {
    $windows = [System.Collections.Generic.List[System.IntPtr]]::new()
    [ReaderWindow]::EnumWindows({param($handle,$data)
        $ownerId = [uint32]0
        [void][ReaderWindow]::GetWindowThreadProcessId($handle,[ref]$ownerId)
        if ($owners -contains $ownerId) {
            $className = [System.Text.StringBuilder]::new(256)
            [void][ReaderWindow]::GetClassName($handle,$className,256)
            if ($className.ToString() -eq 'Chrome_WidgetWin_1') { $windows.Add($handle) }
        }
        return $true
    },[IntPtr]::Zero) | Out-Null

    foreach ($handle in $windows) {
        [void][ReaderWindow]::ShowWindowAsync($handle, 9)
        [void][ReaderWindow]::SetForegroundWindow($handle)
        if ([ReaderWindow]::IsWindowVisible($handle) -and -not [ReaderWindow]::IsIconic($handle)) {
            $visibleFound = $true
            break
        }
    }

    if ($visibleFound) {
        Write-Output 'visible'
        exit 0
    }

    # Also check Process.MainWindowHandle directly
    foreach ($pidNum in $owners) {
        $proc = Get-Process -Id $pidNum -ErrorAction SilentlyContinue
        if ($proc -and $proc.MainWindowHandle -ne 0) {
            [void][ReaderWindow]::ShowWindowAsync($proc.MainWindowHandle, 9)
            [void][ReaderWindow]::SetForegroundWindow($proc.MainWindowHandle)
            Start-Sleep -Milliseconds 100
            if ([ReaderWindow]::IsWindowVisible($proc.MainWindowHandle) -and -not [ReaderWindow]::IsIconic($proc.MainWindowHandle)) {
                Write-Output 'visible'
                exit 0
            }
        }
    }

    Start-Sleep -Milliseconds 200
}

throw 'Dedicated browser window is not visible.'




