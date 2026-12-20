'use strict';

const fs = require('fs');
const path = require('path');

// 正在执行中的任务映射，防止同一仓库并发重复抓取
const jobs = new WeakMap();

// 本地内存缓存与持久化配置
const {manager}=require('./cache-store.cjs');
const memoryCache = manager.projectStore('content','readme');
const README_POLICY = 'zh-filename-v2';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 缓存有效期大幅提升至 7 天，避免重新打开项目时重复抓取
const CACHE_FILE_PATH = path.join(process.env.SOCIAL_DATA_DIR||path.join(__dirname,'数据'), 'github-readme-cache.json');

/**
 * 校验 GitHub 仓库名称格式是否为 owner/repo
 * @param {string} repo 仓库名称
 * @returns {string} 校验通过的仓库名称
 */
function validateRepo(repo) {
  if (typeof repo !== 'string' || !/^[-a-zA-Z0-9]+\/[a-zA-Z0-9_.-]+$/.test(repo) || repo.split('/').some(p => p === '.' || p === '..')) {
    throw Error('仓库名称必须为 owner/repository');
  }
  return repo;
}

/**
 * 校验并构造合法的 GitHub 子链接
 * @param {string} value 相对或绝对链接
 * @param {string} repo 仓库名称
 * @param {string} kind 资源类型 (blob, raw 等)
 * @returns {string} 格式化后的完整链接
 */
function githubUrl(value, repo, kind) {
  const url = new URL(value, 'https://github.com');
  const prefix = '/' + repo.toLowerCase() + '/';
  if (url.origin !== 'https://github.com' || !url.pathname.toLowerCase().startsWith(prefix) || !url.pathname.slice(prefix.length).startsWith(kind + '/')) {
    throw Error('仓库文档链接不属于当前 GitHub 仓库');
  }
  return url.href;
}

/**
 * 从本地磁盘文件载入持久化缓存
 */
function loadDiskCache(){
 try{
  if(!fs.existsSync(CACHE_FILE_PATH))return;
  const data=JSON.parse(fs.readFileSync(CACHE_FILE_PATH,'utf8'));
  for(const [key,value] of Object.entries(data).sort((a,b)=>(a[1]?.timestamp||0)-(b[1]?.timestamp||0))){
   if(value?.policy===README_POLICY&&Date.now()-value.timestamp<CACHE_TTL_MS&&!memoryCache.has(key.toLowerCase()))memoryCache.set(key.toLowerCase(),value);
  }
  if(manager.content.flush())fs.unlinkSync(CACHE_FILE_PATH);
 }catch(error){console.warn('[GitHub cache migration]',error.code||error.message);}
}

// 初始化时载入一次磁盘缓存
loadDiskCache();

/**
 * 获取本地缓存（内存优先，次查磁盘）
 * @param {string} repo 仓库名
 * @returns {object|null}
 */
function getCachedDetail(repo) {
  const key = repo.toLowerCase();
  const entry = memoryCache.get(key);
  if (!entry || entry.policy !== README_POLICY) return null;
  const now = Date.now();
  if (!manager.isFavorite(repo) && now - entry.timestamp > CACHE_TTL_MS) {
    memoryCache.delete(key);
    return null;
  }
  return {
    ...entry.data,
    cached: true
  };
}

/**
 * 写入本地缓存（更新内存并异步存入磁盘）
 * @param {string} repo 仓库名
 * @param {object} data 抓取结果
 */
function setCachedDetail(repo, data) {
  const key = repo.toLowerCase();
  memoryCache.set(key, {
    timestamp: Date.now(),
    policy: README_POLICY,
    data
  });

}

/**
 * 清除指定仓库的本地缓存
 * @param {string} repo 仓库名
 */
function clearCachedDetail(repo) {
  if(manager.isFavorite(repo))return;
  const key = repo.toLowerCase();
  memoryCache.delete(key);

}

/**
 * 第一梯队：极速静默通道 (Fast Silent Channel)
 * 通过轻量级 HTTP GET 直接请求 GitHub Raw 或加速源获取 README
 * 支持中文版 (README.zh-CN.md) 优先与毫秒级快速响应
 * @param {string} repo 仓库名称 owner/repo
 * @param {number} timeoutMs 单个请求超时时间（默认 4000ms）
 * @returns {Promise<object|null>}
 */
