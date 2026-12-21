/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄手记本地磁盘硬落盘持久化中间件 (taixuanNotesStorage.cjs)
 * 作用：将太玄手记的知识库、文档与目录结构安全、实时写入本地磁盘 data/taixuan_notes 目录，
 * 生成明文 JSON 与人类可读的 Markdown 文件，实现 100% 数据防丢失与离线灾备。
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// 根目录与笔记存储主目录
const ROOT_DIR = path.resolve(__dirname, '../../');
const STORAGE_DIR = path.resolve(ROOT_DIR, 'data/taixuan_notes');
const ASSETS_DIR = path.resolve(STORAGE_DIR, '.assets');
const MANIFEST_FILE = path.resolve(STORAGE_DIR, 'vault_manifest.json');
const KB_META_FILE = path.resolve(STORAGE_DIR, '_knowledge_bases.json');

const MIME_TO_EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/bmp': 'bmp',
};

const EXT_TO_MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp',
};

/**
 * 将 data:image/...;base64,... 字符串外置落盘到 .assets 目录，并返回短 URL
 * 相同图片内容会复用同一哈希文件，避免重复写入与存储膨胀
 */
function externalizeDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return { url: dataUrl, changed: false };
  }
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/);
  if (!match) {
    return { url: dataUrl, changed: false };
  }
  try {
    const mime = match[1].toLowerCase();
    const base64Body = match[2].replace(/\s+/g, '');
    const buffer = Buffer.from(base64Body, 'base64');
    const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16);
    const ext = MIME_TO_EXT[mime] || 'png';
    const fileName = `img_${hash}.${ext}`;
    ensureDirSync(ASSETS_DIR);
    const filePath = path.resolve(ASSETS_DIR, fileName);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, buffer);
    }
    return { url: `/api/taixuan-notes/assets/${fileName}`, changed: true };
  } catch (err) {
    console.warn('[太玄手记] 外置图片落盘失败:', err);
    return { url: dataUrl, changed: false };
  }
}

/**
 * 扫描并外置文档中的 Base64 图片（支持 blocks 与 tiptapContent 嵌套节点）
 */
function externalizeDocImages(doc) {
  if (!doc || typeof doc !== 'object') return false;
  let changed = false;

  if (Array.isArray(doc.blocks)) {
    for (const block of doc.blocks) {
      if (block && typeof block.content === 'string' && block.content.startsWith('data:image/')) {
        const res = externalizeDataUrl(block.content);
        if (res.changed) {
          block.content = res.url;
          changed = true;
        }
      }
      if (block && typeof block.src === 'string' && block.src.startsWith('data:image/')) {
        const res = externalizeDataUrl(block.src);
        if (res.changed) {
          block.src = res.url;
          changed = true;
        }
      }
    }
  }

  const walkTiptap = (node) => {
    if (!node || typeof node !== 'object') return;
    if (node.attrs && typeof node.attrs.src === 'string' && node.attrs.src.startsWith('data:image/')) {
      const res = externalizeDataUrl(node.attrs.src);
      if (res.changed) {
        node.attrs.src = res.url;
        changed = true;
      }
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        walkTiptap(child);
      }
    }
  };
  if (doc.tiptapContent) {
    walkTiptap(doc.tiptapContent);
  }

  return changed;
}

