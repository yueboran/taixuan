// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ModelStudioView } from './ModelStudioView';

// Mock Three.js WebGLRenderer 与动画相关 API 避免 jsdom 无真实 WebGL 上下文导致的报错
vi.mock('three', async () => {
  const actualThree = await vi.importActual<any>('three');
  return {
    ...actualThree,
    WebGLRenderer: vi.fn().mockImplementation(() => ({
      setSize: vi.fn(),
      setPixelRatio: vi.fn(),
      render: vi.fn(),
      domElement: document.createElement('canvas'),
      shadowMap: { enabled: false, type: null },
      dispose: vi.fn(),
    })),
  };
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

it('渲染星维智模工坊，包含智能建模终端 (MCP) 及参数化 CAD 预设', () => {
  render(<ModelStudioView />);

  // 1. 验证标题与核心 Header
  expect(screen.getByText(/星维智模 · 3D与骨骼动画工坊/)).toBeTruthy();

  // 2. 验证视口预设中的 SolidCraft 官方 CAD 与参数化 CAD 按钮
  expect(screen.getByRole('button', { name: /SolidCraft 官方 CAD/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /参数化 CAD/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /赛博机甲/ })).toBeTruthy();

  // 3. 验证默认展示 SolidCraft 官方 Web Wasm 嵌入沙盒
  expect(screen.getByText(/SolidCraft 官方 Rust Wasm CAD 沙盒已连接/)).toBeTruthy();
  expect(screen.getByTitle(/SolidCraft 官方 Web 参数化 CAD 引擎/)).toBeTruthy();

  // 4. 验证右侧三个功能导航 Tab
  expect(screen.getByRole('button', { name: /智能建模终端 \(MCP\)/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /当前资产与骨骼树/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /3D格式全景深度解析/ })).toBeTruthy();

  // 5. 验证默认处于智能建模终端模式
  expect(screen.getByText('星维智脑 · MCP 建模终端')).toBeTruthy();
  expect(screen.getByText('MCP 就绪')).toBeTruthy();
});

it('能够在智能建模终端、当前资产骨骼树与3D格式深度解析之间自由切换', () => {
  render(<ModelStudioView />);

  // 切换到当前资产与骨骼树
  const inspectTab = screen.getByRole('button', { name: /当前资产与骨骼树/ });
  fireEvent.click(inspectTab);

  expect(screen.getByText(/骨骼关节层次拓扑/)).toBeTruthy();

  // 切换到3D格式全景深度解析
  const encTab = screen.getByRole('button', { name: /3D格式全景深度解析/ });
  fireEvent.click(encTab);

  expect(screen.getAllByText(/GLTF/).length).toBeGreaterThanOrEqual(1);

  // 切换回智能建模终端
  const terminalTab = screen.getByRole('button', { name: /智能建模终端 \(MCP\)/ });
  fireEvent.click(terminalTab);

  expect(screen.getByText('星维智脑 · MCP 建模终端')).toBeTruthy();
});

it('支持在 SolidCraft 官方 CAD 与 原生参数化视口 之间自由切换', () => {
  render(<ModelStudioView />);

  // 默认处于 SolidCraft 模式
  expect(screen.getByText(/SolidCraft 官方 Rust Wasm CAD 沙盒已连接/)).toBeTruthy();

  // 点击切换到原生参数化 CAD 视口
  const cadBtn = screen.getByRole('button', { name: /参数化 CAD/ });
  fireEvent.click(cadBtn);

  // 验证参数化 CAD 按钮已被激活
  expect(cadBtn.className).toContain('active');

  // 点击切回 SolidCraft 官方 CAD
  const solidCraftBtn = screen.getByRole('button', { name: /SolidCraft 官方 CAD/ });
  fireEvent.click(solidCraftBtn);

  // 验证重新激活 SolidCraft 容器
  expect(solidCraftBtn.className).toContain('active');
  expect(screen.getByText(/SolidCraft 官方 Rust Wasm CAD 沙盒已连接/)).toBeTruthy();
});
