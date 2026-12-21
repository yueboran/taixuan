// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useKnowledgeBaseData } from './useKnowledgeBase';

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('starmap_kb_docs_test', JSON.stringify([
    { id: 'a', title: '笔记 A', folderId: 'f1' },
    { id: 'other', title: '其他目录', folderId: 'f2' },
    { id: 'b', title: '笔记 B', folderId: 'f1' },
    { id: 'c', title: '笔记 C', folderId: 'f1' },
  ]));
  localStorage.setItem('starmap_kb_folders_test', JSON.stringify([
    { id: 'f1', name: '目录一', parentId: null },
    { id: 'child', name: '子目录', parentId: 'f1' },
    { id: 'f2', name: '目录二', parentId: null },
  ]));
});
afterEach(cleanup);

describe('知识库同级排序', () => {
  it('将笔记移到同级目标之后并在重新加载后保留顺序', () => {
    const first = renderHook(() => useKnowledgeBaseData('test'));
    act(() => first.result.current.reorderDocs('a', 'c', 'after'));
    expect(first.result.current.docs.filter(d => d.folderId === 'f1').map(d => d.id)).toEqual(['b', 'c', 'a']);
    expect(first.result.current.docs.find(d => d.id === 'other')?.folderId).toBe('f2');
    first.unmount();
    const second = renderHook(() => useKnowledgeBaseData('test'));
    expect(second.result.current.docs.filter(d => d.folderId === 'f1').map(d => d.id)).toEqual(['b', 'c', 'a']);
  });

  it('只重排同级文件夹，保留子目录关系并持久化', () => {
    const { result } = renderHook(() => useKnowledgeBaseData('test'));
    act(() => result.current.reorderFolders('f2', 'f1', 'before'));
    expect(result.current.folders.filter(f => !f.parentId).map(f => f.id)).toEqual(['f2', 'f1']);
    expect(result.current.folders.find(f => f.id === 'child')?.parentId).toBe('f1');
    expect(JSON.parse(localStorage.getItem('starmap_kb_folders_test')!).map((f: { id: string }) => f.id)).toEqual(['f2', 'f1', 'child']);
  });

  it('忽略跨层级、自身或不存在的排序目标', () => {
    const { result } = renderHook(() => useKnowledgeBaseData('test'));
    const docs = result.current.docs;
    const folders = result.current.folders;
    act(() => {
      result.current.reorderDocs('a', 'other', 'before');
      result.current.reorderDocs('a', 'a', 'after');
      result.current.reorderDocs('missing', 'b', 'before');
      result.current.reorderFolders('child', 'f2', 'before');
    });
    expect(result.current.docs).toEqual(docs);
    expect(result.current.folders).toEqual(folders);
  });
});

describe('笔记记忆与默认打开', () => {
  it('记忆上次点击选中的笔记，再次进入时默认打开该笔记', () => {
    const first = renderHook(() => useKnowledgeBaseData('test'));
    act(() => first.result.current.setActiveDocId('b'));
    expect(first.result.current.activeDocId).toBe('b');
    expect(localStorage.getItem('taixuan_last_active_doc_test')).toBe('b');
    first.unmount();

    // 模拟用户再次进入页面，重新挂载 Hook
    const second = renderHook(() => useKnowledgeBaseData('test'));
    expect(second.result.current.activeDocId).toBe('b');
  });

  it('支持将文档移动到另一个知识空间的未归档中', async () => {
    localStorage.setItem(
      'starmap_kb_docs_kb-source',
      JSON.stringify([
        {
          id: 'doc-move-1',
          kbId: 'kb-source',
          title: '待跨空间迁移文档',
          content: '正文内容',
          date: '2026-12-10',
          tags: [],
          folderId: 'folder-1',
          createdAt: 1,
          updatedAt: 1,
        },
      ])
    );
    localStorage.setItem('starmap_kb_docs_kb-target', JSON.stringify([]));

    const { result } = renderHook(() => useKnowledgeBaseData('kb-source'));
    let moved = false;
    await act(async () => {
      moved = await result.current.moveDocToKnowledgeBase('doc-move-1', 'kb-target');
    });

    expect(moved).toBe(true);
    expect(result.current.docs.some((d) => d.id === 'doc-move-1')).toBe(false);

    const targetDocs = JSON.parse(localStorage.getItem('starmap_kb_docs_kb-target') || '[]');
    expect(targetDocs).toHaveLength(1);
    expect(targetDocs[0]).toMatchObject({
      id: 'doc-move-1',
      kbId: 'kb-target',
      folderId: null,
      title: '待跨空间迁移文档',
    });
  });
});