// 确保目录存在
function ensureDirSync(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

ensureDirSync(STORAGE_DIR);

// 垃圾箱文档自动清理保留时长：14天 (毫秒)
const TRASH_RETENTION_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * 彻底从本地磁盘删除某篇文档（同时清理 JSON 与关联的 Markdown 文件）
 */
function removeDocFromDisk(kbId, docId) {
  if (!kbId || !docId) return false;
  try {
    const kbDir = path.resolve(STORAGE_DIR, sanitizeFileName(kbId));
    if (!fs.existsSync(kbDir)) return true;

    const docIdSafe = sanitizeFileName(docId);
    const jsonPath = path.resolve(kbDir, `${docIdSafe}.json`);
    if (fs.existsSync(jsonPath)) {
      try {
        const raw = fs.readFileSync(jsonPath, 'utf-8');
        const doc = JSON.parse(raw);
        if (doc && doc.title) {
          const mdPath = path.resolve(kbDir, `${sanitizeFileName(doc.title)}.md`);
          if (fs.existsSync(mdPath)) {
            fs.unlinkSync(mdPath);
          }
        }
      } catch (_) {}
      fs.unlinkSync(jsonPath);
    }

    const mdFallback = path.resolve(kbDir, `${docIdSafe}.md`);
    if (fs.existsSync(mdFallback)) {
      fs.unlinkSync(mdFallback);
    }
    return true;
  } catch (e) {
    console.error(`[太玄手记] 从磁盘彻底删除文档 ${docId} 失败:`, e.message);
    return false;
  }
}

/**
 * 清理文件名中不合规的字符
 */
function sanitizeFileName(name) {
  return (name || '未命名笔记')
    .replace(/[\\/:*?"<>|]/g, '_')
    .trim()
    .slice(0, 80);
}

/**
 * 将 blocks 转换为 Markdown 文本供本地直接查看
 */
function blocksToMarkdown(doc) {
  const metaLines = [
    '---',
    `title: "${(doc.title || '无标题').replace(/"/g, '\\"')}"`,
    `id: "${doc.id}"`,
    `kbId: "${doc.kbId}"`,
    `date: "${doc.date || ''}"`,
    `tags: [${(doc.tags || []).map((t) => `"${t}"`).join(', ')}]`,
    `updatedAt: "${new Date(doc.updatedAt || Date.now()).toISOString()}"`,
    '---',
    '',
    `# ${doc.title || '无标题'}`,
    '',
  ];

  let body = '';
  if (Array.isArray(doc.blocks) && doc.blocks.length > 0) {
    const parts = [];
    for (const block of doc.blocks) {
      if (block.type === 'heading') {
        const level = block.meta?.level || 2;
        const hashes = '#'.repeat(Math.min(6, Math.max(1, level)));
        parts.push(`${hashes} ${block.content || ''}`);
      } else if (block.type === 'paragraph') {
        // 清理 HTML 标签
        const text = (block.content || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/?[^>]+(>|$)/g, '');
        parts.push(text);
      } else if (block.type === 'quote') {
        const text = (block.content || '').replace(/<[^>]+>/g, '');
        parts.push(`> ${text}`);
      } else if (block.type === 'code') {
        parts.push(`\`\`\`${block.meta?.language || ''}\n${block.content || ''}\n\`\`\``);
      } else if (block.type === 'todo') {
        parts.push(`- [${block.meta?.checked ? 'x' : ' '}] ${block.content || ''}`);
      } else if (block.type === 'table') {
        parts.push(block.content || '[表格组件]');
      } else if (block.type === 'image') {
        parts.push(`![${block.meta?.caption || '图片'}](${block.content || ''})`);
      } else {
        parts.push(block.content || '');
      }
    }
    body = parts.join('\n\n');
  } else {
    body = doc.content || '';
  }

  return metaLines.join('\n') + body + '\n';
}

/**
 * 读取完整的知识库元数据与文档列表
 */
function readVaultData(kbId) {
  try {
    const targetKbDir = kbId ? path.resolve(STORAGE_DIR, sanitizeFileName(kbId)) : STORAGE_DIR;
    ensureDirSync(targetKbDir);

    const indexFile = path.resolve(targetKbDir, 'kb_index.json');
    if (fs.existsSync(indexFile)) {
      const raw = fs.readFileSync(indexFile, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error(`[太玄手记] 读取知识库 ${kbId} 失败:`, e.message);
  }
  return null;
}

/**
 * 保存单个文档到磁盘（同时写 .json 原始数据和 .md 文本）
 */
function saveDocToDisk(doc) {
  if (!doc || !doc.id) return false;
  try {
    const kbId = doc.kbId || 'kb-work';
    const kbDir = path.resolve(STORAGE_DIR, sanitizeFileName(kbId));
    ensureDirSync(kbDir);

    const docIdSafe = sanitizeFileName(doc.id);
    const jsonPath = path.resolve(kbDir, `${docIdSafe}.json`);
    const mdName = `${sanitizeFileName(doc.title || doc.id)}.md`;
    const mdPath = path.resolve(kbDir, mdName);

    // 落盘前自动外置文档中的 Base64 图片，保证 JSON 轻量
    externalizeDocImages(doc);

    // 1. 写入结构化 JSON 数据（包含全部 blocks 与元数据）
    fs.writeFileSync(jsonPath, JSON.stringify(doc, null, 2), 'utf-8');

    // 2. 写入纯文本 Markdown 供外部预览与备份
    const mdContent = blocksToMarkdown(doc);
    fs.writeFileSync(mdPath, mdContent, 'utf-8');

    return true;
  } catch (e) {
    console.error(`[太玄手记] 保存文档 ${doc.id} 到磁盘失败:`, e.message);
    return false;
  }
}

/**
 * 增量安全同步某个知识库的文档与目录（自动合并磁盘已有文档，绝不误删历史文件）
 */
function syncVaultToDisk(payload) {
  const { kbId, docs = [], folders = [] } = payload;
  if (!kbId) return false;

  try {
    const kbDir = path.resolve(STORAGE_DIR, sanitizeFileName(kbId));
    ensureDirSync(kbDir);

    // 1. 先读磁盘已有文档（若存在），构建合流映射
    const existing = loadVaultFromDisk(kbId);
    const mergedDocsMap = new Map();
    (existing.docs || []).forEach((d) => mergedDocsMap.set(d.id, d));
    // 用传入的新文档覆盖或新增
    docs.forEach((d) => mergedDocsMap.set(d.id, d));
    const mergedDocs = Array.from(mergedDocsMap.values());

    // 2. 写入当前知识库的索引文件
    const indexData = {
      kbId,
      updatedAt: Date.now(),
      docCount: mergedDocs.length,
      folderCount: folders.length,
      folders,
      docsMeta: mergedDocs.map((d) => ({
        id: d.id,
        title: d.title,
        date: d.date,
        tags: d.tags,
        folderId: d.folderId,
        updatedAt: d.updatedAt,
      })),
    };
    fs.writeFileSync(path.resolve(kbDir, 'kb_index.json'), JSON.stringify(indexData, null, 2), 'utf-8');

    // 3. 逐篇增量保存文档
    for (const doc of docs) {
      saveDocToDisk({ ...doc, kbId });
    }

    // 更新全局 Manifest
    let manifest = { updatedAt: Date.now(), kbs: {} };
    if (fs.existsSync(MANIFEST_FILE)) {
      try {
        manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf-8'));
      } catch (_) {}
    }
    manifest.kbs = manifest.kbs || {};
    manifest.kbs[kbId] = {
      updatedAt: Date.now(),
      docCount: docs.length,
    };
    manifest.lastSyncAt = new Date().toISOString();
    fs.writeFileSync(MANIFEST_FILE, JSON.stringify(manifest, null, 2), 'utf-8');

    return true;
  } catch (e) {
    console.error(`[太玄手记] 全量同步知识库 ${kbId} 到磁盘失败:`, e.message);
    return false;
  }
}

/**
 * 从磁盘读取指定知识库的全部文档
 */
function loadVaultFromDisk(kbId) {
  if (!kbId) return { docs: [], folders: [] };
  const kbDir = path.resolve(STORAGE_DIR, sanitizeFileName(kbId));
  if (!fs.existsSync(kbDir)) {
    return { docs: [], folders: [] };
  }

  try {
    let folders = [];
    const indexFile = path.resolve(kbDir, 'kb_index.json');
    if (fs.existsSync(indexFile)) {
      try {
        const idx = JSON.parse(fs.readFileSync(indexFile, 'utf-8'));
        folders = idx.folders || [];
      } catch (_) {}
    }

    const files = fs.readdirSync(kbDir);
    const docs = [];
    const now = Date.now();
    for (const file of files) {
      if (file.endsWith('.json') && file !== 'kb_index.json') {
        try {
          const jsonFilePath = path.resolve(kbDir, file);
          const content = fs.readFileSync(jsonFilePath, 'utf-8');
          const doc = JSON.parse(content);
          if (doc && doc.id) {
            // 自动检测并清理超过 14 天的垃圾箱文档
            if (doc.isDeleted && doc.deletedAt && now - doc.deletedAt > TRASH_RETENTION_MS) {
              console.log(`[太玄手记] 自动定期清理超过14天的垃圾箱文档: 《${doc.title || doc.id}》`);
              removeDocFromDisk(kbId, doc.id);
            } else {
              // 自动剥离历史文档内嵌的 Base64 大图并回写瘦身后的 JSON
              if (externalizeDocImages(doc)) {
                try {
                  fs.writeFileSync(jsonFilePath, JSON.stringify(doc, null, 2), 'utf-8');
                } catch (_) {}
              }
              docs.push(doc);
            }
          }
        } catch (_) {}
      }
    }

    // 按更新时间倒序
    docs.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    return { docs, folders };
  } catch (e) {
    console.error(`[太玄手记] 从磁盘读取知识库 ${kbId} 失败:`, e.message);
    return { docs: [], folders: [] };
  }
}

/**
 * 读取本地磁盘知识空间元数据，并自动扫描补回磁盘已有但未登记的自定义空间
 */
function listKnowledgeBasesFromDisk() {
  ensureDirSync(STORAGE_DIR);
  let savedKbs = [];
  let deletedIds = new Set();

  if (fs.existsSync(KB_META_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(KB_META_FILE, 'utf-8'));
      if (Array.isArray(parsed)) {
        savedKbs = parsed;
      } else if (parsed && typeof parsed === 'object') {
        savedKbs = Array.isArray(parsed.knowledgeBases) ? parsed.knowledgeBases : [];
        if (Array.isArray(parsed.deletedKbIds)) {
          deletedIds = new Set(parsed.deletedKbIds);
        }
      }
    } catch (_) {}
  }

  const kbMap = new Map();
  savedKbs.forEach((kb) => {
    if (kb && kb.id) kbMap.set(kb.id, kb);
  });

  // 扫描磁盘目录，自动发现并补回缺失的自定义知识空间
  try {
    const entries = fs.readdirSync(STORAGE_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const kbId = entry.name;
      if (!kbId.startsWith('kb-') || kbMap.has(kbId) || deletedIds.has(kbId)) continue;
      if (kbId === 'kb-work' || kbId === 'kb-collect') continue;

      const kbDir = path.resolve(STORAGE_DIR, kbId);
      const indexFile = path.resolve(kbDir, 'kb_index.json');
      let docCount = 0;
      let folderName = '';
      let firstDocTitle = '';
      let updatedAt = Date.now();

      if (fs.existsSync(indexFile)) {
        try {
          const idx = JSON.parse(fs.readFileSync(indexFile, 'utf-8'));
          docCount = Number(idx.docCount) || (Array.isArray(idx.docsMeta) ? idx.docsMeta.length : 0);
          updatedAt = Number(idx.updatedAt) || updatedAt;
          if (Array.isArray(idx.folders) && idx.folders[0]?.name) {
            folderName = idx.folders[0].name;
          }
          if (Array.isArray(idx.docsMeta) && idx.docsMeta[0]?.title) {
            firstDocTitle = idx.docsMeta[0].title;
          }
        } catch (_) {}
      }

      if (!firstDocTitle) {
        try {
          const files = fs.readdirSync(kbDir).filter((f) => f.endsWith('.json') && f !== 'kb_index.json');
          docCount = docCount || files.length;
          if (files[0]) {
            const doc = JSON.parse(fs.readFileSync(path.resolve(kbDir, files[0]), 'utf-8'));
            if (doc && doc.title) firstDocTitle = doc.title;
          }
        } catch (_) {}
      }

      if (docCount === 0 && !folderName) continue;

      const labelParts = [];
      if (folderName) labelParts.push(folderName);
      if (firstDocTitle) labelParts.push(firstDocTitle);
      const recoveredName = labelParts.length > 0
        ? `${labelParts.join(' · ')}${docCount > 1 ? ` 等(${docCount}篇)` : ''}`
        : `已恢复空间 (${kbId.slice(-4)})`;

      kbMap.set(kbId, {
        id: kbId,
        name: recoveredName,
        iconName: 'FolderTree',
        description: `从本地磁盘索引自动恢复的知识空间（共 ${docCount} 篇笔记，可点击设置重命名）`,
        createdAt: updatedAt,
        updatedAt,
      });
    }
  } catch (e) {
    console.error('[太玄手记] 扫描磁盘知识空间失败:', e.message);
  }

  return Array.from(kbMap.values());
}

/**
 * 将知识空间元数据列表持久化保存到磁盘
 */
function saveKnowledgeBasesToDisk(payload) {
  try {
    ensureDirSync(STORAGE_DIR);
    const kbs = Array.isArray(payload) ? payload : (Array.isArray(payload?.knowledgeBases) ? payload.knowledgeBases : []);
    let deletedKbIds = [];
    if (fs.existsSync(KB_META_FILE)) {
      try {
        const old = JSON.parse(fs.readFileSync(KB_META_FILE, 'utf-8'));
        if (Array.isArray(old?.deletedKbIds)) deletedKbIds = old.deletedKbIds;
      } catch (_) {}
    }
    if (Array.isArray(payload?.deletedKbIds)) {
      const merged = new Set([...deletedKbIds, ...payload.deletedKbIds]);
      // 若某个空间被重新保留或新建，从 deletedKbIds 中移除
      kbs.forEach((kb) => merged.delete(kb.id));
      deletedKbIds = Array.from(merged);
    } else {
      const activeSet = new Set(kbs.map((kb) => kb.id));
      deletedKbIds = deletedKbIds.filter((id) => !activeSet.has(id));
    }

    fs.writeFileSync(
      KB_META_FILE,
      JSON.stringify({ updatedAt: Date.now(), knowledgeBases: kbs, deletedKbIds }, null, 2),
      'utf-8'
    );
    return true;
  } catch (e) {
    console.error('[太玄手记] 保存知识空间元数据失败:', e.message);
    return false;
  }
}

/**
 * 辅助从 Request 中读取 JSON Body
 */
function parseJsonBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    req.on('end', () => {
      try {
        const body = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(body || '{}'));
      } catch (e) {
        resolve({});
      }
    });
  });
}

