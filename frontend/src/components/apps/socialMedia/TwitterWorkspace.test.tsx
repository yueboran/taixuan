// @vitest-environment jsdom
import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TwitterWorkspace } from './TwitterWorkspace';

// 模拟内嵌的全媒异发视图，验证二级 Tab「全媒异发」按需挂载与 session 透传
vi.mock('../mediaPublisher/MediaPublisherView', () => ({
  MediaPublisherView: ({ embedded, session }: { embedded?: boolean; session?: { auth?: { status?: string } } }) => (
    <div data-testid="mock-media-publisher">
      全媒异发内嵌组件 (embedded={String(Boolean(embedded))}, status={String(session?.auth?.status || '')})
    </div>
  ),
}));

describe('TwitterWorkspace 二级 Tab 与浏览器授权登录', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('默认渲染四个二级 Tab（信息处理台、内容设计台、一键发布、数据看板）及右侧浏览器授权状态栏', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        status: 'logged-in',
        message: '授权状态：已检测到 X (Twitter) 登录态',
        browserActive: true,
      }),
    } as Response);

    render(<TwitterWorkspace />);

    // 验证二级 Tab 存在且默认激活「信息处理台」
    const discoverTab = screen.getByRole('tab', { name: /信息处理台/i });
    const designTab = screen.getByRole('tab', { name: /内容设计台/i });
    const publishTab = screen.getByRole('tab', { name: /一键发布/i });
    const dashboardTab = screen.getByRole('tab', { name: /数据看板/i });

    expect(discoverTab.getAttribute('aria-selected')).toBe('true');
    expect(designTab.getAttribute('aria-selected')).toBe('false');
    expect(publishTab.getAttribute('aria-selected')).toBe('false');
    expect(dashboardTab.getAttribute('aria-selected')).toBe('false');

    // 验证初始自动调用 /social-app/api/x/state 检测登录状态
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/social-app/api/x/state',
        expect.objectContaining({
          headers: { 'x-social-request': '1' },
        }),
      );
    });

    // 验证右侧授权状态展示为「已登录」
    await waitFor(() => {
      expect(screen.getByText('已登录')).toBeTruthy();
    });
  });

  it('点击「授权登录」触发 /social-app/api/x/open，点击「重新检测」触发 /social-app/api/x/state', async () => {
    let isLogged = false;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/social-app/api/x/open')) {
        isLogged = true;
        return {
          ok: true,
          json: async () => ({
            status: 'logged-in',
            message: 'X 独立浏览器已打开并置前',
          }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          status: isLogged ? 'logged-in' : 'not-logged-in',
          message: isLogged ? '授权状态：已登录' : '授权状态：未登录',
        }),
      } as Response;
    });

    render(<TwitterWorkspace />);

    await waitFor(() => {
      expect(screen.getByText(/未登录/)).toBeTruthy();
    });

    // 点击「授权登录」按钮
    const loginBtn = screen.getByRole('button', { name: /授权登录/i });
    fireEvent.click(loginBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/social-app/api/x/open',
        expect.objectContaining({ method: 'POST' }),
      );
      expect(screen.getByText('已登录')).toBeTruthy();
    });

    // 点击「重新检测」按钮
    const refreshBtn = screen.getByRole('button', { name: /重新检测/i });
    fireEvent.click(refreshBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/social-app/api/x/state',
        expect.objectContaining({
          headers: { 'x-social-request': '1' },
        }),
      );
    });
  });

  it('支持在「信息处理台」「内容设计台」「一键发布」「数据看板」二级 Tab 间点击与键盘切换', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        status: 'logged-in',
        message: '授权状态：已登录',
      }),
    } as Response);

    render(<TwitterWorkspace />);

    const discoverTab = screen.getByRole('tab', { name: /信息处理台/i });
    const designTab = screen.getByRole('tab', { name: /内容设计台/i });
    const publishTab = screen.getByRole('tab', { name: /一键发布/i });
    const dashboardTab = screen.getByRole('tab', { name: /数据看板/i });

    // 切换到「内容设计台」
    fireEvent.click(designTab);
    expect(designTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('图文拆解与AI透视')).toBeTruthy();

    // 切换到「一键发布」
    fireEvent.click(publishTab);
    expect(publishTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('mock-media-publisher')).toBeTruthy();

    // 切换到「数据看板」
    fireEvent.click(dashboardTab);
    expect(dashboardTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('button', { name: /立即同步账号数据/i })).toBeTruthy();

    // 在「数据看板」上按 ArrowRight 键循环回到「信息处理台」
    fireEvent.keyDown(dashboardTab, { key: 'ArrowRight' });
    expect(discoverTab.getAttribute('aria-selected')).toBe('true');
  });
});
