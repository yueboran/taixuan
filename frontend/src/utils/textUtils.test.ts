import { describe, it, expect } from 'vitest';
import { extractCleanText, countWords, countBlocksWords } from './textUtils';

describe('textUtils 字数统计工具测试', () => {
  it('正确剔除 HTML 标签与空白', () => {
    const html = '<p>你好，世界！</p><p>这是第二段。</p>';
    expect(countWords(html)).toBe(12);
  });

  it('彻底剔除图片 Base64 编码，不计入字数', () => {
    const fakeBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const html = `
      <p>管理口通常会印有“MGMT”、“iDRAC”、“iLO”或扳手/齿轮图标，配置管理网IP如10.16.30.x</p>
      <div data-node-type="image-block" data-src="data:image/jpeg;base64,${fakeBase64}" data-caption="测试图片.jpg"></div>
      <p>局域网就需要连接到交换机，通过VPN连接。</p>
    `;
    const count = countWords(html);
    // 文本部分约 80-90 字，绝不会包含 base64 的几百上千字符
    expect(count).toBeLessThan(150);
    expect(count).toBeGreaterThan(60);
  });

  it('对 blocks 列表能过滤纯图片块的 base64 内容', () => {
    const blocks = [
      { type: 'paragraph', content: '<p>第一段文字共九个字</p>' },
      { type: 'image', content: 'data:image/png;base64,AAAAABBBBCCCC', caption: '机房服务器连线' },
      { type: 'paragraph', content: '<p>第二段文字</p>' },
    ];
    // "第一段文字共九个字"(9) + "机房服务器连线"(7) + "第二段文字"(5) = 21
    expect(countBlocksWords(blocks)).toBe(21);
  });
});
