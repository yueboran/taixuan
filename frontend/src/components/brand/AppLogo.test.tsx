// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { AppLogo } from './AppLogo';

afterEach(() => {
  cleanup();
});

describe('AppLogo 品牌标识组件', () => {
  it('默认渲染系统统一浅色天青蔚蓝流体 (taixuan-mark-light.svg) 款式 Logo', () => {
    render(<AppLogo />);
    const img = screen.getByRole('img', { name: '太玄' });
    expect(img).toBeDefined();
    expect(img.getAttribute('src')).toBe('/logos/taixuan-mark-light.svg');
    expect(img.getAttribute('width')).toBe('26');
    expect(img.getAttribute('height')).toBe('26');
  });

  it('支持切换曜岩流钛 (titanium) 与极光玄天 (aurora) 款式', () => {
    const { rerender } = render(<AppLogo variant="titanium" size={32} />);
    let img = screen.getByRole('img', { name: '太玄' });
    expect(img.getAttribute('src')).toBe('/logos/taixuan-titanium.svg');
    expect(img.getAttribute('width')).toBe('32');

    rerender(<AppLogo variant="aurora" size={40} />);
    img = screen.getByRole('img', { name: '太玄' });
    expect(img.getAttribute('src')).toBe('/logos/taixuan-aurora.svg');
    expect(img.getAttribute('width')).toBe('40');
  });
});
