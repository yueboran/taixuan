/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 事件记录与跟踪视图组件 (EventFlowView)
 * 极简重构布局：
 * 1. 左侧：多级目录树，管理分组与事件
 * 2. 右侧：全视区无限画布，映射左侧结构、展示「文字描述 + 平台资源」列表卡片、用箭头连接不同事件
 * 3. 轻编辑：双击卡片或点详情打开极简侧边面板，支持关联「太玄手记」文档、「太玄演阵」画布、网页链接与文件并一键跳转
 */

import React, { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { useEventFlows } from '../../hooks/useEventFlows';
import { UniversalTreeSidebar } from '../common/UniversalTreeSidebar';
import { EventInfiniteCanvas } from '../eventFlow/EventInfiniteCanvas';
import { EventDetailDrawer } from '../eventFlow/EventDetailDrawer';
import { EventResourcePickerModal } from '../eventFlow/EventResourcePickerModal';
import type { EventFlow, EventResource } from '../../types/eventFlow';

export interface EventFlowViewProps {
  onNavigate?: (tab: string) => void;
}

export const EventFlowView: React.FC<EventFlowViewProps> = ({ onNavigate }) => {
  const {
    events,
    folders,
    activeEventId,
    activeEvent,
    setActiveEventId,
    createFolder,
    renameFolder,
    deleteFolder,
    toggleFolderExpand,
    moveEventToFolder,
    createEvent,
    updateEvent,
    deleteEvent,
    relations,
    addRelation,
    updateRelation,
    deleteRelation,
    canvasPositions,
    updateCanvasPositions,
    resetCanvasPositions,
  } = useEventFlows();

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [resourcePickerEventId, setResourcePickerEventId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // 一键新建事件
  const handleDirectCreateEvent = (folderId: string | null = null) => {
    const today = new Date().toISOString().slice(0, 10);
    const created = createEvent({
      title: `${today} 新事件`,
      description: '',
      category: '业务攻坚',
      priority: 'medium',
      folderId: folderId || null,
      tags: ['新事件'],
    });
    setActiveEventId(created.id);
    showToast('已创建新事件并添加到画布');
  };

  // 打开事件详情面板
  const handleOpenEventDetail = (eventId: string) => {
    setActiveEventId(eventId);
    setIsDetailDrawerOpen(true);
  };

  // 给指定事件追加资源
  const handleAddResourceToEvent = (resource: EventResource) => {
    if (!resourcePickerEventId) return;
    const target = events.find((e) => e.id === resourcePickerEventId);
    if (!target) return;
    const existing = target.resources || [];
    updateEvent(target.id, {
      resources: [...existing, resource],
    });
    showToast(`已关联资源《${resource.title}》`);
  };

  // 移除指定事件的资源
  const handleRemoveResourceFromEvent = (eventId: string, resourceId: string) => {
    const target = events.find((e) => e.id === eventId);
    if (!target) return;
    updateEvent(eventId, {
      resources: (target.resources || []).filter((r) => r.id !== resourceId),
    });
    showToast('已移除关联资源');
  };

  const pickerTargetEvent = useMemo(
    () => events.find((e) => e.id === resourcePickerEventId) || null,
    [events, resourcePickerEventId]
  );

  return (
    <div className="taixuan-yanzhen h-full bg-[#E8EFFF] flex flex-col overflow-hidden p-3.5 sm:p-4 relative animate-in fade-in duration-300">
      {/* 实时反馈 Toast（顶部居中偏下，不遮挡画布工具栏） */}
      {toastMessage && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 bg-[#080F35] text-white text-xs px-3.5 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-in fade-in slide-in-from-top-2 pointer-events-none">
          <Check size={14} className="text-[#B9FC01]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 主体工作台：1:1 对齐太玄手记一体式圆角大框架 + 左右分割线 */}
      <div className="flex flex-1 min-h-0 overflow-hidden rounded-2xl border border-[#C9C5FF] bg-[#E8EFFF] shadow-[0_4px_18px_rgba(8,15,53,0.035)]">
        <div
          className={`${
            isSidebarOpen ? 'w-64 sm:w-[288px]' : 'w-14'
          } shrink-0 h-full transition-all duration-300`}
        >
          <UniversalTreeSidebar<EventFlow>
            items={events}
            folders={folders}
            activeId={activeEventId || undefined}
            isOpen={isSidebarOpen}
            onToggleOpen={() => setIsSidebarOpen((prev) => !prev)}
            onSelectItem={(itemOrId: string | EventFlow) => {
              const id = typeof itemOrId === 'string' ? itemOrId : itemOrId.id;
              setActiveEventId(id);
            }}
            onCreateNewItem={(folderId) => handleDirectCreateEvent(folderId ?? null)}
            onDeleteItem={(id) => {
              deleteEvent(id);
              showToast('事件已删除');
            }}
            onCreateFolder={(name, parentId) => {
              createFolder(name, parentId);
              showToast('已新建事件分组');
            }}
            onRenameFolder={(id, newName) => {
              renameFolder(id, newName);
              showToast('已重命名分组');
            }}
            onDeleteFolder={(id) => {
              deleteFolder(id);
              showToast('已删除分组');
            }}
            onToggleFolderExpand={toggleFolderExpand}
            onMoveItemToFolder={(eventId, folderId) => {
              moveEventToFolder(eventId, folderId);
              showToast('已移动事件至目标分组，画布结构已同步');
            }}
            showToast={showToast}
            itemNoun="个事件"
            renderItemTrailing={(event) => (
              <span className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`w-2 h-2 rounded-full ${
                    event.status === 'in_progress' ? 'bg-[#0131CD]' : 'bg-[#B9FC01]'
                  }`}
                  title={event.status === 'in_progress' ? '进行中' : '已完成'}
                />
                <span className="text-[10px] text-[#080F35]/58">
                  {(event.resources || []).length} 资源
                </span>
              </span>
            )}
          />
        </div>

        {/* 右侧：全视区无限画布 + 精简侧边编辑面板（与左侧一体化无缝衔接） */}
        <div className="flex-1 min-w-0 h-full relative overflow-hidden">
          <EventInfiniteCanvas
            events={events}
            folders={folders}
            relations={relations}
            activeEventId={activeEventId}
            canvasPositions={canvasPositions}
            onSelectEvent={(id) => setActiveEventId(id)}
            onOpenEventDetail={handleOpenEventDetail}
            onCreateEventInFolder={(folderId) => handleDirectCreateEvent(folderId)}
            onOpenResourcePicker={(eventId) => setResourcePickerEventId(eventId)}
            onRemoveResource={handleRemoveResourceFromEvent}
            onNavigate={onNavigate}
            onAddRelation={addRelation}
            onUpdateRelation={updateRelation}
            onDeleteRelation={deleteRelation}
            onUpdateCanvasPositions={updateCanvasPositions}
            onResetCanvasPositions={resetCanvasPositions}
            showToast={showToast}
          />

          <EventDetailDrawer
            isOpen={isDetailDrawerOpen}
            event={activeEvent}
            allEvents={events}
            relations={relations}
            onClose={() => setIsDetailDrawerOpen(false)}
            onSelectEvent={(id) => setActiveEventId(id)}
            onUpdateEvent={updateEvent}
            onDeleteEvent={deleteEvent}
            onDeleteRelation={deleteRelation}
            onOpenResourcePicker={(eventId) => setResourcePickerEventId(eventId)}
            onNavigate={onNavigate}
            showToast={showToast}
          />
        </div>
      </div>

      {/* 平台资源关联选择器弹窗 */}
      <EventResourcePickerModal
        isOpen={!!resourcePickerEventId}
        existingResources={pickerTargetEvent?.resources || []}
        onClose={() => setResourcePickerEventId(null)}
        onAddResource={handleAddResourceToEvent}
      />
    </div>
  );
};
