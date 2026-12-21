// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AiHubWorkspace } from './AiHubWorkspace';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

it('渲染AI聚合二级导航栏，包含AI代理、AI资讯、AI导航，且样式符合规范', () => {
  render(<AiHubWorkspace active={true} />);

  // 验证二级 Tab 的存在
  const agentTab = screen.getByRole('tab', { name: 'AI代理' });
  const newsTab = screen.getByRole('tab', { name: 'AI资讯' });
  const navTab = screen.getByRole('tab', { name: 'AI导航' });

  expect(agentTab).toBeTruthy();
  expect(newsTab).toBeTruthy();
  expect(navTab).toBeTruthy();

  // 验证对齐图2的 class 样式属性
  expect(agentTab.className).toContain('xhs-subnav-btn');
  expect(agentTab.className).toContain('is-active');
  expect(agentTab.getAttribute('aria-selected')).toBe('true');

  // 验证默认展示 AI 代理内容（如 8 大模型圆桌相关内容）
  const agentsPanel = document.getElementById('ai-hub-panel-agents');
  expect(agentsPanel).toBeTruthy();
  expect(agentsPanel?.hasAttribute('hidden')).toBe(false);
});

it('点击二级 Tab 能够在 AI代理、AI资讯、AI导航之间流畅切换', () => {
  render(<AiHubWorkspace active={true} />);

  const newsTab = screen.getByRole('tab', { name: 'AI资讯' });
  fireEvent.click(newsTab);

  // 验证已激活 AI 资讯 Tab
  expect(newsTab.getAttribute('aria-selected')).toBe('true');
  expect(newsTab.className).toContain('is-active');

  // 验证资讯内容已渲染
  expect(screen.getByText('全部前沿资讯')).toBeTruthy();
  expect(screen.getByText('大模型与推理算法')).toBeTruthy();

  // 切换到 AI 导航 Tab
  const navTab = screen.getByRole('tab', { name: 'AI导航' });
  fireEvent.click(navTab);

  expect(navTab.getAttribute('aria-selected')).toBe('true');
  expect(navTab.className).toContain('is-active');

  // 验证导航组件内容已渲染
  const navPanel = document.getElementById('ai-hub-panel-navigation');
  expect(navPanel).toBeTruthy();
  expect(navPanel?.hasAttribute('hidden')).toBe(false);
});

it('支持键盘左右方向键在各二级 Tab 之间快捷切换', () => {
  render(<AiHubWorkspace active={true} />);

  const tablist = screen.getByRole('tablist', { name: 'AI聚合工作台二级导航' });
  
  // 向右移动切换到 AI 资讯
  fireEvent.keyDown(tablist, { key: 'ArrowRight' });
  expect(screen.getByRole('tab', { name: 'AI资讯' }).getAttribute('aria-selected')).toBe('true');

  // 再次向右移动切换到 AI 导航
  fireEvent.keyDown(tablist, { key: 'ArrowRight' });
  expect(screen.getByRole('tab', { name: 'AI导航' }).getAttribute('aria-selected')).toBe('true');

  // 按 Home 键返回第一个 Tab (AI代理)
  fireEvent.keyDown(tablist, { key: 'Home' });
  expect(screen.getByRole('tab', { name: 'AI代理' }).getAttribute('aria-selected')).toBe('true');
});
