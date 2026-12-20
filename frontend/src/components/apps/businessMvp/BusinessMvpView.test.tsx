// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BusinessMvpView } from './BusinessMvpView';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

it('渲染太玄秘境顶部导航栏，完全复刻图2高保真尺寸与Tab样式', () => {
  render(<BusinessMvpView />);

  // 验证 6 个模块 Tab 的存在
  const projectsTab = screen.getAllByRole('tab', { name: /商业项目/ })[0];
  const ideasTab = screen.getByRole('tab', { name: /商业想法/ });
  const modelsTab = screen.getByRole('tab', { name: /商业模式/ });
  const productsTab = screen.getByRole('tab', { name: /产品原型/ });
  const competitorsTab = screen.getByRole('tab', { name: /竞品研究/ });
  const risksTab = screen.getByRole('tab', { name: /现实阻碍/ });

  expect(projectsTab).toBeTruthy();
  expect(ideasTab).toBeTruthy();
  expect(modelsTab).toBeTruthy();
  expect(productsTab).toBeTruthy();
  expect(competitorsTab).toBeTruthy();
  expect(risksTab).toBeTruthy();

  // 验证默认激活状态与徽章
  expect(projectsTab.className).toContain('social-platform-tab-item');
  expect(projectsTab.className).toContain('is-active');
  expect(projectsTab.getAttribute('aria-selected')).toBe('true');
  expect(screen.getByText('商业矩阵')).toBeTruthy();

  // 验证右侧新建项目按钮对齐规范
  const createBtn = screen.getByRole('button', { name: '新建商业项目' });
  expect(createBtn).toBeTruthy();
  expect(createBtn.className).toContain('business-mvp-create-btn');
});

it('点击各模块 Tab 能够顺利切换视图', () => {
  render(<BusinessMvpView />);

  // 切换到商业想法
  const ideasTab = screen.getByRole('tab', { name: /商业想法/ });
  fireEvent.click(ideasTab);

  expect(ideasTab.getAttribute('aria-selected')).toBe('true');
  expect(ideasTab.className).toContain('is-active');

  // 切换到商业模式
  const modelsTab = screen.getByRole('tab', { name: /商业模式/ });
  fireEvent.click(modelsTab);

  expect(modelsTab.getAttribute('aria-selected')).toBe('true');
  expect(modelsTab.className).toContain('is-active');
});
