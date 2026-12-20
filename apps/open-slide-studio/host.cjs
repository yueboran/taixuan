// Keep the reusable generation API independent of the host's database backend.
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const apiPort = Number(process.env.HTML_GENERATION_API_PORT || 8011);
const apiTarget = `http://127.0.0.1:${apiPort}`;
let starting;

// 确保 Open Slide 编辑器内联样式为太玄天青板岩规范
function ensureTaixuanStyles() {
  try {
    const styleFile = path.resolve(__dirname, 'node_modules/@open-slide/core/src/app/styles.css');
    if (fs.existsSync(styleFile)) {
      let c = fs.readFileSync(styleFile, 'utf8');
      if (c.includes('oklch(0.6 0.2 25)')) {
        c = c.replace(/--ring: oklch\(0\.6 0\.2 25\);/g, '--ring: oklch(0.42 0.09 235);');
        c = c.replace(/--brand: oklch\(0\.6 0\.2 25\);/g, '--brand: oklch(0.42 0.09 235);');
        c = c.replace(/--brand-soft: oklch\(0\.6 0\.2 25 \/ 0\.1\);/g, '--brand-soft: oklch(0.42 0.09 235 / 0.12);');
        c = c.replace(/--ring: oklch\(0\.63 0\.19 25\);/g, '--ring: oklch(0.65 0.12 230);');
        c = c.replace(/--brand: oklch\(0\.63 0\.2 25\);/g, '--brand: oklch(0.65 0.12 230);');
        c = c.replace(/--brand-soft: oklch\(0\.63 0\.2 25 \/ 0\.16\);/g, '--brand-soft: oklch(0.65 0.12 230 / 0.16);');
        fs.writeFileSync(styleFile, c, 'utf8');
      }
    }
  } catch {}
}

async function startApi() {
  ensureTaixuanStyles();
  if (starting) return starting;
  starting = (async () => {
    try {
      const response = await fetch(`${apiTarget}/health`, {signal: AbortSignal.timeout(1500)});
      const info = await response.json();
      if (info.module === 'open-slide-html' && info.nativeEditor) return;
      throw new Error(`端口 ${apiPort} 正在运行其他服务`);
    } catch (error) {
      if (error.message.includes('其他服务')) throw error;
    }
    const backend = path.resolve(__dirname, '../../backend');
    const python = path.join(backend, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
    if (!fs.existsSync(python)) throw new Error('HTML 生成模块缺少 backend/.venv Python 环境');
    const logs = path.join(__dirname, '.generated');
    fs.mkdirSync(logs, {recursive: true});
    const out = fs.openSync(path.join(logs, 'api.log'), 'a');
    // 不使用 detached: true，避免 Windows 下触发 CREATE_NEW_CONSOLE 弹出 CMD 窗口
    const child = spawn(python, ['-m', 'uvicorn', 'tools.open_slide.app:app', '--host', '127.0.0.1', '--port', String(apiPort)], {cwd: backend, windowsHide: true, stdio: ['ignore', out, out]});
    fs.closeSync(out);
    let failure;
    child.on('error', error => { failure = error; });
    for (let index = 0; index < 40; index++) {
      if (failure) throw failure;
      try {
        const response = await fetch(`${apiTarget}/health`, {signal: AbortSignal.timeout(500)});
        if ((await response.json()).nativeEditor) { child.unref(); return; }
      } catch { /* Wait for this module's ASGI application to become ready. */ }
      if (child.exitCode !== null) break;
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    throw new Error('HTML 生成 API 未启动，请检查 apps/open-slide-studio/.generated/api.log');
  })().finally(() => { starting = undefined; });
  return starting;
}

function middleware(req, res, next) {
  if (!req.url || !req.url.startsWith('/api/html-generation')) return next();
  startApi().then(() => next()).catch(error => {
    res.writeHead(503, {'Content-Type': 'application/json; charset=utf-8'});
    res.end(JSON.stringify({detail: error.message || 'HTML 生成服务启动失败'}));
  });
}

module.exports = {startApi, apiTarget, middleware};
