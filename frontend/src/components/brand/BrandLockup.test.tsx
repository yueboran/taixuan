// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { BrandLockup } from './BrandLockup';

afterEach(() => {
  cleanup();
});

describe('BrandLockup 品牌标准横版组合标组件', () => {
  it('默认渲染纯粹单行大字极简版组合标 (taixuan-nav-single-line.svg)', () => {
    render(<BrandLockup />);
    const img = screen.getByRole('img', { name: '太玄 TAIXUAN' });
    expect(img).toBeDefined();
    expect(img.getAttribute('src')).toBe('/logos/taixuan-nav-single-line.svg');
    expect(img.getAttribute('style')).toContain('height: 40px');
  });

  it('支持切换双行透明版 (variant="transparent")', () => {
    render(<BrandLockup variant="transparent" height={38} title="双行版组合标" />);
    const img = screen.getByRole('img', { name: '双行版组合标' });
    expect(img.getAttribute('src')).toBe('/logos/taixuan-lockup-light.svg');
  });

  it('支持切换独立卡片形态 (variant="card")', () => {
    render(<BrandLockup variant="card" height={38} title="卡片版组合标" />);
    const img = screen.getByRole('img', { name: '卡片版组合标' });
    expect(img.getAttribute('src')).toBe('/logos/taixuan-combo-refined-light.svg');
  });

  it('支持切换暗夜模式组合标 (taixuan-combo-refined-dark.svg) 与自定义高度', () => {
    render(<BrandLockup theme="dark" height={48} title="暗夜组合标" />);
    const img = screen.getByRole('img', { name: '暗夜组合标' });
    expect(img.getAttribute('src')).toBe('/logos/taixuan-combo-refined-dark.svg');
    expect(img.getAttribute('style')).toContain('height: 48px');
  });
});
