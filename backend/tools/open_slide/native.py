"""Manage a separate, loopback-only Open Slide workspace and server."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import threading
import time
from urllib.parse import urlparse
import uuid

import httpx
from fastapi import HTTPException
from .native_renderer import render_native

RESOURCES = Path(__file__).resolve().parent
PROJECT_ROOT = RESOURCES.parents[2] if RESOURCES.parent.name == 'tools' else Path.cwd()
STUDIO_ROOT = Path(os.getenv('OPEN_SLIDE_STUDIO_DIR', str(PROJECT_ROOT / 'apps/open-slide-studio')))
STUDIO_URL = os.getenv('OPEN_SLIDE_STUDIO_URL', 'http://127.0.0.1:5181').rstrip('/')
LOCK = threading.RLock()
PROCESS = None


def ensure_studio():
    global PROCESS
    parsed = urlparse(STUDIO_URL)
    if parsed.scheme != 'http' or parsed.hostname != '127.0.0.1' or parsed.path or parsed.username:
        raise HTTPException(503, '原生编辑器必须配置为本机 127.0.0.1 独立端口。')
    executable = STUDIO_ROOT / 'node_modules/@open-slide/core/bin.js'
    if not executable.is_file():
        raise HTTPException(503, '原生编辑器依赖未安装，请在 apps/open-slide-studio 执行 pnpm install。')
    (STUDIO_ROOT / 'slides').mkdir(parents=True, exist_ok=True)
    port = parsed.port or 80

    def ready():
        try:
            # Do not silently attach a service belonging to another workspace.
            info = json.loads((STUDIO_ROOT / 'node_modules/.open-slide/server.json').read_text('utf8'))
            if info['port'] != port: return False
            with httpx.Client(timeout=1, trust_env=False) as client:
                response = client.get(STUDIO_URL + '/__server-status')
                return response.is_success and bool(response.json().get('executionId'))
        except (OSError, ValueError, KeyError, httpx.HTTPError):
            return False

    with LOCK:
        node = shutil.which('node')
        if not node: raise HTTPException(503, '未找到 Node.js，无法启动原生编辑器。')
        # 传入 CREATE_NO_WINDOW，防止 Windows 下执行 node 脚本弹出 CMD 窗口
        patch = subprocess.run(
            [node, str(STUDIO_ROOT / 'save-safety.cjs')],
            cwd=STUDIO_ROOT,
            capture_output=True,
            text=True,
            encoding='utf-8',
            errors='replace',
            creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0),
        )
        if patch.returncode:
            raise HTTPException(503, '原生编辑器保存保护检查失败：' + (patch.stderr.strip() or '请检查 core 版本。'))
        if ready():
            if 'restart any running editor' in patch.stdout:
                raise HTTPException(503, '保存保护已安装，请重启正在运行的原生编辑器后重试。')
            return
        # Fail on an occupied port rather than allowing Vite to choose a hidden port.
        import socket
        with socket.socket() as probe:
            if probe.connect_ex(('127.0.0.1', port)) == 0:
                raise HTTPException(503, f'原生编辑器端口 {port} 被其他服务占用。')
        logs = STUDIO_ROOT / '.generated'
        logs.mkdir(parents=True, exist_ok=True)
        if PROCESS is None or PROCESS.poll() is not None:
            with (logs / 'server.log').open('ab') as log:
                PROCESS = subprocess.Popen([node, str(executable), 'dev', '--host', '127.0.0.1', '--port', str(port), '--no-skills-check'], cwd=STUDIO_ROOT, env={**os.environ, 'OPEN_SLIDE_SKIP_SKILLS_CHECK': '1'}, stdout=log, stderr=log, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        for _ in range(50):
            if ready(): return
            if PROCESS.poll() is not None: break
            time.sleep(.2)
        raise HTTPException(503, '原生编辑器未启动，请检查 apps/open-slide-studio/.generated/server.log。')


def project_path(job_id):
    identity = str(uuid.UUID(job_id))
    path = STUDIO_ROOT / 'slides' / ('knowledge-' + identity) / 'index.tsx'
    if not path.resolve().is_relative_to((STUDIO_ROOT / 'slides').resolve()):
        raise ValueError('Invalid project directory')
    return path


def write_project(job_id, deck, theme):
    with LOCK:
        path = project_path(job_id)
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            temporary = path.with_suffix('.tmp')
            temporary.write_text(render_native(deck, theme), 'utf8')
            temporary.replace(path)
    return project_info(job_id)


def project_info(job_id):
    path = project_path(job_id)
    return {'editor_url': f'{STUDIO_URL}/s/knowledge-{uuid.UUID(job_id)}', 'project_id': path.parent.name, 'project_updated_at': path.stat().st_mtime}
