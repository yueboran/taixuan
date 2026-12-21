'use strict';
/**
 * 网站快速导航与多账号持久化登录态管理服务
 * 支持 Gemini、ChatGPT、Claude、Grok、DeepSeek、Kimi、通义千问、豆包及自定义网站的多账号隔离持久化会话
 */

const path = require('node:path');
const fs = require('node:fs/promises');
const { SocialBrowser, AI_AGENT_CONFIGS, inspectAiLogin } = require('./browser.cjs');
const { showReader } = require('../page-studio/integration/browser.cjs');

const PRESET_SITES = [
  {
    id: 'gemini',
    name: 'Gemini',
    url: 'https://gemini.google.com',
    category: 'overseas',
    description: 'Google 新一代多模态大模型与深度研究助手',
    agentKey: 'ai-gemini',
    isPreset: true,
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    url: 'https://chatgpt.com',
    category: 'overseas',
    description: 'OpenAI 旗舰对话与推理工作台',
    agentKey: 'ai-chatgpt',
    isPreset: true,
  },
  {
    id: 'claude',
    name: 'Claude',
    url: 'https://claude.ai',
    category: 'overseas',
    description: 'Anthropic 长文本分析与工程编程助手',
    agentKey: 'ai-claude',
    isPreset: true,
  },
  {
    id: 'grok',
    name: 'Grok',
    url: 'https://grok.com',
    category: 'overseas',
    description: 'xAI 实时信息检索与多维对话引擎',
    agentKey: 'ai-grok',
    isPreset: true,
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    url: 'https://chat.deepseek.com',
    category: 'domestic',
    description: '深度求索 R1/V3 推理与代码问答平台',
    agentKey: 'ai-deepseek',
    isPreset: true,
  },
  {
    id: 'kimi',
    name: 'Kimi',
    url: 'https://kimi.moonshot.cn',
    category: 'domestic',
    description: '月之暗面长上下文解析与联网搜索助手',
    agentKey: 'ai-kimi',
    isPreset: true,
  },
  {
    id: 'qianwen',
    name: '通义千问',
    url: 'https://www.qianwen.com/',
    category: 'domestic',
    description: '阿里云全能工作学习与音视频解析助手',
    agentKey: 'ai-qianwen',
    isPreset: true,
  },
  {
    id: 'doubao',
    name: '豆包',
    url: 'https://www.doubao.com',
    category: 'domestic',
    description: '字节跳动多场景效率与创作助手',
    agentKey: 'ai-doubao',
    isPreset: true,
  },
];

const browsersKey = Symbol.for('starmap.site-nav-browsers');
const browsersPool = globalThis[browsersKey] || (globalThis[browsersKey] = new Map());
const sharedKey = Symbol.for('starmap.site-nav-shared-sessions');
const sharedSessions = globalThis[sharedKey] || (globalThis[sharedKey] = new Map());
const mutationsKey = Symbol.for('starmap.site-nav-mutations');
const mutations = globalThis[mutationsKey] || (globalThis[mutationsKey] = new Map());

function mutate(operation) {
  const root = getRootDir();
  const pending = (mutations.get(root) || Promise.resolve()).catch(() => {}).then(operation);
  mutations.set(root, pending);
  return pending.finally(() => {
    if (mutations.get(root) === pending) mutations.delete(root);
  });
}

function getRootDir() {
  return process.env.SOCIAL_DATA_DIR || path.join(__dirname, '数据');
}

function getStoreFile() {
  return path.join(getRootDir(), 'ai-site-accounts.json');
}

async function readStore() {
  const file = getStoreFile();
  try {
    const raw = await fs.readFile(file, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      customSites: Array.isArray(parsed.customSites) ? parsed.customSites : [],
      siteOverrides: parsed.siteOverrides && typeof parsed.siteOverrides === 'object' && !Array.isArray(parsed.siteOverrides) ? parsed.siteOverrides : {},
      accountsBySite: parsed.accountsBySite && typeof parsed.accountsBySite === 'object' ? parsed.accountsBySite : {},
      activeAccountBySite: parsed.activeAccountBySite && typeof parsed.activeAccountBySite === 'object' ? parsed.activeAccountBySite : {},
      sharedBySite: parsed.sharedBySite && typeof parsed.sharedBySite === 'object' && !Array.isArray(parsed.sharedBySite) ? parsed.sharedBySite : {},
      pendingSharedResets: Array.isArray(parsed.pendingSharedResets) ? parsed.pendingSharedResets : [],
    };
  } catch {
    return { customSites: [], siteOverrides: {}, accountsBySite: {}, activeAccountBySite: {}, sharedBySite: {}, pendingSharedResets: [] };
  }
}

