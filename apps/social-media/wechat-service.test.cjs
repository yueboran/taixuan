'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { WechatService, parseWechatHtml, renderWechatArticleHtml } = require('./wechat-service.cjs');

test('parseWechatHtml extracts title, account, digest and contentText', () => {
  const html = `
    <html>
      <head>
        <meta property="og:title" content="测试公众号文章" />
        <meta name="description" content="这是摘要描述" />
      </head>
      <body>
        <h1 id="activity-name">六色极简设计系统实战</h1>
        <a id="js_name">星图设计研究院</a>
        <div id="js_content"><p>第一段正文内容。</p><p>第二段重点拆解。</p></div>
        <script>var ct = "1734400000";</script>
      </body>
    </html>
  `;
  const parsed = parseWechatHtml(html, 'https://mp.weixin.qq.com/s/test123');
  assert.equal(parsed.title, '六色极简设计系统实战');
  assert.equal(parsed.accountName, '星图设计研究院');
  assert.equal(parsed.digest, '这是摘要描述');
  assert.match(parsed.contentText, /第一段正文内容/);
  assert.match(parsed.contentText, /第二段重点拆解/);
});

test('renderWechatArticleHtml renders headings and blockquotes with six-color palette', () => {
  const html = renderWechatArticleHtml('## 标题\n> 引用内容\n普通段落', 'minimal-blue');
  assert.match(html, /#0131CD/);
  assert.match(html, /#E8EFFF/);
  assert.match(html, /#080F35/);
});

test('WechatService collects articles, saves drafts and schedules proxy publishing', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'wechat-svc-'));
  let publishCalls = 0;
  const mockBrowser = {
    state: async () => ({ status: 'logged-in', user: '测试公众号' }),
    ready: async () => {},
    showWindow: async () => {},
    save: async () => {},
    context: {
      pages: () => [],
      newPage: async () => ({
        url: () => 'https://mp.weixin.qq.com/cgi-bin/home?t=home/index&token=123456',
        goto: async () => {},
        close: async () => {},
        evaluate: async () => null,
        waitForSelector: async () => {},
      }),
    },
  };

  const mockFetch = async () =>
    new Response(
      `<h1 id="activity-name">采集样本文章</h1><a id="js_name">前沿观察</a><div id="js_content"><p>详细正文内容</p></div>`,
      { status: 200 }
    );

  const svc = new WechatService(dir, mockBrowser, { fetcher: mockFetch });
  svc.publishDraftViaProxy = async (draft, mode) => {
    publishCalls += 1;
    assert.equal(draft.title, '我的新文章');
    assert.equal(mode, 'draft_box');
    return { remoteUrl: 'https://mp.weixin.qq.com/cgi-bin/appmsg', message: '已存草稿箱' };
  };

  await svc.init();
  svc.stopScheduler();

  const collected = await svc.collectArticles({ urls: ['https://mp.weixin.qq.com/s/sample1'] });
  assert.equal(collected.added, 1);
  assert.equal(collected.articles[0].title, '采集样本文章');

  const saved = await svc.saveDraft({ title: '我的新文章', author: '星图', content: '## 小节\n正文内容' });
  assert.equal(saved.drafts.length, 1);

  const immediateRes = await svc.createSchedule({ draftId: saved.draft.id, mode: 'draft_box', immediate: true });
  assert.equal(publishCalls, 1);
  assert.equal(immediateRes.schedule.status, 'published');

  const futureTime = new Date(Date.now() + 60000).toISOString();
  const scheduledRes = await svc.createSchedule({ draftId: saved.draft.id, mode: 'draft_box', scheduledAt: futureTime });
  assert.equal(scheduledRes.schedule.status, 'pending');

  const cancelled = await svc.cancelSchedule(scheduledRes.schedule.id);
  assert.equal(cancelled.schedule.status, 'cancelled');

  await fs.rm(dir, { recursive: true, force: true });
});
