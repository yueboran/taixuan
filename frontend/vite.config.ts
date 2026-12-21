import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {createRequire} from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const studioPort = Number(process.env.BOOK_PORT || 43824);
const studioProxy = {target: `http://127.0.0.1:${studioPort}`, changeOrigin: true};
const htmlStudio = require('../apps/open-slide-studio/host.cjs');
const htmlStudioProxy = {target: htmlStudio.apiTarget, changeOrigin: true};
let cachedTaixuanNotesHandler: any = null;
let cachedTaixuanNotesStamp = '';
function taixuanNotesMiddleware(req: any, res: any, next: any) {
  if (req.url && req.url.startsWith('/api/taixuan-notes/')) {
    try {
      const p = path.resolve(__dirname, './server/taixuanNotesStorage.cjs');
      const stamp = fs.existsSync(p) ? String(fs.statSync(p).mtimeMs) : '0';
      if (!cachedTaixuanNotesHandler || stamp !== cachedTaixuanNotesStamp) {
        delete require.cache[require.resolve('./server/taixuanNotesStorage.cjs')];
        cachedTaixuanNotesHandler = require('./server/taixuanNotesStorage.cjs').createTaixuanNotesMiddleware();
        cachedTaixuanNotesStamp = stamp;
      }
    } catch {}
  }
  if (!cachedTaixuanNotesHandler) {
    cachedTaixuanNotesHandler = require('./server/taixuanNotesStorage.cjs').createTaixuanNotesMiddleware();
  }
  return cachedTaixuanNotesHandler(req, res, next);
}
let cachedOpenCodeHandler: any = null;
function getOpenCodeHandler() {
  if (!cachedOpenCodeHandler) {
    cachedOpenCodeHandler = openCodeMiddleware();
  }
  return cachedOpenCodeHandler;
}
function openCodeMiddleware() {
  for (const file of ['opencode-chat.cjs', 'opencode-chat-api.cjs', 'search-settings.cjs', 'model-settings.cjs', 'model-usage.cjs', 'video-generation.cjs', 'image-generation.cjs']) delete require.cache[require.resolve('../apps/' + file)];
  return require('../apps/opencode-chat.cjs').middleware;
}
// The handler is reloaded automatically when social-media modules change; active browser connections are preserved.
let cachedSocialHandler: any = null;
let cachedSocialStamp = '';
const SOCIAL_WATCH_FILES = ['host.cjs', 'boss-collector.cjs', 'browser.cjs', 'site-nav-service.cjs', 'github-ranking-service.cjs', 'decision-brief.cjs'];
function getSocialStamp() {
  try {
    return SOCIAL_WATCH_FILES.map((f) => {
      const p = path.resolve(__dirname, '../apps/social-media', f);
      return fs.existsSync(p) ? String(fs.statSync(p).mtimeMs) : '0';
    }).join('|');
  } catch {
    return '';
  }
}
function getSocialHandler() {
  const stamp = getSocialStamp();
  if (!cachedSocialHandler || (stamp && stamp !== cachedSocialStamp)) {
    cachedSocialHandler = socialMiddleware();
    cachedSocialStamp = stamp;
  }
  return cachedSocialHandler;
}
function socialMiddleware() {
  delete require.cache[require.resolve('../apps/social-media/github-search-service.cjs')];
  // Flush cache writes before reloading persistent cache/favorite storage.
  const cachePath=require.resolve('../apps/social-media/cache-store.cjs');
  const previous=require.cache[cachePath]?.exports.manager;
  previous?.content.flush();previous?.translation.flush();
  for (const file of ['cache-store.cjs', 'github-ranking-service.cjs', 'reddit-service.cjs', 'site-nav-service.cjs', 'host.cjs', 'boss-collector.cjs', 'browser.cjs', 'publisher.cjs', 'analytics.cjs', 'github-browser-detail.cjs', 'translation-fallback.cjs', 'auto-review.cjs', 'decision-brief.cjs', 'agent.cjs', 'visit-pacer.cjs', 'pool.cjs', 'services.cjs', 'ai-agent-automation.cjs']) delete require.cache[require.resolve('../apps/social-media/' + file)];
  const host = require('../apps/social-media/host.cjs');
  host.services.ensure().catch((error: Error) => console.error('[自媒体 Laya]', error.message));
  return host.middleware;
}
async function startPageStudio() {
  try {
    const response = await fetch(`http://127.0.0.1:${studioPort}/studio-app/health`, {signal: AbortSignal.timeout(1500)});
    if (response.ok) {
      const health=await response.json();
      if(health.version==='root-migration-v1'&&health.queueSupported&&(health.wereadSupported||health.qqOnly)&&health.agentSearchSupported){
        const hostFile=require.resolve('../apps/page-studio/integration/host.cjs');
        // Refresh cached adapters on Vite restart while preserving the active engine.
        if(require.cache[hostFile]?.exports.queue){
          const loader=require.resolve('../apps/page-studio/integration/reload.cjs');delete require.cache[loader];
          await require(loader).loadHost();
        }
        return;
      }
    }
  } catch { /* Start the local application when it is not already running. */ }
  const loader=require.resolve('../apps/page-studio/integration/reload.cjs');delete require.cache[loader];
  const host=await require(loader).loadHost();
  await host.start(studioPort);
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), {
      name: 'open-slide-native-editor',
      async configureServer(server) {
        server.middlewares.use(htmlStudio.middleware);
        await htmlStudio.startApi();
      },
      async configurePreviewServer(server) {
        server.middlewares.use(htmlStudio.middleware);
        await htmlStudio.startApi();
      },
    }, {
      name: 'opencode-chat',
      configureServer(server) {
        server.watcher.add(path.resolve(__dirname, '../apps/search-settings.cjs'));
        server.watcher.on('change', (file) => {
          if (
            file.includes('opencode-chat') ||
            file.includes('model-settings.cjs') ||
            file.includes('model-usage.cjs') ||
            file.includes('video-generation.cjs') ||
            file.includes('search-settings.cjs')
          ) {
            cachedOpenCodeHandler = null;
          }
        });
        server.middlewares.use((req, res, next) => getOpenCodeHandler()(req, res, next));
      },
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => getOpenCodeHandler()(req, res, next));
      },
    }, {
      name: 'social-media-local-browser-github',
      configureServer(server) {
        server.watcher.on('change', (file) => {
          if (file.includes('apps/social-media') || file.includes('apps\\social-media')) {
            cachedSocialHandler = null;
          }
        });
        server.middlewares.use((req, res, next) => {
          if (req.url && req.url.startsWith('/social-app/')) {
            try {
              return getSocialHandler()(req, res, next);
            } catch (err: any) {
              console.error('[自媒体中间件错误]', err);
              res.writeHead(500, { 'Content-Type': 'application/json' });
              return res.end(JSON.stringify({ error: err?.message || '中间件异常' }));
            }
          }
          return next();
        });
      },
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url && req.url.startsWith('/social-app/')) {
            return getSocialHandler()(req, res, next);
          }
          return next();
        });
      },
    }, {
      name: 'page-studio-original-app-v4-window',
      async configureServer(server) {
        await startPageStudio();
        const captureFiles = ['capture', 'font-restore'].map(name =>
          require.resolve('../apps/page-studio/lib/' + name + '.cjs'));
        server.watcher.add(captureFiles);
        const refreshCapture = async (file: string) => {
          if (!captureFiles.includes(file)) return;
          try { await startPageStudio(); }
          catch (error) { server.config.logger.error(String(error)); }
        };
        server.watcher.on('change', refreshCapture);
        server.httpServer?.once('close', () => server.watcher.off('change', refreshCapture));
      },
      async configurePreviewServer() { await startPageStudio(); },
    }, {
      name: 'taixuan-notes-storage-plugin',
      configureServer(server) {
        server.middlewares.use(taixuanNotesMiddleware);
      },
      configurePreviewServer(server) {
        server.middlewares.use(taixuanNotesMiddleware);
      },
    }],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {
        ignored: ['**/backend/**', '**/models/**', '**/.git/**', '**/apps/social-media/数据/**', '**/apps/open-slide-studio/**'],
      },
      proxy: {
        '/api/html-generation': htmlStudioProxy,
        '/studio-app': studioProxy,
        '/api': {
          target: process.env.BACKEND_URL || `http://localhost:${process.env.BACKEND_PORT || 8000}`,
          changeOrigin: true,
        },
      },
      port: Number(process.env.PORT) || 3000,
      host: true,
    },
    preview: {
      proxy: {
        '/api/html-generation': htmlStudioProxy,
        '/studio-app': studioProxy,
      },
    },
  };
});


// WeRead adapter revision: 9 — collapsed catalog and source image pages

// Reader notes revision: 3 — selection comments and local thoughts

// Continuous reading revision: 2 — adjacent chapters share one scroll surface