async function fetchFastSilentReadme(repo, timeoutMs = 4000) {
  // 核心中文文档候选（精简至高频与单测必需，避免盲试十几个不存在的文件导致数十秒空耗）
  const chineseFiles = ['README_ZH-CN.md', 'README.zh-CN.md', 'README_CN.md', 'README_zh.md'];
  // 标准英文/默认文档候选：将最通用的 README.md 置于首位，实现秒级命中
  const englishFiles = ['README.md', 'README.en.md', 'README.markdown'];

  // 候选分支：主分支与指向默认分支的 HEAD
  const candidateBranches = ['main', 'master', 'HEAD'];

  // 候选加速源模板
  const sourceTemplates = [
    // 官方 Raw 地址
    (branch, file) => ({
      url: `https://raw.githubusercontent.com/${repo}/${branch}/${file}`,
      fileUrl: `https://github.com/${repo}/blob/${branch}/${file}`
    }),
    // CDN 备用加速源（国内直连防断）
    (branch, file) => ({
      url: `https://fastly.jsdelivr.net/gh/${repo}@${branch}/${file}`,
      fileUrl: `https://github.com/${repo}/blob/${branch}/${file}`
    })
  ];

  async function probe(file, signal) {
    if (signal.aborted) return null;
    const candidates = [];
    for (const branch of candidateBranches) {
      for (const tmpl of sourceTemplates) {
        candidates.push(tmpl(branch, file));
      }
    }
    // 并发竞速同一候选文件的多个分支与加速源，杜绝串行等待
    const fetchPromises = candidates.map(async ({ url, fileUrl }) => {
      try {
        const res = await fetch(url, {
          method: 'GET',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/plain, text/markdown, text/*;q=0.9, */*;q=0.8'
          },
          signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
        });

        if (res.ok) {
          const text = await res.text();
          // 确保获得非空正文且不是 HTML 错误页面
          if (text && text.trim() && !text.trim().startsWith('<!DOCTYPE') && !text.trim().startsWith('<html')) {
            if (text.length <= 2 * 1024 * 1024) {
              return {
                readme: text,
                source: url,
                fileUrl,
                format: 'markdown',
                status: 'available'
              };
            }
          }
        }
      } catch {
        // 超时或失败由 Promise.any 自动切换其他候选
      }
      throw new Error('candidate failed');
    });

    try {
      return await Promise.any(fetchPromises);
    } catch {
      return null;
    }
  }

  const requestController = new AbortController();
  async function find(files) {
    const controller = new AbortController();
    const signal = AbortSignal.any([requestController.signal, controller.signal]);
    let next = 0, found = null;
    await Promise.all(Array.from({ length: Math.min(4, files.length) }, async () => {
      while (!found && next < files.length) {
        const file = files[next++];
        const result = await probe(file, signal);
        if (result && !found) {
          found = result;
          controller.abort();
        }
      }
    }));
    return found;
  }

  // 同时预取默认文档，避免两组网络超时串行累加；仍等待中文探测，保持中文优先。
  const chineseTask = find(chineseFiles);
  const englishTask = find(englishFiles);
  try {
    const chineseResult = await chineseTask;
    return chineseResult || await englishTask;
  } finally {
    // 中文命中后取消默认文档的剩余请求，避免切换仓库后后台继续占用连接。
    requestController.abort();
  }
}

/**
 * 统一双轨仓库详情获取入口 (Hybrid Channel)
 * 1. 优先查阅 7 天本地缓存（收藏内容长期保留）；
 * 2. 第一梯队：极速静默通道（纯 HTTP 直连，毫秒级响应，不启动任何浏览器标签页）；
 * 3. 第二梯队：若静默通道遇阻/404/403，无缝降级至 Playwright 独立浏览器代理兜底；
 * 4. 结果回填缓存并返回。
 * @param {object} browser 浏览器实例对象 (含 context、ready 等)
 * @param {string} repo 仓库名称
 * @param {object} options 配置选项 { forceRefresh, browserOnly, timeoutMs }
 * @returns {Promise<object>}
 */