/**
 * Vite 中间件导出
 */
function createTaixuanNotesMiddleware() {
  return async (req, res, next) => {
    const url = req.url || '';

    if (!url.startsWith('/api/taixuan-notes/')) {
      return next();
    }

    // 0. 静态读取外置落盘图片资源（注意在设置 JSON 响应头之前处理）
    if (url.startsWith('/api/taixuan-notes/assets/') && req.method === 'GET') {
      const cleanPath = url.split('?')[0];
      const rawName = decodeURIComponent(cleanPath.replace('/api/taixuan-notes/assets/', ''));
      const safeName = path.basename(rawName);
      if (!safeName || safeName !== rawName || safeName.includes('..')) {
        res.writeHead(400);
        return res.end('Invalid asset name');
      }
      const filePath = path.resolve(ASSETS_DIR, safeName);
      if (!filePath.startsWith(ASSETS_DIR) || !fs.existsSync(filePath)) {
        res.writeHead(404);
        return res.end('Asset not found');
      }
      const ext = path.extname(safeName).toLowerCase();
      res.setHeader('Content-Type', EXT_TO_MIME[ext] || 'application/octet-stream');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.writeHead(200);
      return fs.createReadStream(filePath).pipe(res);
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    // 0.5 上传并外置图片资源，返回短 URL
    if (url.startsWith('/api/taixuan-notes/upload-image') && req.method === 'POST') {
      const body = await parseJsonBody(req);
      const dataUrl = body && typeof body.dataUrl === 'string' ? body.dataUrl : '';
      if (!dataUrl) {
        res.writeHead(400);
        return res.end(JSON.stringify({ success: false, message: '缺少图片数据' }));
      }
      const result = externalizeDataUrl(dataUrl);
      if (result.changed) {
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, url: result.url }));
      }
      res.writeHead(400);
      return res.end(JSON.stringify({ success: false, message: '图片格式不支持或解析失败' }));
    }

    // 0. 读取与保存知识空间列表元数据（自动从磁盘补回缺失的自定义空间）
    if (url.startsWith('/api/taixuan-notes/list-kbs') && req.method === 'GET') {
      const knowledgeBases = listKnowledgeBasesFromDisk();
      res.writeHead(200);
      return res.end(JSON.stringify({ success: true, knowledgeBases }));
    }

    if (url.startsWith('/api/taixuan-notes/save-kbs') && req.method === 'POST') {
      const payload = await parseJsonBody(req);
      const ok = saveKnowledgeBasesToDisk(payload);
      res.writeHead(ok ? 200 : 500);
      return res.end(JSON.stringify({ success: ok }));
    }

    // 1. 获取指定知识库的磁盘数据
    if (url.startsWith('/api/taixuan-notes/load') && req.method === 'GET') {
      const parsedUrl = new URL(url, 'http://localhost');
      const kbId = parsedUrl.searchParams.get('kbId') || 'kb-work';
      const data = loadVaultFromDisk(kbId);
      res.writeHead(200);
      return res.end(JSON.stringify({ success: true, data, storageDir: STORAGE_DIR }));
    }

    // 2. 保存单个文档到本地磁盘
    if (url.startsWith('/api/taixuan-notes/save-doc') && req.method === 'POST') {
      const doc = await parseJsonBody(req);
      const ok = saveDocToDisk(doc);
      res.writeHead(ok ? 200 : 500);
      return res.end(
        JSON.stringify({
          success: ok,
          message: ok ? '文档已持久化落盘至本地文件系统' : '落盘失败',
          savedAt: Date.now(),
        })
      );
    }

    // 3. 全量同步整个知识库到磁盘
    if (url.startsWith('/api/taixuan-notes/sync-all') && req.method === 'POST') {
      const payload = await parseJsonBody(req);
      const ok = syncVaultToDisk(payload);
      res.writeHead(ok ? 200 : 500);
      return res.end(
        JSON.stringify({
          success: ok,
          message: ok ? '知识库全部文档与目录已成功保存至本地硬盘' : '同步失败',
          syncedAt: Date.now(),
          storageDir: STORAGE_DIR,
        })
      );
    }

    // 4. 从本地磁盘彻底删除某篇文档
    if (url.startsWith('/api/taixuan-notes/delete-doc') && req.method === 'POST') {
      const payload = await parseJsonBody(req);
      const { kbId, docId } = payload;
      const ok = removeDocFromDisk(kbId, docId);
      res.writeHead(ok ? 200 : 500);
      return res.end(
        JSON.stringify({
          success: ok,
          message: ok ? '文档已从本地磁盘彻底永久删除' : '删除失败',
        })
      );
    }

    // 5. 获取落盘存储健康状态与绝对路径
    if (url.startsWith('/api/taixuan-notes/status') && req.method === 'GET') {
      res.writeHead(200);
      return res.end(
        JSON.stringify({
          success: true,
          storageDir: STORAGE_DIR,
          exists: fs.existsSync(STORAGE_DIR),
          time: new Date().toISOString(),
        })
      );
    }

    return next();
  };
}

module.exports = {
  createTaixuanNotesMiddleware,
  STORAGE_DIR,
  saveDocToDisk,
  syncVaultToDisk,
  loadVaultFromDisk,
};