async function writeStore(store) {
  const root = getRootDir();
  await fs.mkdir(root, { recursive: true });
  const file = getStoreFile();
  await fs.writeFile(file + '.tmp', JSON.stringify(store, null, 2), 'utf8');
  await fs.rename(file + '.tmp', file);
}

function ensureSiteAccounts(store, siteId) {
  if (!Array.isArray(store.accountsBySite[siteId])) {
    store.accountsBySite[siteId] = [];
  }
  const list = store.accountsBySite[siteId];
  if (list.length === 0) {
    store.activeAccountBySite[siteId] = null;
  } else if (!store.activeAccountBySite[siteId] || !list.some((a) => a.id === store.activeAccountBySite[siteId])) {
    store.activeAccountBySite[siteId] = list[0].id;
  }
}

function getAllSitesFromStore(store) {
  const overrides = store.siteOverrides || {};
  return [...PRESET_SITES, ...store.customSites].map((site) => {
    const patch = overrides[site.id];
    return patch ? { ...site, ...patch } : site;
  });
}

function buildDomainRegex(urlStr) {
  try {
    const host = new URL(urlStr).hostname;
    if (require('node:net').isIP(host) || host.startsWith('[')) return new RegExp(`^${host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    const parts = host.split('.');
    const baseHost = parts.length >= 2 ? parts.slice(-2).join('.') : host;
    const escaped = baseHost.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|\\.)${escaped}$`, 'i');
  } catch {
    return /$^/;
  }
}

function getSitePort(siteId) {
  let hash = 0;
  for (const ch of String(siteId)) hash = (hash * 31 + ch.charCodeAt(0)) % 400;
  return 44200 + hash;
}

const accountKey = (site, accountId) => `${site.id}::${accountId}`;

function getBrowserInstance(site, accountId = 'default') {
  const safeAcc = accountId || 'default';
  const poolKey = `${getRootDir()}::${accountKey(site, safeAcc)}`;
  if (!browsersPool.has(poolKey)) {
    const inst = new SocialBrowser(getRootDir(), { minimized: false });
    if (site.agentKey && AI_AGENT_CONFIGS[site.agentKey]) {
      inst.platform = site.agentKey;
    } else {
      inst.platform = `site-${site.id}`;
      inst.customSite = site.url;
      inst.customLabel = site.name;
      inst.customDomain = buildDomainRegex(site.url);
      inst.customPort = getSitePort(site.id);
    }
    inst.accountId = safeAcc;
    browsersPool.set(poolKey, inst);
  }
  const browser = browsersPool.get(poolKey);
  Object.setPrototypeOf(browser, SocialBrowser.prototype);
  return browser;
}

function getSharedSession() {
  const root = getRootDir();
  if (!sharedSessions.has(root)) {
    const browser = new SocialBrowser(root, { minimized: false, debugPort: 44187 });
    const session = { browser, pages: new Map(), cookieScopes: [] };
    browser.platform = 'site-nav-shared';
    browser.customLabel = '网站快速导航';
    browser.customSite = 'about:blank';
    browser.ownsCookie = cookie => session.cookieScopes.some(account => account.ownsCookie(cookie));
    sharedSessions.set(root, session);
  }
  const session = sharedSessions.get(root);
  Object.setPrototypeOf(session.browser, SocialBrowser.prototype);
  return session;
}

function updateSharedCookieScopes(store, session) {
  session.cookieScopes = getAllSitesFromStore(store).flatMap(site => {
    const account = store.sharedBySite[site.id];
    return account ? [getBrowserInstance(site, account.accountId)] : [];
  });
}

function siteOrigin(url) {
  try {
    const parsed = new URL(url);
    return /^https?:$/.test(parsed.protocol) ? parsed.origin : '';
  } catch {
    return '';
  }
}

function pageMatchesSite(page, site) {
  const origin = siteOrigin(site.url);
  return origin && !page.isClosed() && siteOrigin(page.url()) === origin;
}

