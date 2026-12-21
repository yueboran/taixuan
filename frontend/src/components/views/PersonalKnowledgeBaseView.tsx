/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 藏知核心中枢视图组件 (PersonalKnowledgeBaseView)
 * 1. 取消工作日记、知识收集等固定硬编码分类，完全由用户按需「创建知识库」与自由组织
 * 2. 顶部集成知识库动态 Tab 列表与「+ 创建知识库」一键入口，支持重命名与管理
 * 3. 内部全幅复用 InternalEditorManager 通用编辑管理器（双栏多级目录树 + 卡片块级工作台）
 */

import React, { useState, useMemo } from 'react';
import {
  PenLine,
  BookOpen,
  BookmarkPlus,
  Sparkles,
  Brain,
  Code2,
  Layers,
  Scroll,
  TrendingUp,
  FolderTree,
  Lightbulb,
  Compass,
  FileText,
  Plus,
  MoreVertical,
  Edit2,
  Trash2,
  Folder,
} from 'lucide-react';
import {
  useKnowledgeBaseManager,
  type KnowledgeBase,
} from '../../hooks/useKnowledgeBase';
import { InternalEditorManager } from '../knowledge/InternalEditorManager';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import '../../styles/notebook-theme.css';
import '../../styles/notebook-layout.css';

// 可选的知识库图标配置集
export const SELECTABLE_KB_ICONS = [
  { key: 'PenLine', label: '工作笔录', icon: PenLine },
  { key: 'BookOpen', label: '经典知识', icon: BookOpen },
  { key: 'BookmarkPlus', label: '深度剪藏', icon: BookmarkPlus },
  { key: 'Code2', label: '技术架构', icon: Code2 },
  { key: 'Brain', label: '心智认知', icon: Brain },
  { key: 'Sparkles', label: '灵感创意', icon: Sparkles },
  { key: 'TrendingUp', label: '商业研读', icon: TrendingUp },
  { key: 'Layers', label: '系统架构', icon: Layers },
  { key: 'FolderTree', label: '分类索引', icon: FolderTree },
  { key: 'Lightbulb', label: '顿悟心得', icon: Lightbulb },
  { key: 'Scroll', label: '人物传记', icon: Scroll },
  { key: 'Compass', label: '方向洞察', icon: Compass },
];

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  PenLine,
  BookOpen,
  BookmarkPlus,
  Code2,
  Brain,
  Sparkles,
  TrendingUp,
  Layers,
  FolderTree,
  Lightbulb,
  Scroll,
  Compass,
  FileText,
};

export type KnowledgeTabKey = string;

interface PersonalKnowledgeBaseViewProps {
  initialTab?: string;
  onTabChange?: (tab: string) => void;
}