async function getBrowserRepoDetail(browser, repo, { forceRefresh = false, browserOnly = false, timeoutMs = 4000 } = {}) {
  validateRepo(repo);

  // 测试用例专用的 test/* 假仓库，保持原有纯浏览器行为测试与隔离
  const isMockRepo = repo.toLowerCase().startsWith('test/');

  // 1. 检查本地持久化与内存缓存（非强制刷新且非单测 mock 仓库时生效）
  if (!forceRefresh && !isMockRepo) {
    const cached = getCachedDetail(repo);
    if (cached) {
      return cached;
    }
  } else {
    clearCachedDetail(repo);
  }

  // 并发请求防重合并
  let state = jobs.get(browser);
  if (!state) {
    state = new Map();
    jobs.set(browser, state);
  }
  if (state.has(repo)) {
    return state.get(repo);
  }

  const job = (async () => {
    // 2. 第一梯队：极速静默通道（如果不强制仅使用浏览器且非 mock 仓库）
    if (!browserOnly && !isMockRepo) {
      try {
        const silentResult = await fetchFastSilentReadme(repo, timeoutMs);
        if (silentResult && silentResult.readme) {
          const detailData = {
            name: repo,
            full_name: repo,
            url: 'https://github.com/' + repo,
            clone_url: 'https://github.com/' + repo + '.git',
            description: '',
            stars: null,
            license: '',
            readme: silentResult.readme,
            readme_format: silentResult.format,
            readme_status: silentResult.status,
            readme_source: silentResult.source,
            readme_file_url: silentResult.fileUrl,
            warning: '',
            fetched_via: 'fast-silent',
            fetched_at: new Date().toISOString(),
            cached: false
          };
          return detailData;
        }
      } catch (err) {
        console.warn(`[GitHub Detail] 极速静默通道异常 (${repo})，将无缝降级到浏览器通道:`, err.message);
      }
    }

    // 3. 第二梯队：独立浏览器兜底通道 (Playwright Chromium)
    return await read(browser, repo);
  })()
    .then(result => {
      if(result)result={...result,readme_policy:README_POLICY};
      // 成功获得结果后写入缓存
      if (result && result.readme_status !== 'failed' && !isMockRepo) {
        setCachedDetail(repo, result);
      }
      return result;
    })
    .catch(error => {
      if (error.name === 'TimeoutError') {
        throw Error('GitHub 页面加载超时，请检查独立浏览器的网络、登录或验证提示后重试');
      }
      throw error;
    })
    .finally(() => {
      state.delete(repo);
    });

  state.set(repo, job);
  return job;
}

/**
 * 第二梯队：通过 Playwright 独立浏览器标签页读取 GitHub 页面
 * 包含 Cookie 传递、DOM 选择、多语言匹配与 Raw 回读
 * @param {object} browser
 * @param {string} repo
 * @returns {Promise<object>}
 */
