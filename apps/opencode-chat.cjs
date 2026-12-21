'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const base = 'http://127.0.0.1:4096';
const workspace = path.resolve(__dirname, '..');
const chatUrl = base + '/' + Buffer.from(workspace.split(path.sep).join('/')).toString('base64url') + '/session';
const key = Symbol.for('starmap.opencode-chat-start');
async function healthy() {
  try {
    const response = await fetch(base + '/global/health', {signal: AbortSignal.timeout(1500)});
    return response.ok && (await response.json()).healthy === true;
  } catch { return false; }
}
async function ensureServer() {
  if (await healthy()) return;
  if (!globalThis[key]) {
    globalThis[key] = (async () => {
      const executable = process.env.OPENCODE_EXECUTABLE || path.join(process.env.LOCALAPPDATA || '', 'Programs', 'opencode', 'opencode.exe');
      const child = spawn(executable, ['serve', '--hostname', '127.0.0.1', '--port', '4096'], {
        cwd: workspace, windowsHide: true, stdio: 'ignore', detached: true,
      });
      let failure;
      child.on('error', error => { failure = error; });
      child.unref();
      for (let i = 0; i < 40; i++) {
        if (failure) throw failure;
        if (await healthy()) return;
        await new Promise(resolve => setTimeout(resolve, 250));
      }
      throw new Error('OpenCode 服务启动超时');
    })().finally(() => { globalThis[key] = null; });
  }
  await globalThis[key];
}
let cachedApiMiddleware = null;
let cachedApiStamp = '';
const API_WATCH_FILES = ['opencode-chat-api.cjs', 'business-memory.cjs', 'model-settings.cjs', 'search-settings.cjs'];
function getApiStamp() {
  try {
    return API_WATCH_FILES.map((f) => {
      const p = path.join(__dirname, f);
      return fs.existsSync(p) ? String(fs.statSync(p).mtimeMs) : '0';
    }).join('|');
  } catch {
    return '';
  }
}
function getApiMiddleware() {
  const stamp = getApiStamp();
  if (!cachedApiMiddleware || (stamp && stamp !== cachedApiStamp)) {
    try {
      delete require.cache[require.resolve('./opencode-chat-api.cjs')];
      delete require.cache[require.resolve('./business-memory.cjs')];
      delete require.cache[require.resolve('./search-settings.cjs')];
    } catch (e) {}
    cachedApiMiddleware = require('./opencode-chat-api.cjs').createMiddleware({
      workspace: path.join(workspace, '.generated', 'opencode-chat'),
      project: workspace,
      ensure: ensureServer,
      base,
    });
    cachedApiStamp = stamp;
  }
  return cachedApiMiddleware;
}

function middleware(req, res, next) {
  if (req.url?.startsWith('/opencode-api/')) {
    return getApiMiddleware()(req, res, next);
  }
  if (req.url?.split('?')[0] !== '/opencode-chat') return next();
  ensureServer().then(() => {
    res.writeHead(302, {Location: chatUrl, 'Cache-Control': 'no-store'});
    res.end();
  }).catch(() => {
    res.writeHead(503, {'Content-Type': 'text/html; charset=utf-8'});
    res.end('<p>OpenCode 未能启动，请确认本机已安装 OpenCode 后刷新页面。</p>');
  });
}
module.exports = {middleware,ensureServer};
