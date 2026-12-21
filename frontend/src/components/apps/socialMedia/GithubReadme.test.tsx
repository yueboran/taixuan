// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { GithubReadme, renderGithubReadme } from './GithubReadme';
afterEach(cleanup);
const source = 'https://raw.githubusercontent.com/test/repo/refs/heads/main/docs/README.md';
const fileUrl = 'https://github.com/test/repo/blob/main/docs/README.md';
it('renders Markdown and inline HTML with correctly based image and document paths', () => {
  render(<GithubReadme source={source} fileUrl={fileUrl} content={'<div align="center">\n\n# 标题\n\n<img src="./assets/封面.png" alt="封面" width="100%">\n\n</div>\n\n![配图](../images/demo.png)\n\n[说明](guide.md)\n\n|功能|状态|\n|---|---|\n|图片|可用|\n\n```js\nconst a = 1;\n```'} />);
  expect(screen.getByRole('heading', { name: '标题' })).toBeTruthy();
  expect((screen.getByAltText('封面') as HTMLImageElement).src).toBe('https://raw.githubusercontent.com/test/repo/refs/heads/main/docs/assets/%E5%B0%81%E9%9D%A2.png');
  expect((screen.getByAltText('配图') as HTMLImageElement).src).toBe('https://raw.githubusercontent.com/test/repo/refs/heads/main/images/demo.png');
  expect(screen.getByRole('link', { name: '说明' }).getAttribute('href')).toBe('https://github.com/test/repo/blob/main/docs/guide.md');
  expect(screen.getByRole('table')).toBeTruthy();
  expect(screen.getByText('const a = 1;').tagName).toBe('CODE');
});
it('strips scripts, event handlers and unsafe URLs while retaining HTTPS image resources', () => {
  const html = renderGithubReadme('<script>alert(1)</script><img src="x.png" onerror="alert(1)"><iframe src="https://example.com"></iframe><a href="javascript:alert(1)">坏链接</a><img src="https://img.shields.io/badge/a-b-green.svg">', source, fileUrl);
  expect(html).not.toContain('<script'); expect(html).not.toContain('onerror'); expect(html).not.toContain('<iframe'); expect(html).not.toContain('javascript:');
  expect(html).toContain('https://img.shields.io/badge/a-b-green.svg');
});
it('converts GitHub blob images to raw files and keeps local fragment navigation local', () => {
  const html = renderGithubReadme('# 安装步骤\n\n[安装](#安装步骤)\n\n![示例](https://github.com/test/repo/blob/dev/a.png)', source, fileUrl);
  expect(html).toContain('data-readme-anchor="安装步骤"');
  expect(html).toContain('href="#' + encodeURIComponent('安装步骤') + '"');
  expect(html).toContain('https://github.com/test/repo/raw/dev/a.png');
});
it('visible-text fallback remains text instead of inventing formatting', () => {
  const view = render(<GithubReadme source={source} content="# 纯文本" plainText />);
  expect(view.container.querySelector('h1')).toBeNull(); expect(screen.getByText('# 纯文本')).toBeTruthy();
});