export const PersonalKnowledgeBaseView: React.FC<PersonalKnowledgeBaseViewProps> = ({
  initialTab,
  onTabChange,
}) => {
  const {
    knowledgeBases,
    activeKbId,
    activeKb,
    selectKnowledgeBase,
    createKnowledgeBase,
    updateKnowledgeBase,
    deleteKnowledgeBase,
  } = useKnowledgeBaseManager();

  // 创建知识库模态框状态
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newKbName, setNewKbName] = useState('');
  const [newKbIcon, setNewKbIcon] = useState('BookOpen');
  const [newKbDesc, setNewKbDesc] = useState('');

  // 编辑知识库模态框状态
  const [editingKb, setEditingKb] = useState<KnowledgeBase | null>(null);
  const [editName, setEditName] = useState('');
  const [editIcon, setEditIcon] = useState('BookOpen');
  const [editDesc, setEditDesc] = useState('');

  // 删除知识库确认弹窗
  const [deletingKb, setDeletingKb] = useState<KnowledgeBase | null>(null);

  // 更多操作下拉菜单状态
  const [menuKbId, setMenuKbId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);

  // 监听窗口缩放与外部滚动，自动关闭下拉菜单
  React.useEffect(() => {
    const handleCloseMenu = () => {
      setMenuKbId(null);
      setMenuPosition(null);
    };
    if (menuKbId) {
      window.addEventListener('resize', handleCloseMenu);
      window.addEventListener('scroll', handleCloseMenu, true);
      return () => {
        window.removeEventListener('resize', handleCloseMenu);
        window.removeEventListener('scroll', handleCloseMenu, true);
      };
    }
  }, [menuKbId]);

  // 全局 Toast 提示
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 2500);
  };

  // 处理知识库选择
  const handleSelectKb = (kbId: string) => {
    selectKnowledgeBase(kbId);
    onTabChange?.(kbId);
  };

  // 打开创建知识库弹窗
  const handleOpenCreateModal = () => {
    setNewKbName('');
    setNewKbIcon('BookOpen');
    setNewKbDesc('');
    setIsCreateModalOpen(true);
  };

  // 提交创建知识库
  const handleConfirmCreate = () => {
    if (!newKbName.trim()) {
      showToast('请输入知识库名称');
      return;
    }
    const created = createKnowledgeBase({
      name: newKbName,
      iconName: newKbIcon,
      description: newKbDesc,
    });
    if (created) {
      setIsCreateModalOpen(false);
      showToast(`知识库「${created.name}」创建成功！`);
    }
  };

  // 打开编辑知识库弹窗
  const handleOpenEditModal = (kb: KnowledgeBase) => {
    setEditingKb(kb);
    setEditName(kb.name);
    setEditIcon(kb.iconName);
    setEditDesc(kb.description || '');
    setMenuKbId(null);
  };

  // 提交更新知识库
  const handleConfirmEdit = () => {
    if (!editingKb) return;
    if (!editName.trim()) {
      showToast('知识库名称不能为空');
      return;
    }
    updateKnowledgeBase(editingKb.id, {
      name: editName.trim(),
      iconName: editIcon,
      description: editDesc.trim(),
    });
    setEditingKb(null);
    showToast(`知识库「${editName.trim()}」已更新！`);
  };

  // 提交删除知识库
  const handleConfirmDelete = () => {
    if (!deletingKb) return;
    if (knowledgeBases.length <= 1) {
      showToast('至少保留一个知识库');
      setDeletingKb(null);
      return;
    }
    const name = deletingKb.name;
    deleteKnowledgeBase(deletingKb.id);
    setDeletingKb(null);
    setMenuKbId(null);
    showToast(`知识库「${name}」已删除`);
  };

  return (
    <div className="taixuan-notebook h-full flex flex-col overflow-hidden p-3.5 sm:p-4">
      {/* 全局 Toast 提示 */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-[#080F35]/90 text-white text-xs font-medium rounded-full shadow-lg backdrop-blur-sm flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 主体工作台：统一复用内部编辑管理器 InternalEditorManager（单行合并顶栏） */}
      <div className="flex-1 min-h-0 overflow-hidden relative">
        {activeKb && (
          <InternalEditorManager
            key={activeKb.id}
            knowledgeBase={activeKb}
            allKnowledgeBases={knowledgeBases}
            onSelectKnowledgeBase={handleSelectKb}
            onCreateKnowledgeBase={handleOpenCreateModal}
            onEditKnowledgeBase={handleOpenEditModal}
            onDeleteKnowledgeBase={(kb) => setDeletingKb(kb)}
            onToast={showToast}
          />
        )}
      </div>

      {/* 创建知识库模态框 */}
      {isCreateModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => setIsCreateModalOpen(false)}
          title="创建新知识库"
          maxWidth="max-w-2xl"
          className="notebook-library-dialog"
        >
          <div className="notebook-library-form">
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">
                知识库名称 <span className="text-[#080F35]">*</span>
              </label>
              <input
                type="text"
                value={newKbName}
                onChange={(e) => setNewKbName(e.target.value)}
                placeholder="例如：技术架构设计、产品灵感、读书心得..."
                className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-[var(--notebook-accent,#0131CD)] focus:ring-2 focus:ring-[var(--notebook-accent,#0131CD)]/10 outline-hidden text-xs text-slate-800"
                autoFocus
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1.5">
                选择图标标识
              </label>
              <div className="notebook-library-icon-grid grid grid-cols-4 gap-2">
                {SELECTABLE_KB_ICONS.map((item) => {
                  const Icon = item.icon;
                  const isSelected = newKbIcon === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setNewKbIcon(item.key)}
                      className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[var(--notebook-accent,#0131CD)] bg-[#E8EFFF]/70 text-[var(--notebook-action,#0131CD)] ring-2 ring-[var(--notebook-accent,#0131CD)]/20 font-semibold'
                          : 'border-stone-200 hover:border-slate-300 text-stone-600 bg-white'
                      }`}
                    >
                      <Icon size={16} />
                      <span className="text-[10px]">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>


            <div>
              <label className="block font-medium text-slate-700 mb-1.5">
                知识库描述说明 (选填)
              </label>
              <textarea
                value={newKbDesc}
                onChange={(e) => setNewKbDesc(e.target.value)}
                placeholder="描述该知识库沉淀的业务范围与文档类型..."
                rows={2}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-[var(--notebook-accent,#0131CD)] focus:ring-2 focus:ring-[var(--notebook-accent,#0131CD)]/10 outline-hidden text-xs text-slate-800 resize-none"
              />
            </div>

            <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-xs"
              >
                取消
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmCreate}
                className="text-xs bg-[var(--notebook-action,#0131CD)] hover:bg-[var(--notebook-action-hover,#0131CD)] text-white"
              >
                立即创建
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* 编辑知识库模态框 */}
      {editingKb && (
        <Modal
          isOpen={true}
          onClose={() => setEditingKb(null)}
          title={`编辑知识库 · ${editingKb.name}`}
          maxWidth="max-w-2xl"
          className="notebook-library-dialog"
        >
          <div className="notebook-library-form">
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">
                知识库名称 <span className="text-[#080F35]">*</span>
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-[var(--notebook-accent,#0131CD)] focus:ring-2 focus:ring-[var(--notebook-accent,#0131CD)]/10 outline-hidden text-xs text-slate-800"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1.5">
                选择图标标识
              </label>
              <div className="notebook-library-icon-grid grid grid-cols-4 gap-2">
                {SELECTABLE_KB_ICONS.map((item) => {
                  const Icon = item.icon;
                  const isSelected = editIcon === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setEditIcon(item.key)}
                      className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[var(--notebook-accent,#0131CD)] bg-[#E8EFFF]/70 text-[var(--notebook-action,#0131CD)] ring-2 ring-[var(--notebook-accent,#0131CD)]/20 font-semibold'
                          : 'border-stone-200 hover:border-slate-300 text-stone-600 bg-white'
                      }`}
                    >
                      <Icon size={16} />
                      <span className="text-[10px]">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>


            <div>
              <label className="block font-medium text-slate-700 mb-1.5">
                知识库描述说明 (选填)
              </label>
              <textarea
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-[var(--notebook-accent,#0131CD)] focus:ring-2 focus:ring-[var(--notebook-accent,#0131CD)]/10 outline-hidden text-xs text-slate-800 resize-none"
              />
            </div>

            <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditingKb(null)}
                className="text-xs"
              >
                取消
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmEdit}
                className="text-xs bg-[var(--notebook-action,#0131CD)] hover:bg-[var(--notebook-action-hover,#0131CD)] text-white"
              >
                保存修改
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* 删除知识库确认弹窗 */}
      {deletingKb && (
        <Modal
          isOpen={true}
          onClose={() => setDeletingKb(null)}
          title="删除知识库确认"
          maxWidth="max-w-sm"
        >
          <div className="space-y-4 text-xs text-slate-600">
            <p className="leading-relaxed">
              确定要删除知识库「<span className="font-semibold text-slate-900">{deletingKb.name}</span>」吗？删除后该知识库内的所有文档与多级目录将被清除且无法恢复。
            </p>
            <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeletingKb(null)}
                className="text-xs"
              >
                取消
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmDelete}
                className="text-xs bg-[#080F35] hover:bg-[#080F35] text-white"
              >
                确定删除
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* 知识库操作下拉菜单（使用 fixed 定位与透明全屏遮罩，彻底杜绝任何祖先容器 overflow 裁切） */}
      {menuKbId && menuPosition && (
        <>
          <div
            className="fixed inset-0 z-40 bg-transparent"
            onClick={() => {
              setMenuKbId(null);
              setMenuPosition(null);
            }}
          />
          <div
            className="fixed z-50 w-36 bg-white rounded-xl shadow-xl border border-[var(--notebook-border,#E8EFFF)] py-1 text-xs text-slate-700 divide-y divide-slate-100 animate-in fade-in zoom-in-95 duration-100"
            style={{ top: `${menuPosition.top}px`, left: `${menuPosition.left}px` }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                const target = knowledgeBases.find((k) => k.id === menuKbId);
                if (target) handleOpenEditModal(target);
                setMenuKbId(null);
                setMenuPosition(null);
              }}
              className="w-full px-3 py-2 flex items-center gap-2 hover:bg-[#E8EFFF]/80 hover:text-[var(--notebook-action,#0131CD)] text-left transition-colors cursor-pointer"
            >
              <Edit2 size={13} className="text-[var(--notebook-action,#0131CD)]" />
              <span>编辑知识库</span>
            </button>
            {knowledgeBases.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  const target = knowledgeBases.find((k) => k.id === menuKbId);
                  if (target) setDeletingKb(target);
                  setMenuKbId(null);
                  setMenuPosition(null);
                }}
                className="w-full px-3 py-2 flex items-center gap-2 hover:bg-[#E8EFFF] hover:text-[#080F35] text-left transition-colors cursor-pointer text-[#080F35]"
              >
                <Trash2 size={13} />
                <span>删除知识库</span>
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};
