/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 大文档流内部图、表、公式自动编号与交叉引用注册中心
 * 负责集中统计当前文档中所有图片、表格、公式的出现次序与序号，
 * 并向所有 NodeView 与正文交叉引用提供实时、响应式的编号支持。
 */

import React, { createContext, useContext, useMemo } from 'react';

export interface DocBlockItem {
  id: string;
  type: 'image' | 'table' | 'math';
  index: number;         // 1-based: 1, 2, 3...
  numberLabel: string;   // '图 1', '表 1', '式 1'
  caption: string;       // 题注/名称
  latex?: string;        // 若为公式
  src?: string;          // 若为图片
}

export interface DocBlockRegistryContextValue {
  items: DocBlockItem[];
  images: DocBlockItem[];
  tables: DocBlockItem[];
  maths: DocBlockItem[];
  getItem: (id: string, type?: 'image' | 'table' | 'math') => DocBlockItem | undefined;
  getItemNumber: (id?: string | null, type?: 'image' | 'table' | 'math', fallbackKey?: string) => number;
}

export const DocBlockRegistryContext = createContext<DocBlockRegistryContextValue>({
  items: [],
  images: [],
  tables: [],
  maths: [],
  getItem: () => undefined,
  getItemNumber: () => 1,
});

export const useDocBlockRegistry = () => useContext(DocBlockRegistryContext);

/**
 * 从 TipTap ProseMirror doc 遍历解析所有可引用的块级原子节点
 */
export function extractDocBlockItems(editor: any): DocBlockItem[] {
  if (!editor || !editor.state || !editor.state.doc) return [];

  const items: DocBlockItem[] = [];
  let imgCount = 0;
  let tblCount = 0;
  let mathCount = 0;

  editor.state.doc.descendants((node: any, pos: number) => {
    if (node.type.name === 'imageBlock') {
      imgCount++;
      const id = node.attrs.id || `img-${pos}`;
      items.push({
        id,
        type: 'image',
        index: imgCount,
        numberLabel: `图 ${imgCount}`,
        caption: node.attrs.caption || '',
        src: node.attrs.src || '',
      });
    } else if (node.type.name === 'tableBlock') {
      tblCount++;
      const id = node.attrs.id || `tbl-${pos}`;
      items.push({
        id,
        type: 'table',
        index: tblCount,
        numberLabel: `表 ${tblCount}`,
        caption: node.attrs.caption || '',
      });
    } else if (node.type.name === 'mathBlock') {
      mathCount++;
      const id = node.attrs.id || `math-${pos}`;
      items.push({
        id,
        type: 'math',
        index: mathCount,
        numberLabel: `式 ${mathCount}`,
        caption: node.attrs.caption || '',
        latex: node.attrs.latex || '',
      });
    }
  });

  return items;
}
