/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 藏知快速编辑与随手草稿箱核心组件 (ReusableKnowledgeDraft)
 * 允许在项目内任何页面作为独立卡片、居中弹窗或右下角挂件唤起，支持：
 * 1. 实时输入自动防抖暂存至本地（避免意外关闭丢失）
 * 2. 具备藏知编辑器的全套能力（大标题行内编辑、标签系统、块级富文本、字号调节、AI复盘、附件与MD/PDF导出）
 * 3. 一键快捷归档存入知识库（自由选择知识库，写入并触发双向同步）
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  NotebookPen,
  BookmarkPlus,
  Save,
  Trash2,
  X,
  Sparkles,
  Check,
  ChevronDown,
  ArrowRight,
  ExternalLink,
  RotateCcw,
  BookOpen,
} from 'lucide-react';
import { KnowledgeCardWorkspace } from '../common/KnowledgeCardWorkspace';
import { AiHtmlGeneratorButton } from '../common/AiHtmlGeneratorButton';
import { Modal } from '../ui/Modal';
import { useKnowledgeBaseManager, type KnowledgeDocEntry } from '../../hooks/useKnowledgeBase';
import type { GenericCardEntity, CardBlock, FontSizeLevel } from '../../types/cardBlock';
import type { ReusableKnowledgeDraftProps, KnowledgeDraftState } from '../../types/knowledgeDraft';

const DEFAULT_STORAGE_KEY = 'starmap_knowledge_draft_scratch_v1';
const getTodayString = () => new Date().toISOString().slice(0, 10);

