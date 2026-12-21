// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildMarkdownBundle, exportToMarkdown, exportToPdf } from './exportHelpers';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

const content = '<p style="text-indent: 2em"><span style="color: rgba(8, 15, 53, 0.86); font-family: SimSun;">正文</span></p><ol><li><p>第一项</p></li></ol>';

describe('富文本格式导出', () => {
  it('Markdown 中保留字体、首行缩进和有序列表的 HTML，并打包为 zip', () => {
    let zipBytes = new Uint8Array();
    let downloadName = '';
    vi.stubGlobal('Blob', class {
      constructor(parts: ArrayBuffer[]) {
        zipBytes = new Uint8Array(parts[0]);
      }
    });
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:export', revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloadName = this.download;
    });
    exportToMarkdown({ title: '文档', blocks: [{ id: 'p', type: 'paragraph', content }] });
    expect(downloadName).toBe('文档.zip');
    expect(zipBytes[0]).toBe(0x50); // 'P'
    expect(zipBytes[1]).toBe(0x4b); // 'K'
    expect(new TextDecoder().decode(zipBytes)).toContain(content);
  });

  it('Markdown 导出提取所有 base64 图片为 assets 独立文件且正文不再含 base64', () => {
    const samplePngDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const bundle = buildMarkdownBundle({
      title: '带图笔记',
      blocks: [
        { id: 'img1', type: 'image', content: samplePngDataUrl, meta: { caption: '架构图' } },
        { id: 'p1', type: 'paragraph', content: `<p>参考下图：<img src="${samplePngDataUrl}" alt="内嵌图" /></p>` },
      ],
      attachments: [
        { id: 'att1', name: '附加说明.txt', type: 'file', url: 'data:text/plain;base64,aGVsbG8=' },
      ],
    });

    expect(bundle.markdown).not.toContain('data:image/');
    expect(bundle.markdown).not.toContain('base64');
    expect(bundle.markdown).toContain('![架构图](./assets/image-1.png)');
    expect(bundle.markdown).toContain('![内嵌图](./assets/image-1.png)');
    expect(bundle.markdown).toContain('[附加说明.txt](./assets/附加说明.txt)');
    expect(bundle.entries.map((e) => e.name)).toEqual([
      '带图笔记.md',
      'assets/image-1.png',
      'assets/附加说明.txt',
    ]);
  });

  it('PDF 使用合法的块级容器承载缩进段落和编号列表', () => {
    vi.useFakeTimers();
    const printDocument = document.implementation.createHTMLDocument('打印');
    vi.spyOn(HTMLIFrameElement.prototype, 'contentWindow', 'get').mockReturnValue({
      document: printDocument, focus: vi.fn(), print: vi.fn(),
    } as unknown as Window);
    exportToPdf({ title: '文档', blocks: [{ id: 'p', type: 'paragraph', content }] });
    expect(printDocument.querySelector('ol')?.parentElement?.tagName).toBe('DIV');
    expect(printDocument.querySelector('span')?.style.fontFamily).toBe('SimSun');
    expect(printDocument.querySelector<HTMLParagraphElement>('p[style]')?.style.textIndent).toBe('2em');
  });
});
