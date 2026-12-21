// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SmartModelingTerminal, CadParams } from './SmartModelingTerminal';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const defaultParams: CadParams = {
  baseRadius: 30,
  baseHeight: 15,
  boreRadius: 11,
  bossRadius: 19,
  bossHeight: 18,
  boltCount: 4,
  boltRadius: 3.5,
  boltPcd: 23,
  filletRadius: 2.5,
  materialType: 'aluminum',
};

it('渲染智能建模终端，展示 MCP 就绪、对话流、几何度量与特征参数', () => {
  const onParamsChange = vi.fn();
  const onExportStl = vi.fn();
  const onSelectPreset = vi.fn();

  render(
    <SmartModelingTerminal
      params={defaultParams}
      onParamsChange={onParamsChange}
      onExportStl={onExportStl}
      onSelectPreset={onSelectPreset}
    />
  );

  // 1. 验证顶部终端标题与 MCP 状态
  expect(screen.getByText('星维智脑 · MCP 建模终端')).toBeTruthy();
  expect(screen.getByText('MCP 就绪')).toBeTruthy();

  // 2. 验证 AI 欢迎消息存在
  expect(screen.getByText(/我是 SolidCraft MCP 几何智能体/)).toBeTruthy();

  // 3. 验证几何度量与分析存在
  expect(screen.getByText('工件几何度量与分析')).toBeTruthy();
  expect(screen.getByText('总体积')).toBeTruthy();
  expect(screen.getByText('表面积')).toBeTruthy();
  expect(screen.getByText('包围盒外形')).toBeTruthy();

  // 4. 验证特征参数树
  expect(screen.getByText('特征参数树与时间线')).toBeTruthy();
  expect(screen.getAllByText('基体外径 (D)').length).toBeGreaterThanOrEqual(1);
  expect(screen.getByText('圆周螺栓数量')).toBeTruthy();
});

it('点击快捷提示词或提交自然语言指令时能够触发参数重算与指令发送', async () => {
  const onParamsChange = vi.fn();
  const onExportStl = vi.fn();
  const onSelectPreset = vi.fn();

  render(
    <SmartModelingTerminal
      params={defaultParams}
      onParamsChange={onParamsChange}
      onExportStl={onExportStl}
      onSelectPreset={onSelectPreset}
    />
  );

  // 点击快捷提示词 "+4mm大倒角"
  const quickBtn = screen.getByRole('button', { name: '+4mm大倒角' });
  fireEvent.click(quickBtn);

  // 验证用户消息已上屏
  expect(screen.getByText('为外缘做 4mm 倒角')).toBeTruthy();

  // 等待智能体异步解析与参数更新
  await vi.waitFor(() => {
    expect(onParamsChange).toHaveBeenCalled();
  });
});

it('点击导出 STL 按钮能够触发对应导出回调', () => {
  const onParamsChange = vi.fn();
  const onExportStl = vi.fn();
  const onSelectPreset = vi.fn();

  render(
    <SmartModelingTerminal
      params={defaultParams}
      onParamsChange={onParamsChange}
      onExportStl={onExportStl}
      onSelectPreset={onSelectPreset}
    />
  );

  const exportBtn = screen.getByRole('button', { name: /导出 STL/ });
  fireEvent.click(exportBtn);

  expect(onExportStl).toHaveBeenCalledTimes(1);
});
