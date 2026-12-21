// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { AppHeader } from './AppHeader';

afterEach(() => {
  cleanup();
});

describe('AppHeader 面包屑与顶部组件', () => {
  it('正确渲染统一天青色 Logo + 纯文本“太玄”与当前页面标题，支持点击返回应用广场', () => {
    const onNavigate = vi.fn();
    const onLogout = vi.fn();
    const onOpenSearch = vi.fn();

    render(
      <AppHeader
        activeTabTitle="应用广场"
        currentUser={null}
        onNavigate={onNavigate}
        onLogout={onLogout}
        onOpenSearch={onOpenSearch}
      />
    );

    // 验证太玄文本存在且无“华鲲元启”
    expect(screen.queryByText('华鲲元启')).toBeNull();
    const taixuanBtn = screen.getByRole('button', { name: /太玄/ });
    expect(taixuanBtn).toBeDefined();

    // 验证文字包含太玄与加粗黑色样式
    const taixuanText = screen.getByText('太玄');
    expect(taixuanText.className).toContain('text-[#080F35]');
    expect(taixuanText.className).toContain('font-bold');

    // 验证包含天青蔚蓝流体统一 Logo 图片 (taixuan-mark-light.svg)
    const logoImgs = screen.getAllByRole('img', { name: '太玄' });
    expect(logoImgs.length).toBeGreaterThan(0);
    expect(logoImgs[0].getAttribute('src')).toBe('/logos/taixuan-mark-light.svg');

    // 验证点击太玄触发 onNavigate('marketplace')
    fireEvent.click(taixuanBtn);
    expect(onNavigate).toHaveBeenCalledWith('marketplace');

    // 验证当前页面标题正确渲染
    expect(screen.getByText('应用广场')).toBeDefined();
  });
});