function findSharedTab(site, accountId) {
  const { browser, pages } = getSharedSession();
  const page = pages.get(accountKey(site, accountId));
  if (page && !page.isClosed() && page.context() === browser.context) return page;
  return browser.context?.pages().find(candidate => pageMatchesSite(candidate, site));
}

function canUseSharedBrowser(store, site) {
  if (store.sharedBySite[site.id] || site.isPreset) return true;
  const host = new URL(site.url).hostname;
  const domain = buildDomainRegex(site.url);
  return !getAllSitesFromStore(store).some(other => other.id !== site.id &&
    (other.isPreset || store.sharedBySite[other.id]) &&
    ((AI_AGENT_CONFIGS[other.agentKey]?.domain || buildDomainRegex(other.url)).test(host) || domain.test(new URL(other.url).hostname)));
}

function parkedSessionFile(browser) {
  return `${browser.sessionFile}.parked`;
}

async function readSession(file) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
    return null;
  }
}

async function visitLocalStorage(context, origins, operation) {
  if (!origins.length) return [];
  const page = await context.newPage();
  let cdp;
  try {
    cdp = await context.newCDPSession(page);
    await cdp.send('Network.setBypassServiceWorker', { bypass: true });
    await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
    const result = [];
    for (const origin of origins) {
      await page.goto(origin, { waitUntil: 'commit' });
      result.push(await operation(page, origin));
    }
    return result;
  } finally {
    await cdp?.detach().catch(() => {});
    await page.close();
  }
}

async function captureAccountStorage(context, browser, urls) {
  const origins = [...new Set(urls.map(siteOrigin).filter(origin => origin && browser.ownsCookie({ domain: new URL(origin).hostname })))];
  return {
    cookies: (await context.cookies()).filter(c => browser.ownsCookie(c)),
    origins: await visitLocalStorage(context, origins, async (page, origin) => ({
      origin,
      entries: await page.evaluate(() => Object.entries(localStorage)),
    })),
  };
}

async function restoreAccountStorage(context, snapshot, browser) {
  const cookies = (snapshot.cookies || []).filter(c => c && typeof c.domain === 'string' && browser.ownsCookie(c) &&
    (c.expires === -1 || c.expires > Date.now() / 1000));
  if (cookies.length) await context.addCookies(cookies);
  const local = (snapshot.origins || []).filter(entry => {
    const origin = siteOrigin(entry.origin);
    return origin && browser.ownsCookie({ domain: new URL(origin).hostname });
  });
  await visitLocalStorage(context, local.map(entry => entry.origin), (page, origin) =>
    page.evaluate(entries => {
      localStorage.clear();
      for (const [name, value] of entries) localStorage.setItem(name, value);
    }, local.find(entry => entry.origin === origin).entries));
}

async function openIsolatedTab(site, browser) {
  const file = parkedSessionFile(browser);
  const parked = await readSession(file);
  if (!parked) {
    const result = await browser.fastOpen(site.url);
    await browser.fastAttaching;
    return result;
  }
  await browser.fastOpen('about:blank');
  await browser.fastAttaching;
  const context = browser.context;
  if (!context) throw new Error('独立浏览器已打开，标签连接尚未就绪，请重试。');
  const domains = new Set((await context.cookies()).filter(c => browser.ownsCookie(c)).map(c => c.domain));
  for (const domain of domains) await context.clearCookies({ domain });
  await restoreAccountStorage(context, parked, browser);
  await browser.save();
  if (browser.saveError) throw new Error('独立账号会话保存失败，请重试。');
  await fs.unlink(file);
  const page = browser.page || context.pages()[0] || await context.newPage();
  browser.page = page;
  const target = pageMatchesSite(page, site) ? page.url() : site.url;
  void page.goto(target, { waitUntil: 'commit', timeout: 20000 }).catch(() => {});
  await showReader(page);
  return { message: `已切换到${site.name}独立标签页。` };
}

