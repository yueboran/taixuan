// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { WechatWorkspace } from './WechatWorkspace';

afterEach(cleanup);

it('collects wechat articles, imports to editor, saves draft and schedules immediate proxy publish', async () => {
  const articles = [
    {
      id: 'wxart_1',
      url: 'https://mp.weixin.qq.com/s/demo',
      title: '测试抓取公众号文章',
      accountName: '星图测试号',
      author: '星图',
      digest: '文章摘要样本',
      contentText: '正文第一段内容。',
      publishTime: '2026-12-17T00:00:00.000Z',
      fetchedAt: '2026-12-17T03:00:00.000Z',
    },
  ];
  const drafts: any[] = [];
  const schedules: any[] = [];

  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, options?: RequestInit) => {
      if (url.endsWith('/wechat/state')) {
        return new Response(JSON.stringify({ status: 'logged-in', user: '星图测试号', message: '已登录' }));
      }
      if (url.endsWith('/wechat/data')) {
        return new Response(JSON.stringify({ articles: [], drafts, schedules }));
      }
      if (url.endsWith('/wechat/collect')) {
        return new Response(JSON.stringify({ added: 1, updated: 0, articles }));
      }
      if (url.endsWith('/wechat/drafts/save')) {
        const body = JSON.parse(String(options?.body || '{}'));
        const created = {
          id: 'wxdraft_1',
          ...body,
          status: 'draft',
          createdAt: '2026-12-17T03:05:00.000Z',
          updatedAt: '2026-12-17T03:05:00.000Z',
        };
        drafts.splice(0, drafts.length, created);
        return new Response(JSON.stringify({ draft: created, drafts }));
      }
      if (url.endsWith('/wechat/schedules/create')) {
        const body = JSON.parse(String(options?.body || '{}'));
        expect(body.draftId).toBe('wxdraft_1');
        expect(body.immediate).toBe(true);
        const sched = {
          id: 'wxsched_1',
          draftId: 'wxdraft_1',
          draftTitle: '测试抓取公众号文章',
          mode: body.mode,
          scheduledAt: '2026-12-17T03:06:00.000Z',
          status: 'published',
          resultMessage: '已存微信草稿箱',
          createdAt: '2026-12-17T03:06:00.000Z',
        };
        schedules.splice(0, schedules.length, sched);
        return new Response(JSON.stringify({ schedule: sched, schedules, drafts }));
      }
      return new Response(JSON.stringify({}));
    })
  );

  try {
    render(<WechatWorkspace active={true} />);

    // 1. 抓取文章
    fireEvent.change(screen.getByLabelText('公众号文章链接'), {
      target: { value: 'https://mp.weixin.qq.com/s/demo' },
    });
    fireEvent.click(screen.getByRole('button', { name: '开始代理抓取' }));
    await screen.findByText(/公众号：星图测试号/);

    // 2. 导入编辑器并保存草稿
    fireEvent.click(screen.getByRole('button', { name: '导入到编辑器' }));
    expect((screen.getByLabelText('文章标题') as HTMLInputElement).value).toBe('测试抓取公众号文章');
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }));
    await screen.findByText('草稿已保存至本地微信公众号内容库');

    // 3. 切换到定时代理发布并立即发布
    fireEvent.click(screen.getByRole('tab', { name: '定时代理发布' }));
    fireEvent.click(screen.getByRole('button', { name: '立即快速代理发布' }));
    expect((await screen.findAllByText('已存微信草稿箱')).length).toBeGreaterThan(0);
  } finally {
    vi.unstubAllGlobals();
  }
});
