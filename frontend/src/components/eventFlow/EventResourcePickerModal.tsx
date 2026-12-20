/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 事件资源关联选择器弹窗 (EventResourcePickerModal)
 * 支持将「太玄手记文档」、「太玄演阵画布」、「网页链接」、「本地文件」作为资源关联到事件中
 */

import React, { useMemo, useRef, useState } from 'react';
import {
  X,
  BookOpen,
  Layout,
  Link2,
  Paperclip,
  Search,
  Plus,
  Check,
  Upload,
} from 'lucide-react';
import {
  loadPlatformJournalDocs,
  loadPlatformCanvases,
} from '../../utils/eventResources';
import type { EventResource, EventResourceType } from '../../types/eventFlow';

export interface EventResourcePickerModalProps {
  isOpen: boolean;
  existingResources: EventResource[];
  onClose: () => void;
  onAddResource: (resource: EventResource) => void;
}

export const EventResourcePickerModal: React.FC<EventResourcePickerModalProps> = ({
  isOpen,
  existingResources,
  onClose,
  onAddResource,
}) => {
  const [activeTab, setActiveTab] = useState<EventResourceType>('journal_doc');
  const [searchQuery, setSearchQuery] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const journalDocs = useMemo(() => {
    if (!isOpen) return [];
    return loadPlatformJournalDocs();
  }, [isOpen]);

  const canvases = useMemo(() => {
    if (!isOpen) return [];
    return loadPlatformCanvases();
  }, [isOpen]);

  const existingSourceKeys = useMemo(() => {
    const set = new Set<string>();
    existingResources.forEach((r) => {
      if (r.sourceId) set.add(`${r.type}:${r.sourceId}`);
    });
    return set;
  }, [existingResources]);

  if (!isOpen) return null;

  const filteredDocs = journalDocs.filter((d) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      d.title.toLowerCase().includes(q) ||
      d.kbName.toLowerCase().includes(q)
    );
  });

  const filteredCanvases = canvases.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return c.title.toLowerCase().includes(q);
  });

  const handlePickJournalDoc = (doc: ReturnType<typeof loadPlatformJournalDocs>[number]) => {
    if (existingSourceKeys.has(`journal_doc:${doc.id}`)) return;
    onAddResource({
      id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'journal_doc',
      title: doc.title,
      sourceId: doc.id,
      kbId: doc.kbId,
      subtitle: doc.kbName,
      addedAt: new Date().toISOString(),
    });
  };

  const handlePickCanvas = (canvas: ReturnType<typeof loadPlatformCanvases>[number]) => {
    if (existingSourceKeys.has(`canvas:${canvas.id}`)) return;
    onAddResource({
      id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'canvas',
      title: canvas.title,
      sourceId: canvas.id,
      subtitle: `太玄演阵 · ${canvas.itemCount ?? 0} 个元素`,
      addedAt: new Date().toISOString(),
    });
  };

  const handleSubmitLink = (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = linkUrl.trim();
    if (!rawUrl) return;
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    onAddResource({
      id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'link',
      title: linkTitle.trim() || normalizedUrl,
      subtitle: normalizedUrl,
      url: normalizedUrl,
      addedAt: new Date().toISOString(),
    });
    setLinkTitle('');
    setLinkUrl('');
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = ev.target?.result as string;
      const sizeKb = Math.max(1, Math.round(file.size / 1024));
      onAddResource({
        id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'file',
        title: file.name,
        subtitle: `${sizeKb} KB`,
        url,
        addedAt: new Date().toISOString(),
      });
      onClose();
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080F35]/45 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#C9C5FF] w-full max-w-lg overflow-hidden animate-in zoom-in-95">
        {/* 弹窗头部 */}
        <div className="px-5 py-3.5 border-b border-[#E8EFFF] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#080F35] flex items-center gap-2">
            <Plus size={16} className="text-[#0131CD]" />
            <span>关联事件资源</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#080F35]/45 hover:text-[#080F35]/72 hover:bg-[#E8EFFF] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* 资源类型切换 Tab */}
        <div className="px-5 pt-3 flex items-center gap-1.5 border-b border-[#E8EFFF] pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('journal_doc')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'journal_doc'
                ? 'bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF] font-semibold'
                : 'text-[#080F35]/58 hover:bg-[#E8EFFF] border border-transparent'
            }`}
          >
            <BookOpen size={13} />
            <span>太玄手记文档</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('canvas')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'canvas'
                ? 'bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF] font-semibold'
                : 'text-[#080F35]/58 hover:bg-[#E8EFFF] border border-transparent'
            }`}
          >
            <Layout size={13} />
            <span>太玄演阵画布</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('link')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'link'
                ? 'bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25 font-semibold'
                : 'text-[#080F35]/58 hover:bg-[#E8EFFF] border border-transparent'
            }`}
          >
            <Link2 size={13} />
            <span>网页链接</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('file')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'file'
                ? 'bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF] font-semibold'
                : 'text-[#080F35]/58 hover:bg-[#E8EFFF] border border-transparent'
            }`}
          >
            <Paperclip size={13} />
            <span>本地文件</span>
          </button>
        </div>

        {/* 内容区 */}
        <div className="p-5 space-y-3">
          {(activeTab === 'journal_doc' || activeTab === 'canvas') && (
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#080F35]/45" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === 'journal_doc'
                    ? '搜索太玄手记文档名称或知识库...'
                    : '搜索太玄演阵画布名称...'
                }
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] focus:bg-white focus:outline-none focus:border-[#0131CD]"
              />
            </div>
          )}

          {/* Tab 1: 太玄手记文档 */}
          {activeTab === 'journal_doc' && (
            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {filteredDocs.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#080F35]/45">
                  暂无匹配的太玄手记文档，请先在「太玄手记」中创建文档
                </div>
              ) : (
                filteredDocs.map((doc) => {
                  const added = existingSourceKeys.has(`journal_doc:${doc.id}`);
                  return (
                    <button
                      key={`${doc.kbId}-${doc.id}`}
                      type="button"
                      disabled={added}
                      onClick={() => handlePickJournalDoc(doc)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left transition-all text-xs ${
                        added
                          ? 'bg-[#E8EFFF] border-[#C9C5FF] text-[#080F35]/45 cursor-default'
                          : 'bg-white border-[#C9C5FF] hover:border-[#0131CD] hover:bg-[#E8EFFF]/40 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <BookOpen size={14} className="text-[#0131CD] shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-[#080F35] truncate">{doc.title}</div>
                          <div className="text-[10px] text-[#080F35]/45 truncate">
                            {doc.kbName}
                            {doc.date ? ` · ${doc.date}` : ''}
                          </div>
                        </div>
                      </div>
                      {added ? (
                        <span className="text-[10px] font-medium text-[#080F35] flex items-center gap-0.5 shrink-0">
                          <Check size={12} /> 已关联
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-[#0131CD] shrink-0">
                          + 添加
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          )}

          {/* Tab 2: 太玄演阵画布 */}
          {activeTab === 'canvas' && (
            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {filteredCanvases.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#080F35]/45">
                  暂无匹配的太玄演阵画布，请先在「太玄演阵」中创建画布
                </div>
              ) : (
                filteredCanvases.map((canvas) => {
                  const added = existingSourceKeys.has(`canvas:${canvas.id}`);
                  return (
                    <button
                      key={canvas.id}
                      type="button"
                      disabled={added}
                      onClick={() => handlePickCanvas(canvas)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left transition-all text-xs ${
                        added
                          ? 'bg-[#E8EFFF] border-[#C9C5FF] text-[#080F35]/45 cursor-default'
                          : 'bg-white border-[#C9C5FF] hover:border-[#0131CD] hover:bg-[#E8EFFF]/40 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <Layout size={14} className="text-[#0131CD] shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-[#080F35] truncate">{canvas.title}</div>
                          <div className="text-[10px] text-[#080F35]/45">
                            太玄演阵画布 · {canvas.itemCount ?? 0} 个元素
                          </div>
                        </div>
                      </div>
                      {added ? (
                        <span className="text-[10px] font-medium text-[#080F35] flex items-center gap-0.5 shrink-0">
                          <Check size={12} /> 已关联
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-[#0131CD] shrink-0">
                          + 添加
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          )}

          {/* Tab 3: 网页链接 */}
          {activeTab === 'link' && (
            <form onSubmit={handleSubmitLink} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#080F35]/72 mb-1">资源名称</label>
                <input
                  type="text"
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  placeholder="例如：架构设计文档、GitHub PR..."
                  className="w-full p-2.5 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] focus:bg-white focus:outline-none focus:border-[#0131CD]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#080F35]/72 mb-1">链接地址 (URL) *</label>
                <input
                  type="text"
                  required
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full p-2.5 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] focus:bg-white focus:outline-none focus:border-[#0131CD]"
                />
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0131CD] hover:bg-[#0131CD] text-white font-semibold cursor-pointer"
                >
                  添加链接资源
                </button>
              </div>
            </form>
          )}

          {/* Tab 4: 本地文件 */}
          {activeTab === 'file' && (
            <div className="py-6 border-2 border-dashed border-[#C9C5FF] rounded-2xl flex flex-col items-center justify-center gap-2 text-center bg-[#E8EFFF]/50">
              <Upload size={22} className="text-[#080F35]/45" />
              <p className="text-xs text-[#080F35]/58">上传图片、PDF、Markdown 或参考文件作为事件资源</p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-1.5 rounded-xl bg-white border border-[#C9C5FF] hover:border-[#0131CD] text-xs font-semibold text-[#080F35]/72 hover:text-[#0131CD] cursor-pointer shadow-2xs"
              >
                选择本地文件
              </button>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={handleFileChange}
                accept="image/*,.pdf,.txt,.md,.json,.doc,.docx"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
