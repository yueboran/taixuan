// @vitest-environment jsdom
import { Editor } from '@tiptap/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createParagraphExtensions, normalizeParagraphContent } from './paragraphFormatting';

let editor: Editor;
afterEach(() => editor?.destroy());
function create(content: string) {
  editor = new Editor({ extensions: createParagraphExtensions(), content });
  return editor;
}

describe('正文选区排版', () => {
  it('字体只作用于选区，并保留已有加粗和未选中文字', () => {
    create('<p><strong>第一段</strong>未选择</p>');
    editor.commands.setTextSelection({ from: 1, to: 4 });
    editor.commands.setFontFamily('SimSun');
    const html = document.createElement('div');
    html.innerHTML = editor.getHTML();
    expect(html.querySelector('span')?.style.fontFamily).toBe('SimSun');
    expect(html.querySelector('strong')?.textContent).toBe('第一段');
    expect(html.querySelector('span')?.textContent).not.toContain('未选择');
    editor.commands.unsetFontFamily();
    expect(editor.getHTML()).not.toContain('font-family');
    expect(editor.getHTML()).toContain('<strong>');
  });

  it('只缩进选中的多个段落，并可取消缩进', () => {
    create('<p>第一段</p><p>第二段</p><p>第三段</p>');
    editor.commands.setTextSelection({ from: 1, to: 9 });
    editor.commands.updateAttributes('paragraph', { firstLineIndent: '2em' });
    expect(editor.state.doc.child(0).attrs.firstLineIndent).toBe('2em');
    expect(editor.state.doc.child(1).attrs.firstLineIndent).toBe('2em');
    expect(editor.state.doc.child(2).attrs.firstLineIndent).toBeNull();
    expect(editor.isActive('paragraph', { firstLineIndent: '2em' })).toBe(true);
    editor.commands.resetAttributes('paragraph', 'firstLineIndent');
    expect(editor.getHTML()).not.toContain('text-indent');
  });

  it('将多段文字变为有序列表，并可切换回普通段落', () => {
    create('<p>第一项</p><p>第二项</p>');
    editor.commands.selectAll();
    editor.commands.toggleOrderedList();
    const html = document.createElement('div');
    html.innerHTML = editor.getHTML();
    expect(html.querySelectorAll('ol > li')).toHaveLength(2);
    expect(html.textContent).toBe('第一项第二项');
    expect(editor.isActive('orderedList')).toBe(true);
    editor.commands.toggleOrderedList();
    expect(editor.getHTML()).not.toContain('<ol');
  });

  it('保存再打开时保留字体、缩进和编号，不重复包裹段落', () => {
    const content = '<ol start="3"><li><p style="text-indent: 2em"><span style="font-family: SimSun">正文</span></p></li></ol>';
    expect(normalizeParagraphContent(content)).toBe(content);
    create(normalizeParagraphContent(content));
    const html = editor.getHTML();
    editor.destroy();
    create(normalizeParagraphContent(html));
    expect(editor.getHTML()).toContain('text-indent: 2em');
    expect(editor.getHTML()).toContain('font-family: SimSun');
    expect(editor.getHTML()).toContain('start="3"');
    expect(normalizeParagraphContent('第一行\n第二行')).toBe('<p>第一行</p><p>第二行</p>');
  });
});
