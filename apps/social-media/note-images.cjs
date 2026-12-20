'use strict';
const fs = require('node:fs/promises'), path = require('node:path');
const allowed = host => /(^|\.)(xhscdn\.com|xiaohongshu\.com|sns-img-[a-z0-9-]+\.xhscdn\.com)$/.test(host);

async function download(pool, id) {
  const note = (await pool.snapshot()).notes.find(n => n.id === id);
  if (!note || !['approved', 'queued', 'done'].includes(note.status)) return;
  const sources = note.images?.length ? note.images : note.cover ? [note.cover] : [];
  const local = [];
  let failed = 0;

  for (const [index, source] of sources.entries()) {
    try {
      let url = new URL(source);
      // 自动升级 http: 为 https:，避免因 xhscdn 原始返回 http 协议被拦截
      if (url.protocol === 'http:') url.protocol = 'https:';
      let response;
      for (let redirects = 0; redirects < 4; redirects++) {
        if (!['https:', 'http:'].includes(url.protocol) || !allowed(url.hostname) || url.username || url.password) {
          throw Error('不支持的图片地址');
        }
        response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
        if (response.status >= 300 && response.status < 400 && response.headers.get('location')) {
          url = new URL(response.headers.get('location'), url);
          response = null;
          continue;
        }
        break;
      }
      if (!response?.ok || !response.headers.get('content-type')?.startsWith('image/')) {
        throw Error('图片下载失败');
      }
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > 15 * 1024 * 1024) throw Error('图片过大');
      const dir = path.join(pool.root, '审批图片', id);
      await fs.mkdir(dir, { recursive: true });
      const filename = index + '.img';
      await fs.writeFile(path.join(dir, filename), bytes);
      await fs.writeFile(path.join(dir, index + '.type'), response.headers.get('content-type').split(';')[0]);
      local.push('/social-app/images/' + id + '/' + index);
    } catch {
      failed++;
    }
  }

  await pool.mutate(data => {
    const current = data.notes.find(n => n.id === id);
    if (current && ['approved', 'queued', 'done'].includes(current.status)) {
      current.localImages = local;
      current.imageDownloadError = failed ? `${failed} 张图片下载失败` : '';
    }
  });
}

module.exports = { download };
