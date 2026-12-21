// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MaterialLibraryView } from './MaterialLibraryView';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it('renders Material Library with Resource Bundles tab and category tabs', () => {
  render(<MaterialLibraryView />);

  // 验证核心分类 Tab（全部合集、资源包、书籍、图片、网站、开发）
  expect(screen.getByRole('tab', { name: /全部合集/ })).toBeTruthy();
  expect(screen.getByRole('tab', { name: /资源包/ })).toBeTruthy();
  expect(screen.getByRole('tab', { name: /书籍资源/ })).toBeTruthy();
  expect(screen.getByRole('tab', { name: /图片资源/ })).toBeTruthy();
  expect(screen.getByRole('tab', { name: /网站资源/ })).toBeTruthy();
  expect(screen.getByRole('tab', { name: /开发资源/ })).toBeTruthy();

  // 验证默认涵盖各类代表性资源
  expect(screen.getByText('《凤凰架构：构建可靠的大型分布式系统》')).toBeTruthy();
  expect(screen.getByText('Coolors - 极速超级调色盘生成器')).toBeTruthy();
  expect(screen.getByText('Next.js - 现代化 React 企业级全栈框架')).toBeTruthy();
});

it('filters resources by category and keyword search', () => {
  render(<MaterialLibraryView />);

  // 1. 切换到“书籍资源”
  fireEvent.click(screen.getByRole('tab', { name: /书籍资源/ }));
  expect(screen.getByText('《凤凰架构：构建可靠的大型分布式系统》')).toBeTruthy();
  expect(screen.queryByText('Next.js - 现代化 React 企业级全栈框架')).toBeNull();

  // 2. 搜索特定关键词（如“纳瓦尔”）
  const searchInput = screen.getByPlaceholderText(/搜索书名、库名、标签/);
  fireEvent.change(searchInput, { target: { value: '纳瓦尔' } });
  expect(screen.getByText('《纳瓦尔宝典：财富与幸福指南》')).toBeTruthy();
  expect(screen.queryByText('《凤凰架构：构建可靠的大型分布式系统》')).toBeNull();
});

it('supports creating a resource bundle and opening cross-page resource picker', async () => {
  render(<MaterialLibraryView />);

  // 切换到第二个 Tab “资源包”
  fireEvent.click(screen.getByRole('tab', { name: /资源包/ }));
  expect(screen.getByText('我的资源包')).toBeTruthy();
  expect(screen.getAllByText('AI 智能体研发实战包').length).toBeGreaterThan(0);

  // 新建资源包
  fireEvent.click(screen.getByRole('button', { name: '新建资源包' }));
  fireEvent.change(screen.getByPlaceholderText(/例如：AI 科研资料包/), {
    target: { value: '我的跨页面知识包' },
  });
  fireEvent.click(screen.getByRole('button', { name: '确认创建' }));

  expect(screen.getAllByText('我的跨页面知识包').length).toBeGreaterThan(0);

  // 打开跨页面资源选择器
  fireEvent.click(screen.getByRole('button', { name: '添加跨页面资源' }));
  expect(await screen.findByRole('button', { name: /太玄手记文档/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /GitHub 收藏/ })).toBeTruthy();
});

it('supports creating custom bundle category tabs and switching rail modules by category', () => {
  render(<MaterialLibraryView />);

  fireEvent.click(screen.getByRole('tab', { name: /资源包/ }));

  // 验证内置分类 Tab 存在（书籍、图片、文档等）
  const catTablist = screen.getByRole('tablist', { name: '资源包分类' });
  expect(within(catTablist).getByRole('tab', { name: /^书籍/ })).toBeTruthy();
  expect(within(catTablist).getByRole('tab', { name: /^图片/ })).toBeTruthy();
  expect(within(catTablist).getByRole('tab', { name: /^文档/ })).toBeTruthy();

  // 切换到“书籍”分类，应显示空状态引导并可新建属于该分类的资源包
  fireEvent.click(within(catTablist).getByRole('tab', { name: /^书籍/ }));
  expect(screen.getByText('「书籍」分类下暂无资源包')).toBeTruthy();

  // 创建自定义分类 Tab “论文集”
  fireEvent.click(screen.getByRole('button', { name: '新建分类' }));
  fireEvent.change(screen.getByLabelText('新分类名称'), { target: { value: '论文集' } });
  fireEvent.click(screen.getByRole('button', { name: '确定' }));
  expect(within(catTablist).getByRole('tab', { name: /^论文集/ })).toBeTruthy();

  // 在“论文集”分类下新建资源包，滑轨挂架立即展示该资源包
  fireEvent.click(screen.getByRole('button', { name: '在「论文集」中新建资源包' }));
  fireEvent.change(screen.getByPlaceholderText(/例如：AI 科研资料包/), {
    target: { value: '大模型经典论文合集' },
  });
  fireEvent.click(screen.getByRole('button', { name: '确认创建' }));
  expect(screen.getAllByText('大模型经典论文合集').length).toBeGreaterThan(0);

  // 切回“全部分类”可同时看到原有与新建资源包
  fireEvent.click(within(catTablist).getByRole('tab', { name: /^全部分类/ }));
  expect(screen.getAllByText('AI 智能体研发实战包').length).toBeGreaterThan(0);
  expect(screen.getAllByText('大模型经典论文合集').length).toBeGreaterThan(0);
});