async function applySharedResets(store, context) {
  if (!store.pendingSharedResets.length) return;
  const { pages } = getSharedSession();
  for (const { site, accountId, origins } of store.pendingSharedResets) {
    const b = getBrowserInstance(site, accountId);
    const key = accountKey(site, accountId);
    const matches = url => {
      const origin = siteOrigin(url);
      return origin && b.ownsCookie({ domain: new URL(origin).hostname });
    };
    const anchor = context.pages().find(p => !p.isClosed() && p.url() === 'about:blank') || await context.newPage();
    const affected = context.pages().filter(p => !p.isClosed() && (p === pages.get(key) || matches(p.url())));
    const cookies = (await context.cookies()).filter(c => b.ownsCookie(c));
    const allOrigins = new Set([siteOrigin(site.url), ...origins, ...affected.flatMap(p => p.frames().map(f => siteOrigin(f.url())))]);
    for (const page of affected) await page.close();
    for (const domain of new Set(cookies.map(c => c.domain))) {
      if (!domain.startsWith('.')) allOrigins.add(`https://${domain}`);
      await context.clearCookies({ domain });
    }
    const cdp = await context.newCDPSession(anchor);
    try {
      for (const origin of allOrigins) {
        if (matches(origin)) await cdp.send('Storage.clearDataForOrigin', { origin, storageTypes: 'all' });
      }
    } finally {
      await cdp.detach();
    }
    pages.delete(key);
    if (context.pages().length > 1) await anchor.close();
  }
  store.pendingSharedResets = [];
  const session = getSharedSession();
  updateSharedCookieScopes(store, session);
  await session.browser.save();
  await writeStore(store);
}

async function openSiteTab(store, site, accountId) {
  const b = getBrowserInstance(site, accountId);
  if (!canUseSharedBrowser(store, site)) return openIsolatedTab(site, b);

  const session = getSharedSession();
  const { browser, pages } = session;
  if (!browser.context) {
    updateSharedCookieScopes(store, session);
    const opened = await browser.fastOpen('about:blank');
    if (opened === null) await browser.fastOpen('about:blank');
    await browser.fastAttaching;
  }
  const context = browser.context;
  if (!context) throw new Error('共享浏览器已打开，标签连接尚未就绪，请重试。');
  await applySharedResets(store, context);

  const existing = store.sharedBySite[site.id];
  if (existing && existing.accountId !== accountId) {
    if (findSharedTab(site, existing.accountId)) return openIsolatedTab(site, b);
    const previous = getBrowserInstance(site, existing.accountId);
    const file = parkedSessionFile(previous);
    const snapshot = await captureAccountStorage(context, previous, existing.origins);
    await fs.writeFile(`${file}.tmp`, JSON.stringify(snapshot), { mode: 0o600 });
    await fs.rename(`${file}.tmp`, file);
    store.pendingSharedResets.push({ site, ...existing });
    delete store.sharedBySite[site.id];
    await writeStore(store);
    await applySharedResets(store, context);
  }

  let previousPage;
  if (!store.sharedBySite[site.id]) {
    const file = parkedSessionFile(b);
    const parked = await readSession(file);
    previousPage = b.page && !b.page.isClosed() ? b.page : null;
    const snapshot = parked || (previousPage
      ? await captureAccountStorage(previousPage.context(), b, [site.url, ...previousPage.frames().map(frame => frame.url())])
      : await readSession(b.sessionFile));
    if (snapshot) await restoreAccountStorage(context, snapshot, b);
    const origins = new Set([siteOrigin(site.url), ...(snapshot?.origins || []).map(entry => entry.origin)]);
    store.sharedBySite[site.id] = { accountId, origins: [...origins] };
    updateSharedCookieScopes(store, session);
    await browser.save();
    if (browser.saveError) throw new Error('共享账号会话保存失败，请重试。');
    await writeStore(store);
    if (parked) await fs.unlink(file);
  }

  let page = findSharedTab(site, accountId);
  const key = accountKey(site, accountId);
  if (!page || page !== pages.get(key)) {
    const needsNavigation = !page;
    page ||= context.pages().find(p => !p.isClosed() && p.url() === 'about:blank' && ![...pages.values()].includes(p)) || await context.newPage();
    pages.set(key, page);
    page.once('close', () => { if (pages.get(key) === page) pages.delete(key); });
    page.on('framenavigated', frame => {
      const origin = siteOrigin(frame.url());
      if (!origin || !b.ownsCookie({ domain: new URL(origin).hostname })) return;
      void mutate(async () => {
        const latest = await readStore();
        const record = latest.sharedBySite[site.id];
        if (record?.accountId !== accountId || record.origins.includes(origin)) return;
        record.origins.push(origin);
        await writeStore(latest);
      }).catch(() => {});
    });
    if (needsNavigation) {
      const target = previousPage && pageMatchesSite(previousPage, site) ? previousPage.url() : site.url;
      void page.goto(target, { waitUntil: 'commit', timeout: 20000 }).then(async () => {
        if (previousPage && !previousPage.isClosed()) await previousPage.close({ runBeforeUnload: true });
      }).catch(() => {});
    }
  }
  await showReader(page);
  return { message: `已切换到${site.name}标签页。` };
}

