'use strict';
/**
 * 微信公众号工作台后台服务
 * 提供：公众号文章内容抓取、本地草稿编辑管理、代理浏览器快速发布与定时调度执行
 */

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

function genId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function decodeHtmlEntities(str = '') {
  return String(str)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'");
}

function stripTagsToText(html = '') {
  return decodeHtmlEntities(
    String(html)
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|section|h1|h2|h3|h4|li|blockquote)>/gi, '\n\n')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseWechatHtml(html, url) {
  const pickMeta = (prop) => {
    const m1 = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`, 'i'));
    if (m1) return decodeHtmlEntities(m1[1]).trim();
    const m2 = html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${prop}["']`, 'i'));
    return m2 ? decodeHtmlEntities(m2[1]).trim() : '';
  };

  const titleMatch = html.match(/id=["']activity-name["'][^>]*>([\s\S]*?)<\/h\d>/i) || html.match(/var\s+msg_title\s*=\s*['"]([^'"]+)['"]/i);
  const accountMatch = html.match(/id=["']js_name["'][^>]*>([\s\S]*?)<\/a>/i) || html.match(/var\s+nickname\s*=\s*['"]([^'"]+)['"]/i);
  const authorMatch = html.match(/<span[^>]+class=["'][^"']*rich_media_meta_text[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
  const timeMatch = html.match(/var\s+ct\s*=\s*["']?(\d{10})["']?/i);
  const jsContentMatch = html.match(/<div[^>]+id=["']js_content["'][^>]*>([\s\S]*?)<\/div>\s*(?:<script|<div[^>]+class=["']rich_media_tool)/i);

  const title = stripTagsToText(titleMatch ? titleMatch[1] : '') || pickMeta('og:title') || pickMeta('twitter:title') || '未命名公众号文章';
  const accountName = stripTagsToText(accountMatch ? accountMatch[1] : '') || pickMeta('og:article:author') || '微信公众号';
  const author = stripTagsToText(authorMatch ? authorMatch[1] : '') || accountName;
  const cover = pickMeta('og:image') || pickMeta('twitter:image') || '';
  const digest = pickMeta('description') || pickMeta('og:description') || '';
  const contentHtml = jsContentMatch ? jsContentMatch[1].trim() : '';
  const contentText = contentHtml ? stripTagsToText(contentHtml) : (digest || '未能提取正文内容，建议通过代理浏览器打开原文查看。');
  const publishTime = timeMatch
    ? new Date(Number(timeMatch[1]) * 1000).toISOString()
    : new Date().toISOString();

  return {
    url,
    title,
    accountName,
    author,
    cover,
    digest: digest || contentText.slice(0, 120),
    contentHtml,
    contentText,
    publishTime,
  };
}

/** 将 Markdown/纯文本渲染为适用于微信公众号的六色极简排版 HTML */
function renderWechatArticleHtml(content = '', theme = 'minimal-blue') {
  const accent = theme === 'midnight' ? '#080F35' : '#0131CD';
  const lines = String(content || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('### ')) {
      blocks.push(`<h3 style="margin:20px 0 10px;font-size:17px;font-weight:700;color:#080F35;border-left:4px solid ${accent};padding-left:10px;">${line.slice(4)}</h3>`);
    } else if (line.startsWith('## ')) {
      blocks.push(`<h2 style="margin:24px 0 12px;font-size:19px;font-weight:800;color:${accent};border-bottom:2px solid #E8EFFF;padding-bottom:6px;">${line.slice(3)}</h2>`);
    } else if (line.startsWith('# ')) {
      blocks.push(`<h1 style="margin:24px 0 14px;font-size:21px;font-weight:800;color:#080F35;">${line.slice(2)}</h1>`);
    } else if (line.startsWith('> ')) {
      blocks.push(`<blockquote style="margin:14px 0;padding:12px 16px;background:#E8EFFF;border-left:4px solid ${accent};border-radius:8px;color:#080F35;font-size:15px;line-height:1.75;">${line.slice(2)}</blockquote>`);
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      blocks.push(`<p style="margin:6px 0;padding-left:14px;font-size:15.5px;line-height:1.85;color:#080F35;">• ${line.slice(2)}</p>`);
    } else {
      const formatted = line.replace(/\*\*(.+?)\*\*/g, `<strong style="color:${accent};font-weight:700;">$1</strong>`);
      blocks.push(`<p style="margin:12px 0;font-size:15.5px;line-height:1.85;color:#080F35;">${formatted}</p>`);
    }
  }
  return `<section style="font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif;padding:8px 4px;">${blocks.join('')}</section>`;
}

class WechatService {
  constructor(dataDir, browser, options = {}) {
    this.dataDir = dataDir || path.join(__dirname, 'data');
    this.dataFile = path.join(this.dataDir, 'wechat-data.json');
    this.browser = browser;
    this.fetcher = options.fetcher || fetch;
    this.data = {
      articles: [],
      drafts: [],
      schedules: [],
    };
    this.initialized = false;
    this.schedulerTimer = null;
    this.runningScheduleIds = new Set();
  }

  async init() {
    if (this.initialized) return;
    await fs.mkdir(this.dataDir, { recursive: true });
    try {
      const raw = await fs.readFile(this.dataFile, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        this.data.articles = Array.isArray(parsed.articles) ? parsed.articles : [];
        this.data.drafts = Array.isArray(parsed.drafts) ? parsed.drafts : [];
        this.data.schedules = Array.isArray(parsed.schedules) ? parsed.schedules : [];
      }
    } catch {
      await this.save();
    }
    this.initialized = true;
    this.startScheduler();
  }

  async save() {
    await fs.mkdir(this.dataDir, { recursive: true });
    await fs.writeFile(this.dataFile, JSON.stringify(this.data, null, 2), 'utf8');
  }

  getState() {
    return {
      articles: this.data.articles,
      drafts: this.data.drafts,
      schedules: this.data.schedules,
    };
  }

  normalizeArticleUrl(rawUrl) {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) return '';
    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new Error(`无效的文章链接：${trimmed}`);
    }
    if (!/^https?:$/.test(parsed.protocol)) {
      throw new Error(`仅支持 http/https 链接：${trimmed}`);
    }
    return parsed.toString();
  }

  async fetchSingleArticle(url) {
    // 若浏览器代理已启动，优先用持久化上下文打开文章页提取 DOM
    if (this.browser && this.browser.context) {
      let page = null;
      try {
        page = await this.browser.context.newPage();
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
        await page.waitForSelector('#activity-name, #js_content, body', { timeout: 8000 }).catch(() => {});
        const extracted = await page.evaluate(() => {
          const textOf = (sel) => (document.querySelector(sel)?.textContent || '').trim();
          const metaOf = (prop) => (document.querySelector(`meta[property="${prop}"], meta[name="${prop}"]`)?.getAttribute('content') || '').trim();
          const title = textOf('#activity-name') || metaOf('og:title') || document.title || '';
          const accountName = textOf('#js_name') || metaOf('og:article:author') || '微信公众号';
          const author = textOf('.rich_media_meta_text') || accountName;
          const publishTimeText = textOf('#publish_time');
          const cover = metaOf('og:image') || '';
          const digest = metaOf('description') || metaOf('og:description') || '';
          const jsContentEl = document.querySelector('#js_content');
          const contentHtml = jsContentEl ? jsContentEl.innerHTML.trim() : '';
          const contentText = jsContentEl ? (jsContentEl.innerText || jsContentEl.textContent || '').trim() : '';
          return { title, accountName, author, publishTimeText, cover, digest, contentHtml, contentText };
        });
        if (extracted && (extracted.contentText || extracted.title)) {
          return {
            url,
            title: extracted.title || '未命名公众号文章',
            accountName: extracted.accountName || '微信公众号',
            author: extracted.author || extracted.accountName || '微信公众号',
            cover: extracted.cover || '',
            digest: extracted.digest || (extracted.contentText || '').slice(0, 120),
            contentHtml: extracted.contentHtml || '',
            contentText: extracted.contentText || extracted.digest || '',
            publishTime: extracted.publishTimeText || new Date().toISOString(),
          };
        }
      } catch {
        // 代理页面提取失败时自动回退至 HTTP 抓取
      } finally {
        if (page) await page.close().catch(() => {});
      }
    }

    const res = await this.fetcher(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) {
      throw new Error(`抓取失败（HTTP ${res.status}）：${url}`);
    }
    const html = await res.text();
    return parseWechatHtml(html, url);
  }

  async collectArticles({ urls = [] } = {}) {
    await this.init();
    const list = (Array.isArray(urls) ? urls : String(urls || '').split(/\r?\n/))
      .map((u) => String(u || '').trim())
      .filter(Boolean);
    if (!list.length) {
      throw new Error('请输入至少一条微信公众号文章链接');
    }

    let added = 0;
    let updated = 0;
    const errors = [];
    const results = [];

    for (const rawUrl of list) {
      try {
        const normalized = this.normalizeArticleUrl(rawUrl);
        const parsed = await this.fetchSingleArticle(normalized);
        const now = new Date().toISOString();
        const existingIndex = this.data.articles.findIndex((item) => item.url === normalized);
        if (existingIndex >= 0) {
          const updatedItem = { ...this.data.articles[existingIndex], ...parsed, fetchedAt: now };
          this.data.articles[existingIndex] = updatedItem;
          updated += 1;
          results.push(updatedItem);
        } else {
          const newItem = { id: genId('wxart'), ...parsed, fetchedAt: now };
          this.data.articles.unshift(newItem);
          added += 1;
          results.push(newItem);
        }
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }

    await this.save();
    if (!results.length && errors.length) {
      throw new Error(errors[0]);
    }
    return { added, updated, errors, articles: this.data.articles };
  }

  async deleteArticle(id) {
    await this.init();
    this.data.articles = this.data.articles.filter((a) => a.id !== id);
    await this.save();
    return { articles: this.data.articles };
  }

  async saveDraft(payload = {}) {
    await this.init();
    const title = String(payload.title || '').trim();
    const content = String(payload.content || '').trim();
    if (!title) throw new Error('请填写公众号文章标题');
    if (!content) throw new Error('请填写公众号文章正文');

    const now = new Date().toISOString();
    const theme = payload.theme === 'midnight' ? 'midnight' : 'minimal-blue';
    const digest = String(payload.digest || '').trim() || stripTagsToText(content).slice(0, 120);
    const author = String(payload.author || '').trim();
    const cover = String(payload.cover || '').trim();
    const sourceUrl = String(payload.sourceUrl || '').trim();
    const contentFormat = payload.contentFormat === 'html' ? 'html' : 'markdown';
    const renderedHtml = contentFormat === 'html' ? content : renderWechatArticleHtml(content, theme);

    if (payload.id) {
      const idx = this.data.drafts.findIndex((d) => d.id === payload.id);
      if (idx >= 0) {
        const next = {
          ...this.data.drafts[idx],
          title,
          author,
          digest,
          cover,
          content,
          contentFormat,
          theme,
          renderedHtml,
          sourceUrl,
          updatedAt: now,
        };
        this.data.drafts[idx] = next;
        await this.save();
        return { draft: next, drafts: this.data.drafts };
      }
    }

    const created = {
      id: genId('wxdraft'),
      title,
      author,
      digest,
      cover,
      content,
      contentFormat,
      theme,
      renderedHtml,
      sourceUrl,
      sourceArticleId: payload.sourceArticleId || null,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    };
    this.data.drafts.unshift(created);
    await this.save();
    return { draft: created, drafts: this.data.drafts };
  }

  async deleteDraft(id) {
    await this.init();
    this.data.drafts = this.data.drafts.filter((d) => d.id !== id);
    await this.save();
    return { drafts: this.data.drafts };
  }

  async publishDraftViaProxy(draft, mode = 'draft_box') {
    if (!this.browser) {
      throw new Error('微信公众号浏览器代理未初始化');
    }
    const authState = await this.browser.state();
    if (authState.status !== 'logged-in') {
      throw new Error('微信公众号尚未授权登录，请先点击“授权登录”扫码登录微信公众平台后再发布');
    }

    await this.browser.ready({ forAuth: true });
    let page = this.browser.context.pages().find((p) => !p.isClosed() && /mp\.weixin\.qq\.com/.test(p.url()));
    if (!page) {
      page = await this.browser.context.newPage();
      await page.goto('https://mp.weixin.qq.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    }
    await this.browser.showWindow().catch(() => {});

    const currentUrl = page.url();
    const tokenMatch = currentUrl.match(/[?&]token=(\d+)/);
    if (!tokenMatch) {
      throw new Error('未检测到公众平台有效会话 token，请在代理浏览器中确认已进入公众号后台主页后重试');
    }
    const token = tokenMatch[1];

    const editUrl = `https://mp.weixin.qq.com/cgi-bin/appmsg?t=media/appmsg_edit_v2&action=edit&isNew=1&type=77&token=${token}&lang=zh_CN`;
    await page.goto(editUrl, { waitUntil: 'domcontentloaded', timeout: 35000 });
    await page.waitForSelector('#title, input[placeholder*="标题"], .ProseMirror[contenteditable="true"]', { timeout: 15000 });

    // 填充标题
    const titleInput = page.locator('#title, input[placeholder*="请在这里输入标题"], textarea[placeholder*="标题"]').first();
    if (await titleInput.count()) {
      await titleInput.fill(draft.title);
    }

    // 填充作者
    if (draft.author) {
      const authorInput = page.locator('#author, input[placeholder*="请输入作者"]').first();
      if (await authorInput.count()) {
        await authorInput.fill(draft.author);
      }
    }

    // 注入富文本正文
    const htmlPayload = draft.renderedHtml || renderWechatArticleHtml(draft.content, draft.theme);
    const editorFilled = await page.evaluate((html) => {
      const pm = document.querySelector('.ProseMirror[contenteditable="true"], [contenteditable="true"].edui-body-container');
      if (pm) {
        pm.focus();
        pm.innerHTML = html;
        pm.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      }
      const iframe = document.querySelector('iframe[id^="ueditor_"]');
      if (iframe && iframe.contentDocument && iframe.contentDocument.body) {
        iframe.contentDocument.body.innerHTML = html;
        iframe.contentDocument.body.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      }
      return false;
    }, htmlPayload);

    if (!editorFilled) {
      throw new Error('未能在微信公众平台编辑页定位到正文编辑器，请确认页面加载完成后重试');
    }

    // 填充摘要（如果存在摘要输入框）
    if (draft.digest) {
      const digestInput = page.locator('textarea[placeholder*="选填"], #js_description').first();
      if (await digestInput.count()) {
        await digestInput.fill(draft.digest.slice(0, 120)).catch(() => {});
      }
    }

    // 点击「保存为草稿」
    const saveDraftBtn = page.locator('#js_submit, button:has-text("保存为草稿"), button:has-text("存草稿")').first();
    if (await saveDraftBtn.count()) {
      await saveDraftBtn.click({ timeout: 8000 });
      await page.waitForTimeout(1500);
    }

    // 若模式为立即发表，触发发表按钮（微信最终群发若需扫码确认会在代理窗口弹出二维码）
    let actionMessage = '已通过代理浏览器自动填充并保存至微信公众平台草稿箱';
    if (mode === 'publish') {
      const publishBtn = page.locator('#js_send, button:has-text("发表"), button:has-text("群发")').first();
      if (await publishBtn.count()) {
        await publishBtn.click({ timeout: 8000 });
        actionMessage = '已通过代理浏览器提交发表请求（如平台要求管理员扫码确认，请在代理窗口完成扫码）';
      } else {
        actionMessage = '已保存至微信草稿箱，未找到直接发表按钮，请在代理窗口确认群发';
      }
    }

    await this.browser.save().catch(() => {});
    return {
      remoteUrl: page.url(),
      message: actionMessage,
    };
  }

  async createSchedule({ draftId, mode = 'draft_box', scheduledAt, immediate = false } = {}) {
    await this.init();
    const draft = this.data.drafts.find((d) => d.id === draftId);
    if (!draft) {
      throw new Error('未找到指定的草稿，请先保存草稿后再安排发布');
    }

    const now = new Date().toISOString();
    const normalizedMode = mode === 'publish' ? 'publish' : 'draft_box';
    const targetTime = immediate
      ? now
      : (() => {
          const ts = Date.parse(String(scheduledAt || ''));
          if (!Number.isFinite(ts)) {
            throw new Error('请设置有效的定时发布时间');
          }
          return new Date(ts).toISOString();
        })();

    const schedule = {
      id: genId('wxsched'),
      draftId: draft.id,
      draftTitle: draft.title,
      mode: normalizedMode,
      scheduledAt: targetTime,
      status: 'pending',
      resultMessage: immediate ? '准备立即代理发布…' : '等待到达预定时间自动代理发布',
      remoteUrl: '',
      executedAt: null,
      createdAt: now,
    };
    this.data.schedules.unshift(schedule);
    draft.status = 'scheduled';
    draft.updatedAt = now;
    await this.save();

    if (immediate) {
      return await this.executeSchedule(schedule.id);
    }
    return { schedule, schedules: this.data.schedules, drafts: this.data.drafts };
  }

  async executeSchedule(scheduleId) {
    await this.init();
    const schedule = this.data.schedules.find((s) => s.id === scheduleId);
    if (!schedule) {
      throw new Error('未找到指定的发布任务');
    }
    if (this.runningScheduleIds.has(scheduleId)) {
      return { schedule, schedules: this.data.schedules, drafts: this.data.drafts };
    }

    const draft = this.data.drafts.find((d) => d.id === schedule.draftId);
    if (!draft) {
      schedule.status = 'failed';
      schedule.resultMessage = '关联草稿已被删除，无法执行发布';
      schedule.executedAt = new Date().toISOString();
      await this.save();
      throw new Error(schedule.resultMessage);
    }

    this.runningScheduleIds.add(scheduleId);
    schedule.status = 'running';
    schedule.resultMessage = '正在通过代理浏览器同步发布至微信公众号平台…';
    await this.save();

    try {
      const outcome = await this.publishDraftViaProxy(draft, schedule.mode);
      const doneAt = new Date().toISOString();
      schedule.status = 'published';
      schedule.resultMessage = outcome.message;
      schedule.remoteUrl = outcome.remoteUrl || '';
      schedule.executedAt = doneAt;
      draft.status = 'published';
      draft.updatedAt = doneAt;
      await this.save();
      return { schedule, schedules: this.data.schedules, drafts: this.data.drafts };
    } catch (err) {
      const failAt = new Date().toISOString();
      schedule.status = 'failed';
      schedule.resultMessage = err instanceof Error ? err.message : String(err);
      schedule.executedAt = failAt;
      await this.save();
      throw err;
    } finally {
      this.runningScheduleIds.delete(scheduleId);
    }
  }

  async cancelSchedule(scheduleId) {
    await this.init();
    const schedule = this.data.schedules.find((s) => s.id === scheduleId);
    if (!schedule) throw new Error('未找到指定的发布任务');
    if (schedule.status === 'running') throw new Error('任务正在执行中，无法取消');
    schedule.status = 'cancelled';
    schedule.resultMessage = '已取消定时发布';
    await this.save();
    return { schedule, schedules: this.data.schedules };
  }

  async deleteSchedule(scheduleId) {
    await this.init();
    this.data.schedules = this.data.schedules.filter((s) => s.id !== scheduleId);
    await this.save();
    return { schedules: this.data.schedules };
  }

  async runDueSchedules() {
    if (!this.initialized) return;
    const now = Date.now();
    const due = this.data.schedules.filter(
      (s) => s.status === 'pending' && Date.parse(s.scheduledAt) <= now && !this.runningScheduleIds.has(s.id)
    );
    for (const item of due) {
      await this.executeSchedule(item.id).catch(() => {});
    }
  }

  startScheduler() {
    if (this.schedulerTimer) return;
    this.schedulerTimer = setInterval(() => {
      void this.runDueSchedules();
    }, 15000);
    if (typeof this.schedulerTimer.unref === 'function') {
      this.schedulerTimer.unref();
    }
  }

  stopScheduler() {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }
}

module.exports = {
  WechatService,
  parseWechatHtml,
  renderWechatArticleHtml,
  stripTagsToText,
};
