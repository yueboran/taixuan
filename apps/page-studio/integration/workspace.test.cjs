'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { browserPath } = require('../lib/capture.cjs');
const { newJob } = require('../lib/book.cjs');

test('the reader fills the viewport, turns by edge or wheel, and resumes from the title picker', { timeout: 35000 }, async () => {
  process.env.BOOK_DATA_DIR = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-workspace-'));
  const host = require('./host.cjs');
  let browser;
  try {
    await host.start(0);
    const job = newJob({
      title: '拾卷阅读测试',
      kind: 'qq',
      url: 'https://book.qq.com/book-read/51146156/1',
      status: 'complete',
      start: 1,
      end: 3,
      chapters: ['第一章', '第二章', '第三章'].map((title, index) => ({
        number: index + 1, title, images: [], assets: [], text: [title + '的正文'],
        content: ['<p>' + title + '的正文</p>', ...(index === 1 ? Array(95).fill('<p>这是同一章节里跨多页的测试正文。</p>') : [])]
      }))
    });
    await host.engine.save(job);
    const exported = await host.engine.export(job.id);
    const another = newJob({ ...job, id: randomUUID(), title: '未读测试书', createdAt: new Date(Date.now() - 60000).toISOString() });
    await host.engine.save(another);
    await host.engine.export(another.id);
    browser = await chromium.launch({ executablePath: await browserPath(), headless: true });
    const page = await browser.newPage({ viewport: { width: 1366, height: 950 } });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('http://127.0.0.1:' + host.server.address().port + '/studio-app/');
    const shelfTab = page.getByRole('tab', { name: '书架', exact: true });
    const captureTab = page.getByRole('tab', { name: '抓取列表', exact: true });
    const readerTab = page.getByRole('tab', { name: '阅读器', exact: true });
    await shelfTab.press('ArrowRight');
    assert.equal(await captureTab.getAttribute('aria-selected'), 'true');
    assert.equal(await page.locator('.history').isVisible(), true);
    await captureTab.press('ArrowRight');
    assert.equal(await readerTab.getAttribute('aria-selected'), 'true');
    await page.reload();
    assert.equal(await readerTab.getAttribute('aria-selected'), 'true');
    await shelfTab.click();
    const firstBookCover = page.locator(`.ps-shelf-item[data-job-id="${job.id}"] .ps-shelf-book`);
    await firstBookCover.dblclick();
    assert.equal(await readerTab.getAttribute('aria-selected'), 'true');
    const chapter = page.frameLocator('#ps-reader-canvas iframe');
    const bookPicker = page.getByRole('combobox', { name: '选择书籍' });
    const surface = page.locator('#ps-reader-surface');
    const left = page.getByRole('button', { name: '向前翻页' });
    const right = page.getByRole('button', { name: '向后翻页' });
    await chapter.getByText('第一章的正文').waitFor();
    await page.locator('#ps-reading-progress[value="0"]').waitFor();
    assert.equal(await bookPicker.inputValue(), job.id);
    assert.equal(await page.locator('#ps-panel-reader input[type=file]').count(), 0);
    assert.equal(await page.getByRole('button', { name: /上一页|下一页/ }).count(), 0);
    assert.equal(await left.isDisabled(), true);
    await right.click();
    await chapter.getByText('第二章的正文').waitFor();
    await page.locator('#ps-reading-progress[value="33"]').waitFor();
    await left.click();
    await chapter.getByText('第一章的正文').waitFor();
    await page.locator('#ps-reading-progress[value="0"]').waitFor();
    const bookFrame = page.locator('#ps-reader-canvas iframe');
    await bookFrame.hover();
    await page.mouse.wheel(0, 220);
    await page.locator('#ps-reading-progress[value="33"]').waitFor();
    await bookFrame.click({ position: { x: 180, y: 140 } });
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('#ps-reading-progress').value > 33);
    const continuedPercent = await page.locator('#ps-reading-progress').getAttribute('value');
    assert.ok(Number(continuedPercent) < 67);
    await page.reload();
    await shelfTab.click();
    const firstCard = page.locator(`.ps-shelf-item[data-job-id="${job.id}"]`);
    const otherCard = page.locator(`.ps-shelf-item[data-job-id="${another.id}"]`);
    await firstCard.locator(`progress[value="${continuedPercent}"]`).waitFor();
    assert.equal(await firstCard.locator('.ps-shelf-progress span').textContent(), continuedPercent + '%');
    assert.equal(await otherCard.locator('progress').getAttribute('value'), '0');
    const evidence = process.env.BOOKSHELF_SCREENSHOT_DIR;
    if (evidence) await page.locator('.ps-library').screenshot({ path: path.join(evidence, 'bookshelf-reading-progress.png') });
    await firstCard.locator('.ps-shelf-book').dblclick();
    await page.locator(`#ps-reading-progress[value="${continuedPercent}"]`).waitFor();
    if (evidence) {
      await page.locator('.ps-workspace-tabs').evaluate(el => el.scrollIntoView());
      await page.screenshot({ path: path.join(evidence, 'workspace-reader-progress.png') });
    }
    await page.evaluate(id => {
      const key = 'ps-reader-position:v1:shelf:' + id;
      const { cfi, href } = JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify({ cfi, href }));
    }, job.id);
    await page.reload();
    await shelfTab.click();
    await firstCard.locator('progress[aria-valuetext="继续阅读后更新进度"]').waitFor();
    await firstCard.locator('.ps-shelf-book').dblclick();
    await page.locator(`#ps-reading-progress[value="${continuedPercent}"]`).waitFor();
    await page.locator('#ps-reader-toc').selectOption({ label: '第三章' });
    await chapter.getByText('第三章的正文').waitFor();
    await page.locator('#ps-reading-progress[value="100"]').waitFor();
    await page.locator('#ps-reader-toc').selectOption({ label: '第一章' });
    await chapter.getByText('第一章的正文').waitFor();
    assert.equal(await bookFrame.getAttribute('sandbox'), 'allow-same-origin');
    await right.click();
    await page.locator('#ps-reading-progress[value="33"]').waitFor();
    await bookPicker.selectOption(another.id);
    await chapter.getByText('第一章的正文').waitFor();
    await page.locator('#ps-reading-progress[value="0"]').waitFor();
    const archiveUrl = '**/download/' + job.id + '/' + encodeURIComponent(exported.artifacts.find(name => name.endsWith('.epub')));
    await page.route(archiveUrl, route => route.fulfill({ body: 'invalid EPUB' }));
    await bookPicker.selectOption(job.id);
    await page.getByRole('status').filter({ hasText: '无法打开 EPUB' }).waitFor();
    await page.unroute(archiveUrl);
    await bookPicker.selectOption(job.id);
    await page.locator('#ps-reading-progress[value="33"]').waitFor();
    for (const viewport of [{ width: 1366, height: 950 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      const reader = await surface.boundingBox();
      assert.ok(reader.width >= viewport.width - 50 && reader.height >= viewport.height - 200);
      assert.ok(reader.y + reader.height <= viewport.height);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    host.queue.stop();
    await new Promise(resolve => host.server.close(resolve));
  }
});