export const ReusableKnowledgeDraft: React.FC<ReusableKnowledgeDraftProps> = ({
  mode = 'modal',
  className = '',
  style,
  title = '藏知速记 · 随手草稿箱',
  storageKey = DEFAULT_STORAGE_KEY,
  initialDraft,
  defaultKbId,
  onSavedToKnowledgeBase,
  showClose = true,
  onClose,
  onNavigate,
  extraActions,
}) => {
  const { knowledgeBases, activeKbId } = useKnowledgeBaseManager();

  // 当前选中的拟归档目标知识库
  const [selectedKbId, setSelectedKbId] = useState<string>(() => {
    return defaultKbId || activeKbId || knowledgeBases[0]?.id || 'kb-work';
  });

  // 读取或初始化本地草稿数据
  const [draftState, setDraftState] = useState<KnowledgeDraftState>(() => {
    if (initialDraft?.id && initialDraft?.title !== undefined) {
      return {
        id: initialDraft.id,
        title: initialDraft.title || '',
        titleFontSize: initialDraft.titleFontSize || '24',
        blocks: initialDraft.blocks || [
          {
            id: `blk-${Date.now()}-1`,
            type: 'paragraph',
            content: '',
          },
        ],
        tags: initialDraft.tags || ['随手记', '速记草稿'],
        isPinned: !!initialDraft.isPinned,
        date: initialDraft.date || getTodayString(),
        updatedAt: initialDraft.updatedAt || Date.now(),
        targetKbId: initialDraft.targetKbId || defaultKbId || 'kb-work',
        attachments: initialDraft.attachments || [],
        globalFontSize: initialDraft.globalFontSize || '18',
      };
    }

    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && typeof parsed === 'object') {
          return {
            id: parsed.id || `draft-${Date.now()}`,
            title: parsed.title || '',
            titleFontSize: parsed.titleFontSize || '24',
            blocks: Array.isArray(parsed.blocks) && parsed.blocks.length > 0
              ? parsed.blocks
              : [{ id: `blk-${Date.now()}-1`, type: 'paragraph', content: '' }],
            tags: Array.isArray(parsed.tags) ? parsed.tags : ['随手记', '速记草稿'],
            isPinned: !!parsed.isPinned,
            date: parsed.date || getTodayString(),
            updatedAt: parsed.updatedAt || Date.now(),
            targetKbId: parsed.targetKbId || defaultKbId || 'kb-work',
            attachments: Array.isArray(parsed.attachments) ? parsed.attachments : [],
            globalFontSize: parsed.globalFontSize || '18',
          };
        }
      }
    } catch (e) {
      console.warn('Failed to parse draft from storageKey:', storageKey, e);
    }

    return {
      id: `draft-${Date.now()}`,
      title: '',
      titleFontSize: '24',
      blocks: [
        {
          id: `blk-${Date.now()}-1`,
          type: 'paragraph',
          content: '',
        },
      ],
      tags: ['随手记', '速记草稿'],
      isPinned: false,
      date: getTodayString(),
      updatedAt: Date.now(),
      targetKbId: defaultKbId || 'kb-work',
      attachments: [],
      globalFontSize: '18',
    };
  });

  // 暂存状态提示
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState<boolean>(false);
  const [isArchiving, setIsArchiving] = useState<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage((cur) => (cur === msg ? null : cur)), 3000);
  }, []);

  // 防抖持久化到本地存储
  const saveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const persistDraft = useCallback(
    (newState: KnowledgeDraftState) => {
      setSaveStatus('saving');
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        try {
          localStorage.setItem(storageKey, JSON.stringify(newState));
          setSaveStatus('saved');
        } catch (e) {
          console.error('Failed to save draft to storage:', e);
        }
      }, 400);
    },
    [storageKey]
  );

  // 状态同步
  const updateDraft = useCallback(
    (partial: Partial<KnowledgeDraftState>) => {
      setDraftState((prev) => {
        const next: KnowledgeDraftState = {
          ...prev,
          ...partial,
          updatedAt: Date.now(),
        };
        persistDraft(next);
        return next;
      });
    },
    [persistDraft]
  );

  // 清空重置草稿
  const handleResetDraft = useCallback(() => {
    const emptyState: KnowledgeDraftState = {
      id: `draft-${Date.now()}`,
      title: '',
      titleFontSize: '24',
      blocks: [
        {
          id: `blk-${Date.now()}-1`,
          type: 'paragraph',
          content: '',
        },
      ],
      tags: ['随手记', '速记草稿'],
      isPinned: false,
      date: getTodayString(),
      updatedAt: Date.now(),
      targetKbId: selectedKbId,
      attachments: [],
      globalFontSize: '18',
    };
    setDraftState(emptyState);
    try {
      localStorage.setItem(storageKey, JSON.stringify(emptyState));
    } catch (e) {
      console.error(e);
    }
    setShowClearConfirm(false);
    showToast('草稿箱已清空，可开始新的速记');
  }, [selectedKbId, storageKey, showToast]);

  // 归档存入知识库
  const handleArchiveToKnowledgeBase = useCallback(() => {
    const targetKb = knowledgeBases.find((kb) => kb.id === selectedKbId) || knowledgeBases[0];
    if (!targetKb) {
      showToast('未找到有效知识库');
      return;
    }

    setIsArchiving(true);
    try {
      const docsKey = `starmap_kb_docs_${targetKb.id}`;
      let existingDocs: KnowledgeDocEntry[] = [];
      try {
        const raw = localStorage.getItem(docsKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) existingDocs = parsed;
        }
      } catch (err) {
        console.error('Failed to read target kb docs:', err);
      }

      // 提取正文纯文本内容
      const summaryText = draftState.blocks
        .filter((b) => b.type === 'paragraph' || b.type === 'heading' || b.type === 'quote')
        .map((b) => b.content)
        .join('\n\n');

      const finalTitle = draftState.title.trim() || `${getTodayString()} 随手速记灵感`;

      const newDoc: KnowledgeDocEntry = {
        id: `kdoc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kbId: targetKb.id,
        title: finalTitle,
        content: summaryText,
        date: draftState.date || getTodayString(),
        tags: draftState.tags.length > 0 ? draftState.tags : ['速记草稿'],
        isPinned: !!draftState.isPinned,
        folderId: null,
        attachments: draftState.attachments || [],
        blocks: draftState.blocks,
        globalFontSize: draftState.globalFontSize || '18',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      const updatedDocs = [newDoc, ...existingDocs];
      localStorage.setItem(docsKey, JSON.stringify(updatedDocs));

      // 触发跨标签页与内部组件数据刷新事件
      window.dispatchEvent(
        new CustomEvent('starmap_kb_doc_added', {
          detail: { docId: newDoc.id, kbId: targetKb.id },
        })
      );

      // 回调外部通知
      onSavedToKnowledgeBase?.(newDoc.id, targetKb.id);

      showToast(`🎉 已成功归档至「${targetKb.name}」！`);

      // 自动清空草稿箱供下次使用
      const resetState: KnowledgeDraftState = {
        id: `draft-${Date.now()}`,
        title: '',
        titleFontSize: '24',
        blocks: [
          {
            id: `blk-${Date.now()}-1`,
            type: 'paragraph',
            content: '',
          },
        ],
        tags: ['随手记', '速记草稿'],
        isPinned: false,
        date: getTodayString(),
        updatedAt: Date.now(),
        targetKbId: selectedKbId,
        attachments: [],
        globalFontSize: '18',
      };
      setDraftState(resetState);
      localStorage.setItem(storageKey, JSON.stringify(resetState));
    } catch (e: any) {
      console.error('Failed to archive draft to kb:', e);
      showToast('存入知识库失败：' + (e.message || '未知错误'));
    } finally {
      setIsArchiving(false);
    }
  }, [selectedKbId, knowledgeBases, draftState, onSavedToKnowledgeBase, showToast, storageKey]);

  // 包装为通用卡片实体以适配 KnowledgeCardWorkspace
  const genericCard: GenericCardEntity = useMemo(() => {
    return {
      id: draftState.id,
      title: draftState.title,
      titleFontSize: draftState.titleFontSize,
      blocks: draftState.blocks,
      globalFontSize: draftState.globalFontSize,
    };
  }, [draftState]);

  // 更新卡片块
  const handleUpdateCard = useCallback(
    (updated: Partial<GenericCardEntity>) => {
      updateDraft({
        title: updated.title !== undefined ? updated.title : draftState.title,
        titleFontSize: updated.titleFontSize !== undefined ? updated.titleFontSize : draftState.titleFontSize,
        blocks: updated.blocks !== undefined ? updated.blocks : draftState.blocks,
        globalFontSize: updated.globalFontSize !== undefined ? updated.globalFontSize : draftState.globalFontSize,
      });
    },
    [updateDraft, draftState]
  );

  // 查找当前目标知识库名称
  const targetKbName = useMemo(() => {
    return knowledgeBases.find((kb) => kb.id === selectedKbId)?.name || '工作复盘与日志';
  }, [knowledgeBases, selectedKbId]);

  return (
    <div
      className={`flex flex-col h-full bg-slate-50/70 overflow-hidden relative ${className}`}
      style={style}
    >
      {/* 顶部工具中枢栏 */}
      <header className="shrink-0 px-4 sm:px-6 py-3 bg-white/90 backdrop-blur-md border-b border-slate-200/80 flex items-center justify-between gap-3 shadow-xs z-20">
        {/* 左侧：草稿箱标志与暂存指示 */}
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-tr from-[#0131CD] via-[#0131CD] to-[#0131CD] text-white shadow-md shadow-[#080F35]/20">
            <NotebookPen size={18} />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-800 tracking-tight">{title}</h2>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25/60">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    saveStatus === 'saved' ? 'bg-[#B9FC01]' : 'bg-[#C9C5FF] animate-ping'
                  }`}
                />
                {saveStatus === 'saved' ? '实时已暂存' : '暂存中...'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">随时记录灵感或要点，支持一键无缝沉淀至知识库</p>
          </div>
        </div>

        {/* 右侧：目标知识库选择器 + 核心归档按钮 + 清空 + 关闭 */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* 归档目标选择下拉 */}
          <div className="relative flex items-center">
            <span className="hidden md:inline text-xs text-slate-500 mr-1.5">存入库：</span>
            <div className="relative">
              <select
                value={selectedKbId}
                onChange={(e) => {
                  setSelectedKbId(e.target.value);
                  updateDraft({ targetKbId: e.target.value });
                }}
                className="appearance-none pl-2.5 pr-7 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-xl border border-slate-200 outline-none cursor-pointer transition-colors"
                title="选择归档存入的目标知识库"
              >
                {knowledgeBases.map((kb) => (
                  <option key={kb.id} value={kb.id}>
                    {kb.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={13}
                className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400"
              />
            </div>
          </div>

          {/* 核心主按钮：一键存入知识库 */}
          <button
            type="button"
            onClick={handleArchiveToKnowledgeBase}
            disabled={isArchiving}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#0131CD] via-[#0131CD] to-[#0131CD] hover:from-[#0131CD] hover:to-[#0131CD] text-white text-xs font-semibold shadow-md shadow-[#080F35]/20 active:scale-95 transition-all cursor-pointer"
            title={`将当前草稿保存为「${targetKbName}」正式文档`}
          >
            <BookmarkPlus size={14} />
            <span>存入知识库</span>
          </button>

          {/* 清空草稿按钮 */}
          <button
            type="button"
            onClick={() => setShowClearConfirm(true)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#080F35] hover:bg-[#E8EFFF] transition-colors cursor-pointer"
            title="清空当前草稿，开始新速记"
          >
            <Trash2 size={16} />
          </button>

          {/* 额外扩展插槽 */}
          {extraActions}

          {/* 前往知识库查看链接 */}
          {onNavigate && (
            <button
              type="button"
              onClick={() => {
                onClose?.();
                onNavigate('personal-knowledge');
              }}
              className="hidden lg:flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-slate-500 hover:text-[#080F35] hover:bg-[#B9FC01] transition-colors cursor-pointer"
              title="前往藏知完整中枢"
            >
              <span>查看知识库</span>
              <ExternalLink size={12} />
            </button>
          )}

          {/* 关闭按钮 */}
          {showClose && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer ml-1"
              title="关闭草稿箱（内容已自动暂存）"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </header>

      {/* 轻量 Toast 提示 */}
      {toastMessage && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-slate-900/90 text-white text-xs font-medium rounded-full shadow-lg backdrop-blur-sm flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 主体编辑器工作区 */}
      <main className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 flex justify-center">
        <div className="w-full max-w-5xl h-full flex flex-col">
          <KnowledgeCardWorkspace
            title={draftState.title}
            onUpdateTitle={(title) => updateDraft({ title })}
            titlePlaceholder="在这里输入随手草稿标题或灵感主题..."
            date={draftState.date}
            updatedAt={draftState.updatedAt}
            genericCard={genericCard}
            onUpdateCard={handleUpdateCard}
            tags={draftState.tags}
            onUpdateTags={(tags) => updateDraft({ tags })}
            pinBadge={{
              isPinned: !!draftState.isPinned,
              onTogglePin: () => updateDraft({ isPinned: !draftState.isPinned }),
            }}
            categoryBadge={
              <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25">
                草稿箱 · {targetKbName}
              </span>
            }
            attachments={draftState.attachments}
            onUploadAttachment={(file) => {
              const newAtt = {
                id: `att-${Date.now()}`,
                name: file.name,
                url: URL.createObjectURL(file),
                type: file.type.startsWith('image/') ? 'image' as const : 'document' as const,
                size: file.size,
                createdAt: Date.now(),
              };
              updateDraft({
                attachments: [...(draftState.attachments || []), newAtt],
              });
              showToast(`已追加附件：${file.name}`);
            }}
            onDeleteAttachment={(attId) => {
              updateDraft({
                attachments: (draftState.attachments || []).filter((a) => a.id !== attId),
              });
              showToast('已移除附件');
            }}
            headerCustomActions={
              <AiHtmlGeneratorButton
                label="AI 复盘"
                sourceType="journal"
                sourceId={draftState.id}
                title={draftState.title}
                source={draftState}
              />
            }
            showToast={showToast}
          />
        </div>
      </main>

      {/* 清空草稿确认弹窗 */}
      <Modal
        isOpen={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        title="清空当前草稿箱？"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            确定要清空当前的草稿内容吗？清空后将重置为初始空白草稿，未存入知识库的内容将无法恢复。
          </p>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowClearConfirm(false)}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleResetDraft}
              className="px-3.5 py-1.5 rounded-xl bg-[#080F35] hover:bg-[#080F35] text-white text-xs font-semibold shadow-sm transition-colors"
            >
              确定清空
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

ReusableKnowledgeDraft.displayName = 'ReusableKnowledgeDraft';
