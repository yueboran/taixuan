import { Extension } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';
import { Underline } from '@tiptap/extension-underline';
import { Highlight } from '@tiptap/extension-highlight';
import { Color } from '@tiptap/extension-color';
import { FontFamily, TextStyle } from '@tiptap/extension-text-style';
import Link from '@tiptap/extension-link';

export const BODY_FONT_OPTIONS = [
  { label: '默认字体 (Times New Roman + 微软雅黑)', value: '' },
  { label: '微软雅黑', value: 'Microsoft YaHei' },
  { label: 'Times New Roman', value: 'Times New Roman' },
  { label: '宋体', value: 'SimSun' },
  { label: '黑体', value: 'SimHei' },
  { label: '楷体', value: 'KaiTi' },
  { label: '仿宋', value: 'FangSong' },
  { label: 'Arial', value: 'Arial' },
  { label: 'Georgia', value: 'Georgia' },
];

const FirstLineIndent = Extension.create({
  name: 'firstLineIndent',
  addGlobalAttributes() {
    return [{
      types: ['paragraph'],
      attributes: {
        firstLineIndent: {
          default: null,
          parseHTML: element => element.style.textIndent === '2em' ? '2em' : null,
          renderHTML: attributes => attributes.firstLineIndent === '2em'
            ? { style: 'text-indent: 2em' } : {},
        },
      },
    }];
  },
});

export function createParagraphExtensions() {
  return [
    StarterKit.configure({
      heading: false,
      underline: false,
      trailingNode: false,
      bulletList: {
        keepMarks: true,
        HTMLAttributes: {
          class: 'bullet-list list-disc list-outside pl-6 my-2 space-y-1',
        },
      },
      orderedList: {
        keepMarks: true,
        HTMLAttributes: {
          class: 'ordered-list list-decimal list-outside pl-6 my-2 space-y-1',
        },
      },
      listItem: {
        HTMLAttributes: {
          class: 'leading-relaxed',
        },
      },
      codeBlock: false,
    }),
    Underline,
    Highlight.configure({ multicolor: true }),
    Color,
    TextStyle,
    FontFamily,
    FirstLineIndent,
    Link.configure({
      autolink: true,
      openOnClick: false,
      linkOnPaste: true,
      defaultProtocol: 'https',
      HTMLAttributes: {
        class: 'doc-smart-link',
        target: '_blank',
        rel: 'noopener noreferrer',
      },
    }),
  ];
}

export function normalizeParagraphContent(content: string): string {
  if (!content) return '<p></p>';
  if (/<(?:p|div|ol|ul|blockquote)(?:\s|>)/i.test(content)) return content;
  return content.split('\n').map(line => `<p>${line || '<br>'}</p>`).join('');
}
