param(
    [Parameter(Mandatory=$true)][string]$ConfigFile
)

$ErrorActionPreference = 'Stop'

$raw = Get-Content -LiteralPath $ConfigFile -Encoding UTF8 -Raw
$cfg = $raw | ConvertFrom-Json

$ExecutablePath = $cfg.ExecutablePath
$ProfilePath = $cfg.ProfilePath
$quickLaunch = $cfg.QuickLaunch -eq $true
$Port = if ($quickLaunch) { 0 } else { [int]$cfg.Port }
$Url = $cfg.Url

if (-not (Test-Path -LiteralPath $ProfilePath)) {
    New-Item -ItemType Directory -Path $ProfilePath -Force | Out-Null
}

$cleanProfile = $ProfilePath.Trim('"').Replace('/', '\')
$endpointFile = Join-Path $cleanProfile 'DevToolsActivePort'
if ($quickLaunch) {
    $previousEndpoint = Get-Content -LiteralPath $endpointFile -Raw -ErrorAction SilentlyContinue
} else {
    $exactPattern = '(?:--user-data-dir=)?["'']?(?:' + [regex]::Escape($cleanProfile) + '|' + [regex]::Escape($ProfilePath) + ')(?:["'']|\s|$)'

    # 1. 拒绝被其他程序占用的端口，不能按端口结束不属于此会话的浏览器
    $listeners = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
    foreach ($listener in $listeners) {
        $owner = Get-CimInstance Win32_Process -Filter "ProcessId = $($listener.OwningProcess)" -ErrorAction SilentlyContinue
        if (-not $owner -or -not $owner.CommandLine -or ($owner.CommandLine -notmatch $exactPattern)) {
            throw "Debug port $Port is already in use by another process."
        }
    }
    # 只精确清理同一配置目录的残留进程（避免前缀匹配误杀同站点其他账号）
    $existing = Get-CimInstance Win32_Process -Filter "name = 'chrome.exe' OR name = 'msedge.exe'" | Where-Object {
        $_.CommandLine -and ($_.CommandLine -match $exactPattern)
    }
    if ($cfg.PreserveExisting -and ($existing -or $listeners.Count)) {
        if ($listeners.Count) {
            Write-Output "SUCCESS:$($listeners[0].OwningProcess)"
            return
        }
        throw "Browser profile is already open. Wait for startup or close the profile manually."
    }
    foreach ($p in $existing) {
        Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
    }

    # 2. 清理 Singleton 锁
    $locks = Get-ChildItem -LiteralPath $ProfilePath -Filter "Singleton*" -File -ErrorAction SilentlyContinue
    foreach ($l in $locks) {
        Remove-Item -LiteralPath $l.FullName -Force -ErrorAction SilentlyContinue
    }

    # 3. 修复崩溃状态标志，避免Chrome弹出崩溃恢复阻断界面展示
    $prefFile = Join-Path $cleanProfile "Default\Preferences"
    if (Test-Path -LiteralPath $prefFile) {
        try {
            $prefText = Get-Content -LiteralPath $prefFile -Encoding UTF8 -Raw
            $prefText = $prefText -replace '"exit_type":\s*"[^"]*"', '"exit_type":"Normal"'
            $prefText = $prefText -replace '"exited_cleanly":\s*(?:false|null)', '"exited_cleanly":true'
            Set-Content -LiteralPath $prefFile -Value $prefText -Encoding UTF8
        } catch {}
    }
}

# 4. 根据授权登录或后台静默任务决定窗口显示模式
$isMinimized = $false
if ($null -ne $cfg.Minimized -and $cfg.Minimized -eq $true) {
    $isMinimized = $true
}

$baseArgs = @(
    "--remote-debugging-port=$Port",
    "--user-data-dir=$cleanProfile",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-session-crashed-bubble",
    "--hide-crash-restore-bubble"
)
if (-not $cfg.PreserveExisting) { $baseArgs += '--disable-blink-features=AutomationControlled' }

if ($cfg.NetworkMode -eq 'direct') {
    $baseArgs += '--no-proxy-server'
} elseif ($cfg.NetworkMode -eq 'proxy' -and $cfg.ProxyServer) {
    $baseArgs += ('--proxy-server=' + $cfg.ProxyServer)
}

if ($isMinimized) {
    # 采用静默打开、最小化执行（Chrome 原生 --start-minimized 最小化启动不抢焦点）
    $argList = $baseArgs + @(
        "--start-minimized",
        $Url
    )
} else {
    # 授权登录专属：正常最大化窗口置前，方便用户扫码交互
    $argList = $baseArgs + @(
        "--start-maximized",
        $Url
    )
}

. (Join-Path $PSScriptRoot '../page-studio/integration/interactive-process.ps1')
$browserProcessId = Start-InteractiveBrowser $ExecutablePath $argList

# 5. 等待 CDP 端口就绪
$ready = $false
$deadline = [DateTime]::UtcNow.AddSeconds(15)
while ([DateTime]::UtcNow -lt $deadline) {
    Start-Sleep -Milliseconds 150
    try {
        if ($quickLaunch) {
            $endpoint = Get-Content -LiteralPath $endpointFile -Raw -ErrorAction SilentlyContinue
            if ($endpoint -and $endpoint -ne $previousEndpoint -and $endpoint -match '\A([1-9]\d{0,4})\r?\n/devtools/browser/[a-f0-9-]+\s*\z') {
                Write-Output "SUCCESS:${browserProcessId}:$($Matches[1])"
                return
            }
            continue
        }
        $res = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/json/version" -TimeoutSec 1 -ErrorAction Stop
        if ($res.Browser) {
            $ready = $true
            break
        }
    } catch {}
}

if ($ready) {
    Write-Output "SUCCESS:$browserProcessId"
} else {
    Write-Error "CDP failed to start on port $Port"
}
