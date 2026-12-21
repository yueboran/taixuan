// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PersonalKnowledgeBaseView } from './PersonalKnowledgeBaseView';
import { KB_LIST_STORAGE_KEY } from '../../hooks/useKnowledgeBase';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('太玄手记知识库管理', () => {
  it('创建表单没有徽标字段，仍可选择图标并创建知识库', () => {
    render(<PersonalKnowledgeBaseView />);
    fireEvent.click(screen.getByRole('button', { name: '创建知识库' }));
    const modal = screen.getByText('创建新知识库').closest('.notebook-library-dialog')!;
    expect(within(modal as HTMLElement).queryByText('简短徽标标签 (选填)')).toBeNull();
    fireEvent.change(within(modal as HTMLElement).getByPlaceholderText('例如：技术架构设计、产品灵感、读书心得...'), { target: { value: '架构研究' } });
    fireEvent.click(within(modal as HTMLElement).getByRole('button', { name: '技术架构' }));
    fireEvent.click(within(modal as HTMLElement).getByRole('button', { name: '立即创建' }));
    const created = JSON.parse(localStorage.getItem(KB_LIST_STORAGE_KEY)!).find((kb: { name: string }) => kb.name === '架构研究');
    expect(created.iconName).toBe('Code2');
    expect(created.badge).toBeUndefined();
    expect(screen.queryByText('创建新知识库')).toBeNull();
  });

  it('历史置顶笔记不再显示置顶标识或按钮，编辑表单也不提供徽标', () => {
    render(<PersonalKnowledgeBaseView />);
    expect(screen.queryByText('置顶')).toBeNull();
    expect(screen.queryByTitle('取消置顶')).toBeNull();
    expect(screen.queryByTitle('设为置顶')).toBeNull();
    expect(screen.getByRole('button', { name: 'AI 可视化生成' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'AI 复盘' })).toBeNull();
    expect(screen.queryByTitle('上传图文附件')).toBeNull();
    fireEvent.click(screen.getAllByTitle('知识库操作')[0]);
    fireEvent.click(screen.getByRole('button', { name: '编辑知识库' }));
    expect(screen.queryByText('简短徽标标签 (选填)')).toBeNull();
    expect(screen.getByText('编辑知识库 · 工作复盘与日志')).toBeDefined();
  });
});
