// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UniversalTreeSidebar } from './UniversalTreeSidebar';

afterEach(cleanup);
function setup() {
  const onReorderItem = vi.fn();
  const onReorderFolder = vi.fn();
  const onMoveItemToFolder = vi.fn();
  render(<UniversalTreeSidebar
    items={[{ id: 'a', title: '笔记 A', folderId: 'f1' }, { id: 'b', title: '笔记 B', folderId: 'f1' }]}
    folders={[{ id: 'f1', name: '目录一', createdAt: 1 }, { id: 'f2', name: '目录二', createdAt: 2 }]}
    onCreateFolder={vi.fn()} onRenameFolder={vi.fn()} onDeleteFolder={vi.fn()}
    onToggleFolderExpand={vi.fn()} onMoveItemToFolder={onMoveItemToFolder}
    onReorderItem={onReorderItem} onReorderFolder={onReorderFolder}
  />);
  const dataTransfer = { setData: vi.fn(), effectAllowed: 'move' };
  return { onReorderItem, onReorderFolder, onMoveItemToFolder, dataTransfer };
}

describe('目录树原生拖拽', () => {
  it('将笔记拖到同目录笔记上执行排序', () => {
    const { onReorderItem, dataTransfer } = setup();
    const source = screen.getByText('笔记 A').closest('[draggable]')!;
    const target = screen.getByText('笔记 B').closest('[draggable]')!;
    fireEvent.dragStart(source, { dataTransfer });
    fireEvent.dragOver(target, { clientY: 0 });
    fireEvent.drop(target, { dataTransfer });
    expect(onReorderItem).toHaveBeenCalledWith('a', 'b', 'before');
  });

  it('支持根目录同级排序', () => {
    const { onReorderFolder, dataTransfer } = setup();
    const source = screen.getByText('目录二').closest('.tree-folder-row')!;
    const target = screen.getByText('目录一').closest('.tree-folder-row')!;
    fireEvent.dragStart(source, { dataTransfer });
    fireEvent.dragOver(target, { clientY: 0 });
    fireEvent.drop(target, { dataTransfer });
    expect(onReorderFolder).toHaveBeenCalledWith('f2', 'f1', 'before');
  });

  it('拖到目标笔记的下半部分时排到目标之后', () => {
    const { onReorderItem, dataTransfer } = setup();
    const target = screen.getByText('笔记 B').closest('[draggable]')!;
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue({ top: 0, height: 100 } as DOMRect);
    fireEvent.dragStart(screen.getByText('笔记 A').closest('[draggable]')!, { dataTransfer });
    fireEvent(target, new MouseEvent('dragover', { bubbles: true, clientY: 90 }));
    fireEvent.drop(target, { dataTransfer });
    expect(onReorderItem).toHaveBeenCalledWith('a', 'b', 'after');
  });

  it('保留将笔记拖入其他文件夹的归档行为', () => {
    const { onMoveItemToFolder, onReorderItem, dataTransfer } = setup();
    fireEvent.dragStart(screen.getByText('笔记 A').closest('[draggable]')!, { dataTransfer });
    fireEvent.drop(screen.getByText('目录二').closest('.tree-folder-row')!, { dataTransfer });
    expect(onMoveItemToFolder).toHaveBeenCalledWith('a', 'f2');
    expect(onReorderItem).not.toHaveBeenCalled();
  });

  it('支持从更多菜单将文档移动至其他知识空间的未归档', () => {
    const onMoveItemToSpace = vi.fn();
    render(
      <UniversalTreeSidebar
        items={[{ id: 'doc-1', title: '跨空间文档', folderId: 'folder-a' }]}
        folders={[{ id: 'folder-a', name: '目录A', createdAt: 1, isExpanded: true }]}
        onCreateFolder={vi.fn()}
        onRenameFolder={vi.fn()}
        onDeleteFolder={vi.fn()}
        onToggleFolderExpand={vi.fn()}
        onMoveItemToFolder={vi.fn()}
        otherSpaces={[
          { id: 'kb-collect', name: '知识收集与剪藏' },
          { id: 'kb-notes', name: '灵感空间' },
        ]}
        onMoveItemToSpace={onMoveItemToSpace}
      />
    );

    fireEvent.click(screen.getAllByTitle('更多操作')[0]);
    fireEvent.click(screen.getByText('移动至其他空间...'));
    fireEvent.click(screen.getByTitle('移至「知识收集与剪藏」的未归档'));

    expect(onMoveItemToSpace).toHaveBeenCalledWith('doc-1', 'kb-collect');
  });
});
