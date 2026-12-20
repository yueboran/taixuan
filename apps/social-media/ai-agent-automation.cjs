'use strict';

/**
 * AI 浏览器代理自动化执行引擎 (AI Agent Browser Automation Pipeline)
 * 实现：打开网页 -> 点击对话框 -> 输入信息 -> 回车 -> 等待生成 -> 点击复制并回传
 */
async function executeAiAgentOperation(browserInstance, agentId, options = {}) {
  const {
    prompt = '',
    action = 'ask_and_collect', // 'ask_and_collect' | 'new_chat' | 'copy_latest'
    timeoutMs = 90000,
  } = options;

  const steps = [];
  const startAt = Date.now();
  const logStep = (name, detail = '') => {
    const elapsed = ((Date.now() - startAt) / 1000).toFixed(1) + 's';
    steps.push({ name, detail, elapsed });
  };

  // 1. 确保浏览器已就绪并置前
  logStep('启动/检查受控浏览器', `平台: ${browserInstance.label || agentId}`);
  const ctx = await browserInstance.ready({ forAuth: true });
  let page = browserInstance.page;
  try {
  await browserInstance.showWindow().catch(() => {});

  // 获取目标页面
  if (!page || page.isClosed()) {
    const pages = ctx.pages();
    page = pages.find(p => p.url().includes('deepseek.com') || (browserInstance.site && p.url().includes(browserInstance.site.replace(/^https?:\/\//, '')))) || pages[0];
    if (!page || page.isClosed()) {
      page = await ctx.newPage();
    }
    browserInstance.page = page;
  }

  // 确保处于活动窗口
  await page.bringToFront().catch(() => {});

  // 2. 检查并导航至目标网址
  const currentUrl = page.url();
  if (!currentUrl || currentUrl === 'about:blank' || (!currentUrl.includes('deepseek.com') && !currentUrl.includes(browserInstance.site.replace(/^https?:\/\//, '')))) {
    logStep('导航至会话首页', browserInstance.site);
    await page.goto(browserInstance.site, { waitUntil: 'domcontentloaded', timeout: 35000 });
    await page.waitForTimeout(2000);
  }

  if (agentId.replace(/^ai-/, '') === 'gemini') {
    const responseSelector = 'model-response';
    const copyGeminiAnswer = async () => {
      const response = page.locator(responseSelector).last();
      if (!await response.count()) throw new Error('未找到 Gemini 的回答');
      const button = response.locator('button[aria-label="复制"], button[aria-label="Copy"], button[aria-label="Copy response"]').last();
      if (!await button.count() || !await button.isVisible()) throw new Error('未找到 Gemini 回答的复制按钮，请确认回答已生成完成');
      await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(page.url()).origin });
      const sentinel = 'laya-gemini-' + Date.now() + '-' + Math.random();
      await page.evaluate(value => navigator.clipboard.writeText(value), sentinel);
      await button.click();
      await page.waitForTimeout(400);
      const text = await page.evaluate(() => navigator.clipboard.readText());
      if (!text || text === sentinel) throw new Error('Gemini 复制失败，请检查浏览器剪贴板权限');
      return text;
    };
    if (action === 'new_chat') {
      const button = page.locator('a[aria-label="发起新对话"], a[aria-label="New chat"], button[aria-label="发起新对话"], button[aria-label="New chat"]').first();
      if (await button.count()) await button.click();
      else await page.goto('https://gemini.google.com/app', { waitUntil: 'domcontentloaded' });
      await page.locator('[contenteditable="true"][role="textbox"]').first().waitFor({ state: 'visible', timeout: 15000 });
      logStep('已开启 Gemini 新对话');
      return { success: true, agentId, action, steps };
    }
    if (action === 'copy_latest') {
      const answer = await copyGeminiAnswer();
      logStep('已复制 Gemini 最新回答', '总字数: ' + answer.length + ' 字');
      return { success: true, agentId, action, answer, steps, clickedCopy: true, elapsedTotal: ((Date.now()-startAt)/1000).toFixed(1)+'s' };
    }
    if (action !== 'ask_and_collect') throw new Error('不支持的操作模式: ' + action);
    if (!prompt.trim()) throw new Error('提问内容不能为空，请输入要让浏览器代理输入的信息');
    const input = page.locator('[contenteditable="true"][role="textbox"]').first();
    await input.waitFor({ state: 'visible', timeout: 15000 });
    const previousCount = await page.locator(responseSelector).count();
    logStep('填入 Gemini 提问并提交');
    await input.fill(prompt);
    await input.press('Enter');
    logStep('等待 Gemini 生成回答');
    const startWait = Date.now();
    let lastText = '', stableCount = 0, completed = false;
    while (Date.now() - startWait < timeoutMs) {
      await page.waitForTimeout(1500);
      const responses = page.locator(responseSelector);
      if (await responses.count() <= previousCount) continue;
      const response = responses.last();
      const text = (await response.innerText()).trim();
      const stop = page.locator('button[aria-label*="停止"], button[aria-label*="Stop"]');
      const copy = response.locator('button[aria-label="复制"], button[aria-label="Copy"], button[aria-label="Copy response"]').last();
      if (text && text === lastText && !await stop.first().isVisible().catch(() => false) && await copy.count() && await copy.isVisible()) stableCount++;
      else stableCount = 0;
      lastText = text;
      if (stableCount >= 2) { completed = true; break; }
    }
    if (!completed) throw new Error('等待 Gemini 回答完成超时，未回传可能不完整的内容');
    const answer = await copyGeminiAnswer();
    logStep('已复制 Gemini 回答并回传', '总字数: ' + answer.length + ' 字');
    return { success: true, agentId, action, prompt, answer, steps, clickedCopy: true, elapsedTotal: ((Date.now()-startAt)/1000).toFixed(1)+'s' };
  }

  const copyLatestAnswer = async () => {
    const answer = page.locator('.ds-markdown').last();
    if (!await answer.count()) throw new Error('未找到可复制的回答');
    const container = answer.locator('xpath=ancestor::*[@data-virtual-list-item-key][1]');
    const candidates = container.locator('.ds-icon:has(> svg)').filter({ hasNot: page.locator('.ds-markdown .ds-icon') });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(page.url()).origin });
    const sentinel = 'laya-copy-' + Date.now() + '-' + Math.random();
    await page.evaluate(value => navigator.clipboard.writeText(value), sentinel);
    for (let i = 0; i < await candidates.count(); i++) {
      const candidate = candidates.nth(i);
      if (!await candidate.isVisible()) continue;
      const label = (await candidate.getAttribute('aria-label') || await candidate.getAttribute('title') || '').trim();
      await candidate.hover({ timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(500);
      const tooltip = await page.locator('[role="tooltip"]:visible, .ds-tooltip:visible').allTextContents();
      if (!/^(复制|copy)$/i.test(label) && !tooltip.some(t => /^(复制|copy)$/i.test(t.trim()))) continue;
      await candidate.click();
      await page.waitForTimeout(300);
      const text = await page.evaluate(() => navigator.clipboard.readText());
      if (!text || text === sentinel) throw new Error('点击复制后未能读取回答，请检查浏览器剪贴板权限');
      return text;
    }
    throw new Error('未找到最新回答的复制按钮，请确认回答已生成完成');
  };

  // 如果是【一键开启新对话】动作
  if (action === 'new_chat') {
    logStep('执行开启新对话操作');
    const newChatClicked = await page.evaluate(() => {
      // 仅匹配叶子或紧凑容器，严禁匹配高层祖先 DIV
      const candidates = [...document.querySelectorAll('button, div[role="button"], a, div')];
      const btn = candidates.find(el => {
        const txt = (el.innerText || el.getAttribute('aria-label') || '').trim();
        return (txt === '开启新对话' || txt === '新对话') && el.children.length <= 2;
      });
      if (btn && typeof btn.click === 'function') {
        btn.click();
        return true;
      }
      return false;
    });
    if (!newChatClicked) {
      await page.goto(browserInstance.site, { waitUntil: 'domcontentloaded' });
    }
    await page.waitForTimeout(1500);
    return {
      success: true,
      agentId,
      action: 'new_chat',
      message: '已成功执行【开启新对话】操作',
      steps,
    };
  }

  // 如果是【提取当前最新回答】
  if (action === 'copy_latest') {
    logStep('提取当前页面最新的回答');
    const copyResult = await copyLatestAnswer();

    return {
      success: true,
      agentId,
      action: 'copy_latest',
      answer: copyResult,
      steps,
      elapsedTotal: ((Date.now() - startAt) / 1000).toFixed(1) + 's',
    };
  }

  // 核心流程：【输入信息 -> 回车提交 -> 等待生成 -> 点击复制并回传】
  if (action === 'ask_and_collect') {
    if (!prompt.trim()) {
      throw new Error('提问内容不能为空，请输入要让浏览器代理输入的信息');
    }

    logStep('定位对话输入框并点击聚焦');
    // 对话输入框：严格限定为 textarea 或可编辑区域，严禁使用任何普通的 input (避免误中顶部搜索框)
    const inputSelectors = [
      'textarea[placeholder*="发送消息"]',
      'textarea[placeholder*="DeepSeek"]',
      'textarea[placeholder*="输入"]',
      'textarea#chat-input',
      'textarea:not([class*="search"])',
      'div[contenteditable="true"]'
    ];

    let targetInput = null;
    for (const sel of inputSelectors) {
      const loc = page.locator(sel).first();
      if (await loc.count() > 0 && await loc.isVisible()) {
        targetInput = loc;
        break;
      }
    }

    if (!targetInput) {
      // 尝试触发开启新对话以唤醒输入框
      await page.evaluate(() => {
        const btn = [...document.querySelectorAll('button, div[role="button"], a, div')].find(e => {
          const txt = (e.innerText || '').trim();
          return (txt === '开启新对话' || txt === '新对话') && e.children.length <= 2;
        });
        if (btn && typeof btn.click === 'function') btn.click();
      });
      await page.waitForTimeout(2000);
      for (const sel of inputSelectors) {
        const loc = page.locator(sel).first();
        if (await loc.count() > 0 && await loc.isVisible()) {
          targetInput = loc;
          break;
        }
      }
    }

    if (!targetInput) {
      throw new Error('未能在 DeepSeek 页面中定位到输入框，请在打开的受控浏览器中确认页面状态');
    }

    const previousAnswerKey = await page.locator('.ds-markdown').last().evaluate(el => el.closest('[data-virtual-list-item-key]')?.getAttribute('data-virtual-list-item-key')).catch(() => null);
    await targetInput.click();
    await page.waitForTimeout(300);


    logStep('填入信息并回车提交', prompt.slice(0, 36) + (prompt.length > 36 ? '...' : ''));
    await targetInput.fill(prompt);
    await page.waitForTimeout(400);

    // 回车发送 (DeepSeek 对话框标准提交方式)
    await page.keyboard.press('Enter');
    await page.waitForTimeout(800);


    logStep('等待生成回答与思考推演');
    const startWait = Date.now();
    let stableCount = 0;
    let lastContent = '';
    let completed = false;

    while (Date.now() - startWait < timeoutMs) {
      await page.waitForTimeout(1500);

      const status = await page.evaluate(() => {
        const stopBtn = [...document.querySelectorAll('button, div[role="button"], div[class*="ds-button"]')].find(el => {
          const txt = (el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
          return /停止|终止|stop/i.test(txt);
        });

        const answers = [...document.querySelectorAll('.ds-markdown')];
        const last = answers.length > 0 ? answers[answers.length - 1] : null;
        const text = last ? (last.innerText || '').trim() : '';

        return {
          hasStopBtn: !!stopBtn,
          answerKey: last?.closest('[data-virtual-list-item-key]')?.getAttribute('data-virtual-list-item-key') || null,
          lastText: text,
          lastTextLen: text.length,
        };
      });

      if (status.answerKey && status.answerKey !== previousAnswerKey && status.lastTextLen > 0) {
        if (status.lastText === lastContent) {
          stableCount++;
          // 连续 2 次（3秒）内容不再增加，且没有停止生成按钮，判定为生成完成
          if (stableCount >= 2 && !status.hasStopBtn) {
            completed = true;
            break;
          }
        } else {
          stableCount = 0;
          lastContent = status.lastText;
        }
      }
    }

    if (!completed) throw new Error('等待回答完成超时，未回传可能不完整的内容');
    logStep('生成完成，复制回答并回传');
    const finalAnswer = await copyLatestAnswer();
    logStep('已成功回传生成结果', `总字数: ${finalAnswer.length} 字`);

    return {
      success: true,
      agentId,
      action: 'ask_and_collect',
      prompt,
      answer: finalAnswer,
      steps,
      clickedCopy: true,
      elapsedTotal: ((Date.now() - startAt) / 1000).toFixed(1) + 's',
    };
  }

  throw new Error(`不支持的操作模式: ${action}`);
  } finally {
    if (page && !page.isClosed()) {
      let session;
      try {
        session = await ctx.newCDPSession(page);
        const { windowId } = await session.send('Browser.getWindowForTarget');
        await session.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } });
      } catch (error) {
        console.error('[AI 代理浏览器最小化失败]', error.message);
      } finally {
        if (session) await session.detach().catch(() => {});
      }
    }
  }
}

module.exports = { executeAiAgentOperation };