async function read(browser, repo) {
  await browser.ready();
  if (!browser.context) throw Error('GitHub 浏览器未连接，请重新授权登录');
  const page = await browser.context.newPage();
  try {
    await browser.cleanupStartupBlanks?.(page, { temporary: true });
    const response = await page.goto('https://github.com/' + repo, { waitUntil: 'domcontentloaded', timeout: 45000 });
    const actual = new URL(page.url());
    if (actual.origin !== 'https://github.com' || actual.pathname.toLowerCase().replace(/\/$/, '') !== ('/' + repo).toLowerCase()) {
      throw Error('仓库页面发生跳转，请核对仓库地址或登录状态');
    }
    if (response && response.status() >= 400) {
      throw Error(response.status() === 404 ? '仓库不存在或当前登录账号无访问权限' : `GitHub 页面返回 ${response.status()}`);
    }
    await page.locator('meta[name="octolytics-dimension-repository_nwo"]').waitFor({ state: 'attached', timeout: 15000 });
    await page.waitForFunction(() => document.querySelector('article.markdown-body,a[href*="/blob/"]') || /Quick setup|This repository is empty/.test(document.body.innerText), null, { timeout: 10000 });
    const info = await page.evaluate(() => {
      const meta = name => document.querySelector(`meta[name="${name}"],meta[property="${name}"]`)?.content || '';
      const repo = meta('octolytics-dimension-repository_nwo');
      const articles = [...document.querySelectorAll('article.markdown-body')];
      const anchors = [...document.querySelectorAll('a[href]')];
      const links = anchors.filter(a => a.pathname.toLowerCase().startsWith('/' + repo.toLowerCase() + '/blob/'));
      const filename = a => {
        try {
          return decodeURIComponent(a.pathname.split('/').at(-1) || '');
        } catch {
          return '';
        }
      };
      const files = links.filter(a => /^readme(?:[._-][a-z0-9_-]+)*$/i.test(filename(a)));
      const defaultFile = files.find(a => /^readme\.(md|markdown|rst|txt)$/i.test(filename(a))) || files.find(a => /^readme$/i.test(filename(a)));
      const exact = files.find(a => /^readme[._-](?:zh(?:[-_]cn)?|cn)\.(?:md|markdown|rst|txt)$/i.test(filename(a))) || files.find(a => /^readme\.en\.md$/i.test(filename(a))) || defaultFile || files[0];
      const licenses = [...new Set(links.filter(a => /\/licen[sc]e(?:\.|$)/i.test(a.pathname) && /^(MIT|Apache[- ]2\.0|BSD[^\n]*|GPL[^\n]*|AGPL[^\n]*|MPL[^\n]*|Unlicense|CC[- ]BY[^\n]*)$/i.test(a.textContent.trim())).map(a => a.textContent.trim()))];
      const stars = anchors.find(a => a.pathname.toLowerCase() === '/' + repo.toLowerCase() + '/stargazers');
      const starText = stars?.getAttribute('title') || stars?.textContent.trim() || '';
      const starNumber = /^[\d,]+$/.test(starText) ? Number(starText.replaceAll(',', '')) : null;
      return { repo, description: meta('og:description'), readmeUrl: exact?.href || '', defaultReadmeUrl: defaultFile?.href || '', rendered: articles[0]?.innerText || '', licenses, stars: starNumber };
    });
    if (info.repo.toLowerCase() !== repo.toLowerCase()) throw Error('页面仓库身份校验失败');
    let readme = '', readmeFormat = 'markdown', readmeStatus = 'missing', warning = '';
    let source = '';
    if (info.readmeUrl) {
      source = githubUrl(info.readmeUrl, repo, 'blob');
      await page.goto(source, { waitUntil: 'domcontentloaded', timeout: 30000 });
      const raw = page.getByTestId('raw-button');
      try {
        await raw.waitFor({ state: 'attached', timeout: 10000 });
        const url = githubUrl(await raw.getAttribute('href'), repo, 'raw');
        const result = await page.evaluate(async url => {
          const response = await fetch(url, { credentials: 'same-origin', signal: AbortSignal.timeout(15000) });
          const end = new URL(response.url);
          if (!['https://github.com', 'https://raw.githubusercontent.com'].includes(end.origin)) throw Error('README 返回了非 GitHub 地址');
          const type = response.headers.get('content-type') || '';
          if (!response.ok || /text\/html/i.test(type)) throw Error('README 原文未返回文本内容');
          const reader = response.body.getReader(), chunks = []; let size = 0;
          try {
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              size += value.length;
              if (size > 2 * 1024 * 1024) throw Error('README 超过 2 MB，请在仓库查看');
              chunks.push(value);
            }
          } finally {
            await reader.cancel().catch(() => {});
          }
          const bytes = new Uint8Array(size); let offset = 0;
          for (const chunk of chunks) {
            bytes.set(chunk, offset);
            offset += chunk.length;
          }
          return { text: new TextDecoder().decode(bytes), url: response.url };
        }, url);
        const end = new URL(result.url);
        if (!end.pathname.toLowerCase().startsWith('/' + repo.toLowerCase() + '/')) throw Error('README 原文不属于当前仓库');
        readme = result.text;
        source = result.url;
        readmeStatus = readme.trim() ? 'available' : 'empty';
      } catch (error) {
        // 只有原文失败才读取渲染兜底；中文文件页可能没有 article，成功路径无需空等 2 秒。
        if (info.readmeUrl !== info.defaultReadmeUrl) {
          info.rendered = await page.locator('article.markdown-body').first().innerText({ timeout: 2000 }).catch(() => '');
        }
        if (info.rendered) {
          readme = info.rendered;
          readmeFormat = 'text';
          readmeStatus = 'rendered';
          warning = 'README 原文读取失败，已保留仓库页面可见正文：' + error.message;
        } else {
          readmeStatus = 'failed';
          warning = 'README 读取失败：' + error.message;
        }
      }
    } else if (info.rendered) {
      readme = info.rendered;
      readmeFormat = 'text';
      readmeStatus = 'rendered';
    }
    return {
      name: info.repo,
      full_name: info.repo,
      url: 'https://github.com/' + info.repo,
      clone_url: 'https://github.com/' + info.repo + '.git',
      description: info.description,
      stars: info.stars,
      license: info.licenses.join(' / '),
      readme,
      readme_format: readmeFormat,
      readme_status: readmeStatus,
      readme_source: source,
      readme_file_url: info.readmeUrl,
      warning,
      fetched_via: 'browser-session',
      fetched_at: new Date().toISOString(),
      cached: false
    };
  } finally {
    await page.close().catch(() => {});
  }
}

module.exports = {
  getBrowserRepoDetail,
  fetchFastSilentReadme,
  getCachedDetail,
  setCachedDetail,
  clearCachedDetail,
  validateRepo,
  githubUrl,
  CACHE_TTL_MS
};
