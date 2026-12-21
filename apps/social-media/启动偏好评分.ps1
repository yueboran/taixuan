[CmdletBinding()]
param([string]$LayaRoot = 'J:\codex\技术学习与迭代\laya学习\opencode-laya-browser')
$ErrorActionPreference = 'Stop'
try { if ((Invoke-RestMethod 'http://127.0.0.1:8810/health' -TimeoutSec 2).status -eq 'ok') { Write-Output 'Laya偏好评分服务已就绪：8810'; exit 0 } } catch {}
$workspace = Split-Path -Parent $LayaRoot
$interpreter = Join-Path $workspace 'laya\.venv\Scripts\python.exe'
$server = Join-Path $LayaRoot 'scripts\laya-checkpoint-server.py'
$cache = Join-Path $workspace 'model-cache'
$snapshots = Join-Path $cache 'hub\models--convaiinnovations--laya\snapshots'
$checkpoint = Get-ChildItem -LiteralPath $snapshots -Directory | ForEach-Object { Join-Path $_.FullName 'multilingual' } | Where-Object { Test-Path (Join-Path $_ 'model.safetensors') } | Select-Object -First 1
if (!(Test-Path $interpreter) -or !(Test-Path $server) -or !$checkpoint) { throw '缺少已有Laya环境或本地multilingual模型，未下载或安装任何依赖。' }
$logs = Join-Path $PSScriptRoot '数据'
New-Item -ItemType Directory -Force -Path $logs | Out-Null
$arguments = '"{0}" --model "{1}" --device cpu --port 8810 --cache-dir "{2}"' -f $server,$checkpoint,$cache
$env:HF_HUB_OFFLINE = '1'
$env:TRANSFORMERS_OFFLINE = '1'
$process = Start-Process -FilePath $interpreter -ArgumentList $arguments -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $logs 'match-service.out.log') -RedirectStandardError (Join-Path $logs 'match-service.err.log')
Write-Output ('Laya偏好评分服务正在加载，端口8810，进程 '+$process.Id)
