'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { browserPath } = require('../lib/capture.cjs');
const { WriterStore } = require('./writer-store.cjs');

test('WriterStore 支持作品与章节的新建、编辑、排序与删除', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-writer-store-'));
  const store = new WriterStore(root);

  const created = await store.createBook({ title: '太玄剑道' });
  assert.equal(created.book.title, '太玄剑道');
  assert.equal(created.book.chapters.length, 1);
  assert.equal(created.book.chapters[0].number, 1);

  const ch2 = await store.createChapter(created.book.id, { title: '第二章 初入山门', content: '风起云涌。' });
  assert.equal(ch2.book.chapters.length, 2);
  assert.equal(ch2.chapter.number, 2);
  assert.equal(ch2.chapter.wordCount, 5);

  const updated = await store.updateChapter(created.book.id, created.book.chapters[0].id, {
    title: '第一章 少年出山',
    content: '天地玄黄，宇宙洪荒。',
  });
  assert.equal(updated.chapter.title, '第一章 少年出山');
  assert.equal(updated.chapter.wordCount, 10);
  assert.equal(updated.summary.totalWords, 15);

  const reordered = await store.reorderChapter(created.book.id, ch2.chapter.id, 'up');
  assert.equal(reordered.book.chapters[0].id, ch2.chapter.id);
  assert.equal(reordered.book.chapters[0].number, 1);
  assert.equal(reordered.book.chapters[1].number, 2);

  const deletedCh = await store.deleteChapter(created.book.id, ch2.chapter.id);
  assert.equal(deletedCh.book.chapters.length, 1);
  assert.equal(deletedCh.book.chapters[0].number, 1);

  const list = await store.listBooks();
  assert.equal(list.length, 1);

  await store.deleteBook(created.book.id);
  const afterDelete = await store.listBooks();
  assert.equal(afterDelete.length, 0);
});

test('写作 Tab 支持新建作品、按章节新建写作、自动保存与章节管理', { timeout: 35000 }, async () => {
  process.env.BOOK_DATA_DIR = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-writer-ui-'));
  const host = require('./host.cjs');
  let browser;
  try {
    await host.start(0);
    browser = await chromium.launch({ executablePath: await browserPath(), headless: true });
    const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto(`http://127.0.0.1:${host.server.address().port}/studio-app/`);
    const writerTab = page.getByRole('tab', { name: '写作', exact: true });
    await writerTab.click();
    assert.equal(await writerTab.getAttribute('aria-selected'), 'true');

    // 1. 新建第一部作品
    await page.locator('#ps-writer-empty-create').click();
    await page.locator('#ps-writer-modal-input').fill('星图奇缘');
    await page.locator('#ps-writer-modal-confirm').click();

    await page.locator('#ps-writer-surface').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#ps-writer-chapter-title').inputValue(), '第 1 章');

    // 2. 编辑第一章标题与正文并保存
    await page.locator('#ps-writer-chapter-title').fill('第一章 启程');
    await page.locator('#ps-writer-textarea').fill('夜色深沉，星图初现。');
    await page.locator('#ps-writer-save-now').click();
    await page.waitForFunction(() => document.querySelector('#ps-writer-save-badge')?.textContent === '已保存');

    // 3. 新建第二章
    await page.locator('#ps-writer-new-chapter').click();
    await page.locator('#ps-writer-modal-input').fill('第二章 遇见');
    await page.locator('#ps-writer-modal-confirm').click();
    await page.locator('#ps-writer-textarea').fill('他在星河尽头停下脚步。');
    await page.locator('#ps-writer-save-now').click();
    await page.waitForFunction(() => document.querySelector('#ps-writer-chapter-total')?.textContent === '2 章');

    // 4. 刷新页面后验证持久化恢复
    await page.reload();
    assert.equal(await writerTab.getAttribute('aria-selected'), 'true');
    await page.locator('#ps-writer-surface').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#ps-writer-chapter-total').textContent(), '2 章');
    assert.equal(await page.locator('#ps-writer-textarea').inputValue(), '他在星河尽头停下脚步。');

    // 5. 切换回第一章验证内容完整
    await page.locator('.ps-writer-chapter-item').first().click();
    assert.equal(await page.locator('#ps-writer-chapter-title').inputValue(), '第一章 启程');
    assert.equal(await page.locator('#ps-writer-textarea').inputValue(), '夜色深沉，星图初现。');

    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    await host.engine.close();
    await new Promise((resolve) => host.server.close(resolve));
  }
});
