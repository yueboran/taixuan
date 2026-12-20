/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 大文档流正文交叉引用 (Cross-Reference Mark) 扩展
 * 允许用户在正文中选择任意文字，添加指向指定【图】、【表】、【公式】的智能跳转锚点。
 */

import { Mark, mergeAttributes } from '@tiptap/core';
import type { DocBlockItem } from './docBlockRegistry';

export const CrossReferenceMark = Mark.create({
  name: 'crossReference',

  addAttributes() {
    return {
      refId: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-cross-ref-id') || '',
        renderHTML: (attributes) => ({
          'data-cross-ref-id': attributes.refId,
        }),
      },
      refType: {
        default: 'image',
        parseHTML: (element) => element.getAttribute('data-cross-ref-type') || 'image',
        renderHTML: (attributes) => ({
          'data-cross-ref-type': attributes.refType,
        }),
      },
      refLabel: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-cross-ref-label') || '',
        renderHTML: (attributes) => ({
          'data-cross-ref-label': attributes.refLabel,
        }),
      },
      autoSync: {
        default: true,
        parseHTML: (element) => element.getAttribute('data-cross-ref-auto-sync') !== 'false',
        renderHTML: (attributes) => ({
          'data-cross-ref-auto-sync': attributes.autoSync !== false ? 'true' : 'false',
        }),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-cross-ref-id]',
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        class:
          'doc-cross-ref inline-flex items-center gap-0.5 px-1.5 py-0.5 mx-0.5 rounded-md bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#0131CD] font-semibold border border-[#C9C5FF]/80 cursor-pointer transition-all hover:scale-[1.02] active:scale-95 shadow-2xs select-text',
      }),
      0,
    ];
  },
});

/**
 * 自动同步并更新文档中所有交叉引用 (Cross-Reference) 节点的名称和序号
 * 1. 当用户修改了被引用图片、表格、公式的名称 (caption) 时，正文引用文字自动同步
 * 2. 当图表序号发生变动 (如在前方新增或删除图片) 时，正文引用序号自动同步
 * 3. 采用从后往前逆序替换，并以 transaction meta 隔离更新，绝不造成死循环或污染撤销历史
 */
export function syncCrossReferencesInDoc(editor: any, docItems: DocBlockItem[]): boolean {
  if (!editor || !editor.state || !editor.state.doc || !docItems || docItems.length === 0) {
    return false;
  }

  const { tr, doc } = editor.state;
  let hasChanges = false;

  // 建立快速索引：优先按 ID 精准索引
  const itemMap = new Map<string, DocBlockItem>();
  docItems.forEach((item) => {
    if (item.id) itemMap.set(item.id, item);
  });

  interface TextUpdate {
    from: number;
    to: number;
    newText: string;
    marks: any[];
  }
  const updates: TextUpdate[] = [];

  doc.descendants((node: any, pos: number) => {
    if (node.isText && node.marks) {
      const crossRefMark = node.marks.find((m: any) => m.type.name === 'crossReference');
      if (crossRefMark) {
        const refId = crossRefMark.attrs.refId;
        const refType = crossRefMark.attrs.refType || 'image';

        // 1. 查找目标引用项
        let target = itemMap.get(refId);
        // 若未直接通过 refId 命中，但在单项场景下安全对齐
        if (!target) {
          const sameTypeItems = docItems.filter((i) => i.type === refType);
          if (sameTypeItems.length === 1) {
            target = sameTypeItems[0];
          }
        }

        if (target) {
          const expectedLabel = target.numberLabel; // 如 "图 1"
          const expectedText = target.caption ? `${expectedLabel} (${target.caption})` : expectedLabel;
          const currentText = node.text || '';
          const currentLabel = crossRefMark.attrs.refLabel;
          const autoSync = crossRefMark.attrs.autoSync !== false;

          // 标准交叉引用格式匹配正则 (如 "图 1", "图 1 (xxx)", "表 2 (yyy)", "式 3")
          const isStandardFormat = /^(图|表|式)\s*\d+(\s*\(.*\))?$/.test(currentText.trim());

          // 判定是否需要自动同步：标记了 autoSync，或者文本符合标准交叉引用格式
          if (autoSync || isStandardFormat) {
            if (currentText !== expectedText || currentLabel !== expectedLabel || crossRefMark.attrs.refId !== target.id) {
              const newAttrs = {
                ...crossRefMark.attrs,
                refId: target.id,
                refLabel: expectedLabel,
                refType: target.type,
                autoSync: true,
              };

              const otherMarks = node.marks.filter((m: any) => m.type.name !== 'crossReference');
              const newMarks = [...otherMarks, crossRefMark.type.create(newAttrs)];

              updates.push({
                from: pos,
                to: pos + node.nodeSize,
                newText: expectedText,
                marks: newMarks,
              });
            }
          }
        }
      }
    }
  });

  if (updates.length > 0) {
    // 从后往前替换，避免偏移量漂移
    updates.sort((a, b) => b.from - a.from);

    for (const u of updates) {
      tr.replaceWith(u.from, u.to, editor.schema.text(u.newText, u.marks));
      hasChanges = true;
    }

    if (hasChanges) {
      // 携带 isCrossReferenceSync meta 标识，防止循环触发 onUpdate，且不污染撤销栈
      tr.setMeta('isCrossReferenceSync', true);
      tr.setMeta('addToHistory', false);
      editor.view.dispatch(tr);
      return true;
    }
  }

  return false;
}

/**
 * 平滑滚动并高亮脉冲定位到目标被引用元素
 */
export function navigateToCrossReferenceTarget(targetId: string) {
  if (!targetId) return;

  const targetEl = document.querySelector(
    `[data-block-ref-id="${targetId}"], [data-node-id="${targetId}"]`
  ) as HTMLElement | null;

  if (targetEl) {
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });

    // 添加高亮光晕脉冲动画
    targetEl.classList.add(
      'ring-4',
      'ring-[#0131CD]',
      'ring-offset-4',
      'transition-all',
      'duration-500',
      'shadow-xl'
    );

    setTimeout(() => {
      targetEl.classList.remove(
        'ring-4',
        'ring-[#0131CD]',
        'ring-offset-4',
        'shadow-xl'
      );
    }, 1800);
  }
}