async function resetSiteSession(store, site, accountId, remove = false) {
  const record = store.sharedBySite[site.id];
  if (record?.accountId === accountId) {
    store.pendingSharedResets.push({ site, ...record });
    if (remove) delete store.sharedBySite[site.id];
    await writeStore(store);
    const context = getSharedSession().browser.context;
    if (context) await applySharedResets(store, context);
  }
  const browser = getBrowserInstance(site, accountId);
  await fs.unlink(parkedSessionFile(browser)).catch(error => { if (error.code !== 'ENOENT') throw error; });
  await browser.resetSession();
}

async function inspectAccountStatus(store, site, accountId, { deep = false } = {}) {
  const b = getBrowserInstance(site, accountId);
  const isShared = store.sharedBySite[site.id]?.accountId === accountId;
  const pendingReset = store.pendingSharedResets.some(reset => reset.site.id === site.id && reset.accountId === accountId);
  const page = isShared ? (!pendingReset && findSharedTab(site, accountId)) : b.page;
  const browserActive = Boolean(page && !page.isClosed());
  try {
    if (deep && browserActive) {
      const s = await Promise.race([
        isShared ? page.evaluate(inspectAiLogin).then(status => ({ status })) : b.state(),
        new Promise((resolve) => setTimeout(() => resolve({ status: 'unknown', message: '检测超时' }), 1000)),
      ]);
      if (s.status === 'logged-in' || s.status === 'logged-out') {
        return {
          status: s.status,
          message: s.message || '',
          user: s.user || '',
          browserActive: true,
        };
      }
    }
    const sharedContext = isShared && getSharedSession().browser.context;
    if (isShared && !pendingReset && !sharedContext) {
      return { status: 'unknown', message: '打开标签页后可检查已保存的登录态', browserActive };
    }
    const parked = !isShared && !browserActive ? await readSession(parkedSessionFile(b)) : null;
    const cookieSource = sharedContext || (parked ? { cookies: async () => parked.cookies } : undefined);
    const saved = pendingReset ? { hasCookies: false } : await b.hasSavedCookies(cookieSource);
    if (saved.hasCookies) {
      return {
        status: 'logged-in',
        message: '已保存持久化登录会话',
        user: '',
        browserActive,
      };
    }
    return {
      status: browserActive ? 'unknown' : 'logged-out',
      message: browserActive ? '请在打开的浏览器中完成登录' : '未检测到本地登录会话',
      user: '',
      browserActive,
    };
  } catch (err) {
    return {
      status: 'unknown',
      message: err?.message || '状态检测异常',
      user: '',
      browserActive,
    };
  }
}

async function buildSiteState(store, site, { deep = false } = {}) {
  const accounts = store.accountsBySite[site.id] || [];
  const activeAccountId = store.activeAccountBySite[site.id] || accounts[0]?.id || null;
  const enrichedAccounts = await Promise.all(
    accounts.map(async (acc) => {
      const st = await inspectAccountStatus(store, site, acc.id, { deep });
      const group = store.sharedBySite[site.id]?.accountId === acc.id ? 'shared' : accountKey(site, acc.id);
      return {
        ...acc,
        ...st,
        browserGroupId: st.browserActive ? group : null,
      };
    })
  );
  return {
    ...site,
    activeAccountId,
    accounts: enrichedAccounts,
  };
}

async function getState({ deep = false } = {}) {
  const store = await readStore();
  if (Object.keys(store.sharedBySite).length) {
    const session = getSharedSession();
    if (!session.browser.context) {
      updateSharedCookieScopes(store, session);
      await session.browser.fastOpen('about:blank', { connectOnly: true }).catch(() => {});
    }
  }
  const sites = getAllSitesFromStore(store);
  for (const s of sites) ensureSiteAccounts(store, s.id);

  const enrichedSites = await Promise.all(
    sites.map((site) => buildSiteState(store, site, { deep }))
  );

  return { sites: enrichedSites };
}

