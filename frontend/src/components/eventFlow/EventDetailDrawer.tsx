/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 精简版事件编辑侧边抽屉 (EventDetailDrawer)
 * 仅保留最核心的两项内容：
 * 1. 事件标题、状态与文字描述
 * 2. 关联的平台资源（太玄手记文档、太玄演阵画布、网页链接、本地文件）与快捷跳转
 */

import React, { useMemo } from 'react';
import {
  X,
  Trash2,
  Plus,
  BookOpen,
  Layout,
  Link2,
  Paperclip,
  ExternalLink,
  ArrowRight,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { openEventResource } from '../../utils/eventResources';
import type { EventFlow, EventRelation, EventResource } from '../../types/eventFlow';

export interface EventDetailDrawerProps {
  isOpen: boolean;
  event: EventFlow | null;
  allEvents: EventFlow[];
  relations: EventRelation[];
  onClose: () => void;
  onSelectEvent: (eventId: string) => void;
  onUpdateEvent: (eventId: string, partial: Partial<EventFlow>) => void;
  onDeleteEvent: (eventId: string) => void;
  onDeleteRelation: (relationId: string) => void;
  onOpenResourcePicker: (eventId: string) => void;
  onNavigate?: (tab: string) => void;
  showToast: (msg: string) => void;
}

function getResourceIcon(type: EventResource['type']) {
  switch (type) {
    case 'journal_doc':
      return <BookOpen size={14} className="text-[#0131CD] shrink-0" />;
    case 'canvas':
      return <Layout size={14} className="text-[#0131CD] shrink-0" />;
    case 'link':
      return <Link2 size={14} className="text-[#080F35] shrink-0" />;
    case 'file':
    default:
      return <Paperclip size={14} className="text-[#080F35] shrink-0" />;
  }
}

export const EventDetailDrawer: React.FC<EventDetailDrawerProps> = ({
  isOpen,
  event,
  allEvents,
  relations,
  onClose,
  onSelectEvent,
  onUpdateEvent,
  onDeleteEvent,
  onDeleteRelation,
  onOpenResourcePicker,
  onNavigate,
  showToast,
}) => {
  const relatedEdges = useMemo(() => {
    if (!event) return [];
    return relations.filter(
      (r) => r.sourceEventId === event.id || r.targetEventId === event.id
    );
  }, [event, relations]);

  if (!isOpen || !event) return null;

  const resources = event.resources || [];
  const getEventTitle = (id: string) => allEvents.find((e) => e.id === id)?.title || '未知事件';

  const handleToggleStatus = () => {
    const nextStatus = event.status === 'in_progress' ? 'completed' : 'in_progress';
    onUpdateEvent(event.id, {
      status: nextStatus,
      closedAt: nextStatus === 'completed' ? new Date().toISOString() : null,
    });
    showToast(nextStatus === 'completed' ? '已标记为完成' : '已恢复为进行中');
  };

  const handleRemoveResource = (resourceId: string) => {
    onUpdateEvent(event.id, {
      resources: resources.filter((r) => r.id !== resourceId),
    });
    showToast('已移除关联资源');
  };

  return (
    <div className="absolute top-0 right-0 bottom-0 z-40 w-full sm:w-[440px] bg-white border-l border-[#C9C5FF] shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
      {/* 顶部栏 */}
      <div className="px-5 py-3 border-b border-[#E8EFFF] bg-[#E8EFFF]/70 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={handleToggleStatus}
          className={`px-2.5 py-1 rounded-full text-xs font-semibold border flex items-center gap-1.5 cursor-pointer transition-colors ${
            event.status === 'completed'
              ? 'bg-[#B9FC01] text-[#080F35] border-[#080F35]/25 hover:bg-[#B9FC01]'
              : 'bg-[#E8EFFF] text-[#0131CD] border-[#C9C5FF] hover:bg-[#E8EFFF]'
          }`}
          title="点击切换完成状态"
        >
          {event.status === 'completed' ? <CheckCircle2 size={13} /> : <Circle size={13} />}
          <span>{event.status === 'completed' ? '已完成' : '进行中'}</span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              if (confirm(`确定要删除事件【${event.title}】吗？`)) {
                onDeleteEvent(event.id);
                onClose();
                showToast('事件已删除');
              }
            }}
            className="p-1.5 rounded-lg text-[#080F35]/45 hover:text-[#080F35] hover:bg-[#E8EFFF] transition-colors cursor-pointer"
            title="删除事件"
          >
            <Trash2 size={15} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#080F35]/45 hover:text-[#080F35]/72 hover:bg-[#E8EFFF]/60 transition-colors cursor-pointer"
            title="关闭"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* 主体内容：标题 + 文字描述 + 关联资源 */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5 scrollbar-refined">
        {/* 1. 事件标题 */}
        <div>
          <label className="block text-[11px] font-semibold text-[#080F35]/45 mb-1">事件名称</label>
          <input
            type="text"
            value={event.title}
            onChange={(e) => onUpdateEvent(event.id, { title: e.target.value })}
            placeholder="输入事件标题..."
            className="w-full text-base font-bold text-[#080F35] bg-[#E8EFFF]/70 border border-[#C9C5FF] rounded-xl px-3 py-2 focus:bg-white focus:outline-none focus:border-[#0131CD] transition-colors"
          />
        </div>

        {/* 2. 文字描述 */}
        <div>
          <label className="block text-[11px] font-semibold text-[#080F35]/45 mb-1">文字描述</label>
          <textarea
            rows={5}
            value={event.description}
            onChange={(e) => onUpdateEvent(event.id, { description: e.target.value })}
            placeholder="记录该事件的目标、背景或推进说明..."
            className="w-full text-xs text-[#080F35]/72 leading-relaxed bg-[#E8EFFF]/70 border border-[#C9C5FF] rounded-xl p-3 focus:bg-white focus:outline-none focus:border-[#0131CD] transition-colors resize-y"
          />
        </div>

        {/* 3. 关联资源 */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-semibold text-[#080F35]/58">
              关联资源 ({resources.length})
            </label>
            <button
              type="button"
              onClick={() => onOpenResourcePicker(event.id)}
              className="px-2.5 py-1 rounded-lg bg-[#0131CD] hover:bg-[#0131CD] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shadow-2xs"
            >
              <Plus size={13} />
              <span>添加资源</span>
            </button>
          </div>

          {resources.length === 0 ? (
            <div className="p-5 rounded-xl border border-dashed border-[#C9C5FF] bg-[#E8EFFF]/50 text-center space-y-2">
              <p className="text-xs text-[#080F35]/45">
                暂无关联资源，可将「太玄手记」文档或「太玄演阵」画布挂接到此处
              </p>
              <button
                type="button"
                onClick={() => onOpenResourcePicker(event.id)}
                className="text-xs font-semibold text-[#0131CD] hover:underline cursor-pointer"
              >
                + 立即关联平台资源
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {resources.map((res) => (
                <div
                  key={res.id}
                  className="group flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[#C9C5FF] bg-white hover:border-[#C9C5FF] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => openEventResource(res, onNavigate, showToast)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    title="点击打开此资源"
                  >
                    {getResourceIcon(res.type)}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[#080F35] group-hover:text-[#0131CD] truncate flex items-center gap-1">
                        <span className="truncate">{res.title}</span>
                        <ExternalLink size={11} className="opacity-0 group-hover:opacity-100 shrink-0" />
                      </div>
                      {res.subtitle && (
                        <div className="text-[10px] text-[#080F35]/45 truncate">{res.subtitle}</div>
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRemoveResource(res.id)}
                    className="p-1 text-[#080F35]/45 hover:text-[#080F35] rounded cursor-pointer shrink-0"
                    title="移除资源"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 4. 关联事件连线（仅展示） */}
        {relatedEdges.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-[#E8EFFF]">
            <label className="block text-[11px] font-semibold text-[#080F35]/45">
              关联事件 ({relatedEdges.length})
            </label>
            <div className="space-y-1.5">
              {relatedEdges.map((rel) => {
                const isOutgoing = rel.sourceEventId === event.id;
                const peerId = isOutgoing ? rel.targetEventId : rel.sourceEventId;
                return (
                  <div
                    key={rel.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#E8EFFF] border border-[#C9C5FF]/80 text-xs"
                  >
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span className="text-[11px] font-medium text-[#0131CD] shrink-0">
                        {isOutgoing ? '指向' : '来自'}
                      </span>
                      <ArrowRight size={11} className="text-[#080F35]/45 shrink-0" />
                      <button
                        type="button"
                        onClick={() => onSelectEvent(peerId)}
                        className="text-[#080F35] hover:text-[#0131CD] font-medium truncate cursor-pointer text-left"
                      >
                        {getEventTitle(peerId)}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteRelation(rel.id);
                        showToast('已移除连线');
                      }}
                      className="p-1 text-[#080F35]/45 hover:text-[#080F35] cursor-pointer shrink-0"
                      title="删除连线"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
