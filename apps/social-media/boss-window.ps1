param(
    [Parameter(Mandatory=$true)][string]$ProfilePath,
    [string]$ExecutablePath,
    [string]$NetworkMode,
    [string]$ProxyServer,
    [string]$SearchURL
)
$ErrorActionPreference = 'Stop'
$pattern = '--user-data-dir="?'+[regex]::Escape($ProfilePath)+'(?:"|\s|$)'
$owner = Get-CimInstance Win32_Process -Filter "name = 'chrome.exe' OR name = 'msedge.exe'" |
    Where-Object { $_.CommandLine -match $pattern -and $_.CommandLine -notmatch '--type=' } |
    Select-Object -First 1
if ($ExecutablePath) {
    if (-not $owner -or $SearchURL) {
        . (Join-Path $PSScriptRoot '../page-studio/integration/interactive-process.ps1')
        $options = @("--user-data-dir=$ProfilePath",'--no-first-run','--no-default-browser-check','--force-renderer-accessibility')
        if ($NetworkMode -eq 'direct') { $options += '--no-proxy-server' }
        if ($NetworkMode -eq 'proxy') { $options += "--proxy-server=$ProxyServer" }
        if ($SearchURL) {
            if ($SearchURL -notmatch '^https://www\.zhipin\.com/web/geek/jobs\?[A-Za-z0-9%&=+_.~*-]+$') { throw 'Invalid search address' }
            $options += $SearchURL
        } else { $options += 'https://www.zhipin.com/web/user/?ka=header-login' }
        if($SearchURL){
            if($owner){'profile-busy';return}
            . (Join-Path $PSScriptRoot 'boss-desktop.ps1')
            $desktop=New-CaptureDesktop
            try {
                $options += @('--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling')
                $quoted=$options | ForEach-Object { '"' + $_.Replace('"', '\"') + '"' }
                $child=[InteractiveProcess]::Start($ExecutablePath, ($quoted -join ' '), 'WinSta0\BossCapture', 1)
                Start-Sleep -Milliseconds 800
                if(!(Get-Process -Id $child -ErrorAction SilentlyContinue)){throw '后台浏览器启动失败'}
            } finally { [void][BossDesktop]::CloseDesktop($desktop) }
            'started'
            return
        }
        [void](Start-InteractiveBrowser $ExecutablePath $options)
    }
    & (Join-Path $PSScriptRoot 'show-window.ps1') -ProfilePath $ProfilePath
    return
}
if (-not $owner) { 'closed'; return }
$window = Get-Process -Id $owner.ProcessId -ErrorAction SilentlyContinue
if (-not $window) { 'closed'; return }
if ($window.MainWindowHandle -eq [IntPtr]::Zero -or -not $window.MainWindowTitle) {
    . (Join-Path $PSScriptRoot '../page-studio/integration/interactive-process.ps1')
    if ([InteractiveProcess]::DesktopName() -ne 'Default') {
        $file = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString('N') + '.boss-status')
        $cmd = "& '$($PSCommandPath.Replace("'","''"))' -ProfilePath '$($ProfilePath.Replace("'","''"))' | Set-Content -Encoding ascii -LiteralPath '$($file.Replace("'","''"))'"
        $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($cmd))
        try {
            [void][InteractiveProcess]::Start((Get-Command powershell.exe).Source, "-NoProfile -ExecutionPolicy Bypass -EncodedCommand $encoded", 'WinSta0\Default', 0)
            for ($i=0; $i -lt 40; $i++) {
                Start-Sleep -Milliseconds 100
                $value = Get-Content -LiteralPath $file -ErrorAction SilentlyContinue
                if ($value -in @('logged-in','logged-out','closed','unknown')) { $value; return }
            }
        } finally { Remove-Item -LiteralPath $file -ErrorAction SilentlyContinue }
    }
    'unknown'
    return
}
try {
    Add-Type -AssemblyName UIAutomationClient
    Add-Type -AssemblyName UIAutomationTypes
    $element = [System.Windows.Automation.AutomationElement]::FromHandle($window.MainWindowHandle)
    $scope = [System.Windows.Automation.TreeScope]::Descendants
    $nameProperty = [System.Windows.Automation.AutomationElement]::NameProperty
    $documentCondition = [System.Windows.Automation.PropertyCondition]::new(
        [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
        [System.Windows.Automation.ControlType]::Document
    )
    $document = $element.FindFirst($scope,$documentCondition)
    if ($document) {
        $documentUrl = [string]$document.GetCurrentPropertyValue([System.Windows.Automation.ValuePattern]::ValueProperty)
        if ($documentUrl -match '^https://(?:www\.)?zhipin\.com(?:[/?#]|$)') {
            function Has-PageLabel([string]$label) {
                $condition = [System.Windows.Automation.PropertyCondition]::new($nameProperty,$label)
                return $null -ne $document.FindFirst($scope,$condition)
            }
            if ($documentUrl -match '^https://(?:www\.)?zhipin\.com/(?:web/common/security|security-check)(?:[/?#-]|$)') {
                'unknown'; return
            }
            if ((Has-PageLabel '退出登录') -or (Has-PageLabel '我的简历') -or
                ((Has-PageLabel '消息') -and (Has-PageLabel '简历'))) {
                'logged-in'; return
            }
            if ((Has-PageLabel '登录/注册') -or (Has-PageLabel '登录 / 注册') -or
                (Has-PageLabel '扫码登录') -or $window.MainWindowTitle -match '登录|注册') {
                'logged-out'; return
            }
        }
    }
} catch [System.Windows.Automation.ElementNotAvailableException] {}
'unknown'