async function addSite({ name, url, category = 'custom', description = '', bgImage = '', hideAccounts = false }) {
  const trimmedName = String(name || '').trim();
  let trimmedUrl = String(url || '').trim();
  if (!trimmedName) throw new Error('请输入网站名称');
  if (!trimmedUrl) throw new Error('请输入网站地址');
  if (!/^https?:\/\//i.test(trimmedUrl)) trimmedUrl = 'https://' + trimmedUrl;
  new URL(trimmedUrl); // 校验 URL 格式

  const store = await readStore();
  const siteId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const newSite = {
    id: siteId,
    name: trimmedName,
    url: trimmedUrl,
    category: category || 'custom',
    description: String(description || '').trim() || `自定义快捷导航站点：${trimmedName}`,
    bgImage: String(bgImage || '').trim(),
    hideAccounts: Boolean(hideAccounts),
    isPreset: false,
    createdAt: Date.now(),
  };
  store.customSites.push(newSite);
  ensureSiteAccounts(store, siteId);
  await writeStore(store);
  return getState();
}

// 更新站点卡片配置（名称、简介、背景图、是否隐藏账号列表）
async function updateSite({ siteId, name, description, bgImage, hideAccounts }) {
  if (!siteId) throw new Error('未指定要管理的网站');
  const store = await readStore();
  const baseSite = [...PRESET_SITES, ...store.customSites].find((s) => s.id === siteId);
  if (!baseSite) throw new Error('未找到指定网站');

  const currentOverride = store.siteOverrides[siteId] || {};
  const nextOverride = { ...currentOverride };
  if (name !== undefined) {
    const trimmedName = String(name).trim();
    if (!trimmedName) throw new Error('请输入网站名称');
    nextOverride.name = trimmedName;
  }
  if (description !== undefined) {
    nextOverride.description = String(description).trim();
  }
  if (bgImage !== undefined) {
    nextOverride.bgImage = String(bgImage).trim();
  }
  if (hideAccounts !== undefined) {
    nextOverride.hideAccounts = Boolean(hideAccounts);
  }

  store.siteOverrides[siteId] = nextOverride;
  if (!baseSite.isPreset) {
    store.customSites = store.customSites.map((s) =>
      s.id === siteId ? { ...s, ...nextOverride } : s
    );
  }
  await writeStore(store);
  const updatedSite = { ...baseSite, ...nextOverride };
  return { site: await buildSiteState(store, updatedSite), ...(await getState()) };
}

async function deleteSite(siteId) {
  const store = await readStore();
  const target = store.customSites.find((s) => s.id === siteId);
  if (!target) throw new Error('仅支持删除自定义添加的网站');
  const accounts = store.accountsBySite[siteId] || [];
  for (const acc of accounts) {
    await resetSiteSession(store, target, acc.id, true);
    browsersPool.delete(`${getRootDir()}::${accountKey(target, acc.id)}`);
  }
  store.customSites = store.customSites.filter((s) => s.id !== siteId);
  delete store.siteOverrides[siteId];
  delete store.accountsBySite[siteId];
  delete store.activeAccountBySite[siteId];
  await writeStore(store);
  return getState();
}

async function createAccount(siteId, label) {
  const store = await readStore();
  const site = getAllSitesFromStore(store).find((s) => s.id === siteId);
  if (!site) throw new Error('未找到指定网站');
  ensureSiteAccounts(store, siteId);
  const idx = store.accountsBySite[siteId].length + 1;
  const accountId = `acc-${Date.now().toString(36)}`;
  const newAcc = {
    id: accountId,
    label: String(label || '').trim() || `账号 ${idx}`,
    createdAt: Date.now(),
  };
  store.accountsBySite[siteId].push(newAcc);
  store.activeAccountBySite[siteId] = accountId;
  await writeStore(store);
  return { account: newAcc, site: await buildSiteState(store, site) };
}

async function switchAccount(siteId, accountId, { openBrowser = false } = {}) {
  const store = await readStore();
  const site = getAllSitesFromStore(store).find((s) => s.id === siteId);
  if (!site) throw new Error('未找到指定网站');
  ensureSiteAccounts(store, siteId);
  const exists = store.accountsBySite[siteId].some((a) => a.id === accountId);
  if (!exists) throw new Error('未找到目标账号');

  store.activeAccountBySite[siteId] = accountId;
  await writeStore(store);

  if (openBrowser) {
    await openSiteTab(store, site, accountId);
  }
  return { success: true, siteId, activeAccountId: accountId, site: await buildSiteState(store, site) };
}

async function openAccount(siteId, accountId) {
  const store = await readStore();
  const site = getAllSitesFromStore(store).find((s) => s.id === siteId);
  if (!site) throw new Error('未找到指定网站');
  ensureSiteAccounts(store, siteId);
  let targetAccId = accountId || store.activeAccountBySite[siteId];
  if (targetAccId && !store.accountsBySite[siteId].some(acc => acc.id === targetAccId)) throw new Error('未找到目标账号');
  if (!targetAccId) {
    const newAccId = `acc-${Date.now().toString(36)}`;
    store.accountsBySite[siteId].push({
      id: newAccId,
      label: '账号 1',
      createdAt: Date.now(),
    });
    targetAccId = newAccId;
  }
  store.activeAccountBySite[siteId] = targetAccId;
  await writeStore(store);

  const res = await openSiteTab(store, site, targetAccId);
  return { success: true, siteId, accountId: targetAccId, ...res, site: await buildSiteState(store, site) };
}

async function closeTab(siteId, accountId) {
  const store = await readStore();
  const site = getAllSitesFromStore(store).find(s => s.id === siteId);
  if (!site || !store.accountsBySite[siteId]?.some(acc => acc.id === accountId)) throw new Error('未找到目标账号');
  const b = getBrowserInstance(site, accountId);
  const shared = store.sharedBySite[siteId]?.accountId === accountId;
  const page = shared ? findSharedTab(site, accountId) : b.page;
  if (page && !page.isClosed()) {
    await (shared ? getSharedSession().browser : b).save();
    await page.close();
  }
  return { success: true, site: await buildSiteState(store, site) };
}

async function renameAccount(siteId, accountId, label) {
  const trimmed = String(label || '').trim();
  if (!trimmed) throw new Error('账号名称不能为空');
  const store = await readStore();
  const site = getAllSitesFromStore(store).find((s) => s.id === siteId);
  if (!site) throw new Error('未找到指定网站');
  ensureSiteAccounts(store, siteId);
  const target = store.accountsBySite[siteId].find((a) => a.id === accountId);
  if (!target) throw new Error('未找到目标账号');
  target.label = trimmed;
  await writeStore(store);
  return { success: true, site: await buildSiteState(store, site) };
}

async function resetAccount(siteId, accountId) {
  const store = await readStore();
  const site = getAllSitesFromStore(store).find((s) => s.id === siteId);
  if (!site) throw new Error('未找到指定网站');
  const targetAccId = accountId || store.activeAccountBySite[siteId];
  if (!store.accountsBySite[siteId]?.some(acc => acc.id === targetAccId)) throw new Error('暂无可重置的账号');
  await resetSiteSession(store, site, targetAccId);
  return { success: true, site: await buildSiteState(store, site) };
}

async function deleteAccount(siteId, accountId) {
  if (!accountId) throw new Error('未指定要删除的账号');
  const store = await readStore();
  const site = getAllSitesFromStore(store).find((s) => s.id === siteId);
  if (!site) throw new Error('未找到指定网站');
  ensureSiteAccounts(store, siteId);
  if (!store.accountsBySite[siteId].some(acc => acc.id === accountId)) throw new Error('未找到目标账号');

  await resetSiteSession(store, site, accountId, true);
  browsersPool.delete(`${getRootDir()}::${accountKey(site, accountId)}`);

  store.accountsBySite[siteId] = store.accountsBySite[siteId].filter((a) => a.id !== accountId);
  if (store.activeAccountBySite[siteId] === accountId) {
    store.activeAccountBySite[siteId] = store.accountsBySite[siteId][0]?.id || null;
  }
  await writeStore(store);
  return { success: true, site: await buildSiteState(store, site) };
}

const serialize = operation => (...args) => mutate(() => operation(...args));

module.exports = {
  getState,
  addSite: serialize(addSite),
  updateSite: serialize(updateSite),
  deleteSite: serialize(deleteSite),
  createAccount: serialize(createAccount),
  renameAccount: serialize(renameAccount),
  switchAccount: serialize(switchAccount),
  openAccount: serialize(openAccount),
  closeTab: serialize(closeTab),
  resetAccount: serialize(resetAccount),
  deleteAccount: serialize(deleteAccount),
};
