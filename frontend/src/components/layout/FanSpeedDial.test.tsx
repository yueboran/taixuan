// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { FanSpeedDial } from './FanSpeedDial';

describe('FanSpeedDial 可拖拽扇形快捷工具坞组件', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('默认状态停驻在右下角 (bottom: 24px, right: 24px)', () => {
    render(<FanSpeedDial />);
    const aside = screen.getByRole('complementary', { name: '快捷工具坞与系统设置' });
    expect(aside).toBeDefined();
    expect(aside.style.bottom).toBe('24px');
    expect(aside.style.right).toBe('24px');
  });

  it('单击母按钮正常触发导航至设置 (settings)', () => {
    const onNavigate = vi.fn();
    render(<FanSpeedDial onNavigate={onNavigate} />);
    const mainBtn = screen.getByRole('button', { name: '快捷工具坞与系统设置' });
    fireEvent.click(mainBtn);
    expect(onNavigate).toHaveBeenCalledWith('settings');
  });

  it('鼠标移入移出触发开扇与收扇', () => {
    render(<FanSpeedDial />);
    const aside = screen.getByRole('complementary', { name: '快捷工具坞与系统设置' });
    const mainBtn = screen.getByRole('button', { name: '快捷工具坞与系统设置' });

    expect(mainBtn.getAttribute('aria-expanded')).toBe('false');

    // 鼠标移入展开
    fireEvent.mouseEnter(aside);
    expect(mainBtn.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('随手白板')).toBeDefined();
    expect(screen.getByText('智能体对话')).toBeDefined();
    expect(screen.getByText('藏知草稿箱')).toBeDefined();
    expect(screen.getByText('指令中心')).toBeDefined();
  });

  it('读取 localStorage 中保存的坐标进行定位', () => {
    localStorage.setItem('taixuan_speed_dial_position_v1', JSON.stringify({ x: 120, y: 240 }));
    render(<FanSpeedDial />);
    const aside = screen.getByRole('complementary', { name: '快捷工具坞与系统设置' });
    expect(aside.style.left).toBe('120px');
    expect(aside.style.top).toBe('240px');
  });

  it('双击母按钮清空保存并重置回右下角', () => {
    localStorage.setItem('taixuan_speed_dial_position_v1', JSON.stringify({ x: 300, y: 400 }));
    const onToast = vi.fn();
    render(<FanSpeedDial onToast={onToast} />);
    const aside = screen.getByRole('complementary', { name: '快捷工具坞与系统设置' });
    expect(aside.style.left).toBe('300px');

    const mainBtn = screen.getByRole('button', { name: '快捷工具坞与系统设置' });
    fireEvent.doubleClick(mainBtn);

    expect(aside.style.bottom).toBe('24px');
    expect(aside.style.right).toBe('24px');
    expect(localStorage.getItem('taixuan_speed_dial_position_v1')).toBeNull();
    expect(onToast).toHaveBeenCalledWith('快捷工具坞已重置回右下角');
  });
});
