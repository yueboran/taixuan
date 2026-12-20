'use strict';

const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const http = require('http');

const {
  getBrowserRepoDetail,
  fetchFastSilentReadme,
  getCachedDetail,
  setCachedDetail,
  clearCachedDetail,
  CACHE_TTL_MS
} = require('./github-browser-detail.cjs');

test('缓存管理器：内存缓存与过期机制正常', () => {
  const repo = 'custom/cache-test-repo';
  clearCachedDetail(repo);

  assert.equal(getCachedDetail(repo), null);

  const mockData = {
    name: repo,
    readme: '# 缓存测试正文',
    readme_status: 'available'
  };

  setCachedDetail(repo, mockData);

  const cached = getCachedDetail(repo);
  assert.ok(cached);
  assert.equal(cached.name, repo);
  assert.equal(cached.readme, '# 缓存测试正文');
  assert.equal(cached.cached, true);

  clearCachedDetail(repo);
  assert.equal(getCachedDetail(repo), null);
});

test('双轨抓取：第一梯队极速静默通道成功时，不调用浏览器 context', async () => {
  const repo = 'octocat/Hello-World';
  clearCachedDetail(repo);

  // 构造一个会抛出错误的模拟浏览器，证明如果极速静默成功，绝不触碰浏览器任何接口
  let browserTouched = false;
  const dummyBrowser = {
    ready: async () => {
      browserTouched = true;
      throw new Error('不应该触碰浏览器！');
    },
    context: null
  };

  // 通过 globalThis.fetch 的 mock 验证极速静默通道
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    if (url.includes('octocat/Hello-World') && url.includes('README.md')) {
      return {
        ok: true,
        text: async () => '# Hello World\n\nThis is a silent fast test.'
      };
    }
    return { ok: false, status: 404 };
  };

  try {
    const res = await getBrowserRepoDetail(dummyBrowser, repo, { forceRefresh: true });
    assert.equal(browserTouched, false, '极速静默成功时坚决不唤醒或触碰浏览器');
    assert.equal(res.fetched_via, 'fast-silent');
    assert.equal(res.readme_status, 'available');
    assert.equal(res.readme, '# Hello World\n\nThis is a silent fast test.');
    assert.equal(res.cached, false);

    // 第二次调用应直接从缓存读取，连 fetch 都不发
    let fetchCalledAgain = false;
    globalThis.fetch = async () => {
      fetchCalledAgain = true;
      throw new Error('缓存命中时不应再发 fetch 请求');
    };

    const resCached = await getBrowserRepoDetail(dummyBrowser, repo);
    assert.equal(fetchCalledAgain, false, '命中 20 分钟缓存时不重复发网络请求');
    assert.equal(resCached.cached, true);
    assert.equal(resCached.readme, '# Hello World\n\nThis is a silent fast test.');
  } finally {
    globalThis.fetch = originalFetch;
    clearCachedDetail(repo);
  }
});

test('浏览器中文原文成功时不等待渲染正文，失败时只使用中文兜底', async () => {
  const repo = 'test/chinese-performance';
  let renderedReads = 0, failRaw = false;
  const page = {
    goto: async () => ({ status: () => 200 }),
    url: () => `https://github.com/${repo}`,
    locator: () => ({
      waitFor: async () => {},
      first: () => ({ innerText: async () => { renderedReads++; return '中文渲染兜底'; } })
    }),
    waitForFunction: async () => {},
    evaluate: async (_fn, url) => {
      if (url) {
        if (failRaw) throw Error('原文请求失败');
        return { text: '# 中文原文', url };
      }
      return { repo, readmeUrl: `https://github.com/${repo}/blob/main/README.zh-CN.md`,
        defaultReadmeUrl: `https://github.com/${repo}/blob/main/README.md`, rendered: 'English', licenses: [] };
    },
    getByTestId: () => ({ waitFor: async () => {}, getAttribute: async () => `https://github.com/${repo}/raw/main/README.zh-CN.md` }),
    close: async () => {}
  };
  const browser = { ready: async () => {}, context: { newPage: async () => page } };
  const success = await getBrowserRepoDetail(browser, repo, { browserOnly: true });
  assert.equal(success.readme, '# 中文原文');
  assert.equal(renderedReads, 0);
  failRaw = true;
  const fallback = await getBrowserRepoDetail(browser, repo, { browserOnly: true });
  assert.equal(fallback.readme, '中文渲染兜底');
  assert.equal(fallback.readme_status, 'rendered');
  assert.equal(renderedReads, 1);
});

test('双轨抓取：极速静默通道失败时，无缝平滑降级至第二梯队独立浏览器兜底', async () => {
  const repo = 'fallback/demo-repo';
  clearCachedDetail(repo);

  let browserPageOpened = false;
  const mockBrowser = {
    ready: async () => {},
    context: {
      newPage: async () => {
        browserPageOpened = true;
        return {
          goto: async () => ({ status: () => 200 }),
          url: () => 'https://github.com/' + repo,
          locator: () => ({
            waitFor: async () => {},
            first: () => ({ innerText: async () => '' })
          }),
          waitForFunction: async () => {},
          evaluate: async fn => {
            return {
              repo,
              description: '兜底简介',
              readmeUrl: `https://github.com/${repo}/blob/main/README.md`,
              defaultReadmeUrl: `https://github.com/${repo}/blob/main/README.md`,
              rendered: '正文',
              licenses: ['Apache-2.0'],
              stars: 128
            };
          },
          getByTestId: () => ({
            waitFor: async () => {},
            getAttribute: async () => `https://github.com/${repo}/raw/refs/heads/main/README.md`
          }),
          close: async () => {}
        };
      }
    }
  };

  // 模拟所有极速静默通道请求均 404
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 404 });

  try {
    const res = await getBrowserRepoDetail(mockBrowser, repo, { forceRefresh: true });
    assert.equal(browserPageOpened, true, '极速静默失败后应平滑降级至独立浏览器标签页');
    assert.equal(res.fetched_via, 'browser-session');
    assert.equal(res.description, '兜底简介');
    assert.equal(res.license, 'Apache-2.0');
    assert.equal(res.stars, 128);
  } finally {
    globalThis.fetch = originalFetch;
    clearCachedDetail(repo);
  }
});
