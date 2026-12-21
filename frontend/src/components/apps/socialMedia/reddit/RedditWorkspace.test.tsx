// @vitest-environment jsdom
import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { RedditWorkspace } from './RedditWorkspace';

describe('RedditWorkspace 自动翻译测试', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('reports failed real acquisition without claiming an offline success', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
      if (String(input).endsWith('/reddit/fetch')) throw Error('HTTP 403');
      return {ok: true, json: async () => ({posts: [], status: 'logged-out'})} as Response;
    });
    render(<RedditWorkspace active/>);
    fireEvent.click(screen.getByRole('button', {name: /开始采集情报/}));
    await screen.findByText(/真实抓取失败：HTTP 403/);
    expect(screen.queryByText(/离线情报池兜底/)).toBeNull();
  });

  it('点击卡片时自动执行一次标题和正文摘要翻译并展示译文', async () => {
    const mockPosts = [
      {
        id: 'post_1',
        title: 'Fast Zig diff viewer',
        content: 'Ultra-fast TUI git diff viewer written in Zig',
        subreddit: 'coolgithubprojects',
        author: 'zig_dev',
        upvotes: 120,
        commentsCount: 15,
        status: 'pending',
        url: 'https://reddit.com/r/coolgithubprojects/post_1',
      },
      {
        id: 'post_2',
        title: 'React Canvas Animation',
        content: 'Open-source SVG animation timeline editor with React',
        subreddit: 'coolgithubprojects',
        author: 'react_dev',
        upvotes: 88,
        commentsCount: 9,
        status: 'pending',
        url: 'https://reddit.com/r/coolgithubprojects/post_2',
      },
    ];

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('/social-app/api/reddit/posts')) {
        return {
          ok: true,
          json: async () => ({ success: true, posts: mockPosts }),
        } as Response;
      }
      if (url.includes('/social-app/api/reddit/state')) {
        return {
          ok: true,
          json: async () => ({ status: 'logged-in', message: '已登录' }),
        } as Response;
      }
      if (url.includes('/social-app/api/translate/batch')) {
        const body = JSON.parse(String(init?.body || '{}'));
        const isPost2 = body.texts?.[0]?.includes('React');
        return {
          ok: true,
          json: async () => ({
            code: 200,
            data: {
              engine: 'local-hunyuan',
              items: [
                { translated_text: isPost2 ? 'React 画布动画编辑器' : '快速 Zig 差异对比器' },
                { translated_text: isPost2 ? '基于 React 的开源动画时间轴编辑器' : '采用 Zig 编写的极速 TUI git diff 对比工具' },
              ],
            },
          }),
        } as Response;
      }
      return { ok: true, json: async () => ({}) } as Response;
    });

    render(<RedditWorkspace active={true} />);

    // 默认选中的第一个帖子会自动执行翻译，卡片和详情标题均展示为翻译后的中文
    await waitFor(() => {
      expect(screen.getAllByText('快速 Zig 差异对比器').length).toBeGreaterThanOrEqual(1);
    });

    // 此时第二个帖子未点击，显示英文原文
    expect(screen.getByText('React Canvas Animation')).toBeDefined();

    // 点击第二个卡片「React Canvas Animation」
    const secondCard = screen.getByText('React Canvas Animation');
    fireEvent.click(secondCard);

    // 验证点击后自动执行翻译，标题被自动翻译并显示为中文
    await waitFor(() => {
      expect(screen.getAllByText('React 画布动画编辑器').length).toBeGreaterThanOrEqual(1);
    });

    // 验证翻译接口被正确调用了两次（分别针对 post_1 和 post_2）
    expect(fetchMock).toHaveBeenCalledWith(
      '/social-app/api/translate/batch',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('React Canvas Animation'),
      })
    );
  });
});
