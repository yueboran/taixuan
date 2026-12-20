/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄手记垃圾箱工作台视图 (KnowledgeTrashBinWorkspace.tsx)
 * 核心功能：
 * 1. 软删除隔离区：所有删除的文件安全暂存于此，防止手滑误删；
 * 2. 14 天自动清理保护机制与倒计时提醒（剩余保留天数，逾期自动彻底物理清除）；
 * 3. 一键还原（原目录无缝恢复）与彻底物理抹除（二次确认保障安全）；
 * 4. 一键清空垃圾箱与已删除文件内容快速预览。
 */

import React, { useState, useMemo } from 'react';
import {
  Trash2,
  RotateCcw,
  AlertTriangle,
  Clock,
  Folder,
  Calendar,
  FileText,
  ArrowLeft,
  ShieldAlert,
  Search,
} from 'lucide-react';
import type { KnowledgeDocEntry, KnowledgeFolder } from '../../hooks/useKnowledgeBase';
import { TRASH_RETENTION_DAYS, TRASH_RETENTION_MS } from '../../hooks/useKnowledgeBase';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

interface KnowledgeTrashBinWorkspaceProps {
  trashDocs: KnowledgeDocEntry[];
  folders: KnowledgeFolder[];
  onRestore: (docId: string) => void;
  onPermanentlyDelete: (docId: string) => void;
  onClearAll: () => void;
  onClose: () => void;
  onToast?: (message: string) => void;
}

export const KnowledgeTrashBinWorkspace: React.FC<KnowledgeTrashBinWorkspaceProps> = ({
  trashDocs,
  folders,
  onRestore,
  onPermanentlyDelete,
  onClearAll,
  onClose,
  onToast = () => {},
}) => {
  // 搜索关键字
  const [searchQuery, setSearchQuery] = useState('');

  // 待彻底删除的单篇文档（触发二次确认弹窗）
  const [docToDelete, setDocToDelete] = useState<KnowledgeDocEntry | null>(null);

  // 清空垃圾箱二次确认弹窗
  const [isClearAllModalOpen, setIsClearAllModalOpen] = useState(false);

  // 选中的预览文档
  const [previewDocId, setPreviewDocId] = useState<string | null>(null);

  // 构建目录映射，方便获取原目录名
  const folderMap = useMemo(() => {
    const map = new Map<string, string>();
    folders.forEach((f) => map.set(f.id, f.name));
    return map;
  }, [folders]);

  // 计算剩余保留天数与进度
  const getRemainingTimeInfo = (deletedAt?: number) => {
    if (!deletedAt) {
      return { daysLeft: TRASH_RETENTION_DAYS, isUrgent: false, formattedDate: '未知时间' };
    }
    const elapsed = Date.now() - deletedAt;
    const remainingMs = Math.max(0, TRASH_RETENTION_MS - elapsed);
    const daysLeft = Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
    const isUrgent = daysLeft <= 3;

    const d = new Date(deletedAt);
    const formattedDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(
      2,
      '0'
    )}`;

    return { daysLeft, isUrgent, formattedDate };
  };

  // 根据搜索词过滤垃圾箱文档
  const filteredTrashDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return trashDocs;
    return trashDocs.filter(
      (d) =>
        (d.title || '').toLowerCase().includes(q) ||
        (d.content || '').toLowerCase().includes(q) ||
        (d.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  }, [trashDocs, searchQuery]);

  // 当前选中的预览文档对象
  const previewDoc = useMemo(() => {
    if (!previewDocId) return null;
    return trashDocs.find((d) => d.id === previewDocId) || null;
  }, [trashDocs, previewDocId]);

  return (
    <div className="flex-1 h-full flex flex-col bg-[#E8EFFF] overflow-hidden">
      {/* 顶部导航与操作横幅 */}
      <div className="bg-white border-b border-[#C9C5FF] px-6 py-4 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#080F35]/58 hover:text-[#080F35] hover:bg-[#E8EFFF] transition-colors cursor-pointer"
            title="返回工作区"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="w-8 h-8 rounded-lg bg-[#E8EFFF] text-[#080F35] flex items-center justify-center">
            <Trash2 size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-[#080F35]">垃圾箱</h2>
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[#E8EFFF] text-[#080F35]">
                {trashDocs.length} 篇文档
              </span>
            </div>
            <p className="text-xs text-[#080F35]/58 flex items-center gap-1.5 mt-0.5">
              <Clock size={12} className="text-[#0131CD]" />
              <span>所有删除的文件在此保留 14 天，超期将自动彻底清理</span>
            </p>
          </div>
        </div>

        {/* 顶部功能按钮组 */}
        <div className="flex items-center gap-2">
          {trashDocs.length > 0 && (
            <button
              type="button"
              onClick={() => setIsClearAllModalOpen(true)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#080F35] hover:bg-[#E8EFFF] border border-[#080F35] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={14} />
              <span>清空垃圾箱</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0131CD] text-white hover:bg-[#0131CD] transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <span>返回笔记编辑</span>
          </button>
        </div>
      </div>

      {/* 规则横幅通知 */}
      <div className="mx-6 mt-4 p-3 bg-[#C9C5FF]/80 border border-[#C9C5FF]/80 rounded-xl flex items-start gap-2.5 text-xs text-[#080F35]">
        <ShieldAlert size={16} className="text-[#080F35] shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-semibold">垃圾箱定期清理规则：</span>
          移入垃圾箱的文件将被系统安全保留 <span className="font-semibold text-[#080F35]">14 天</span>
          。在此期间您可以随时点击「恢复」还原到原分类；超过 14
          天后系统将在下次启动或定期轮询时自动彻底抹除磁盘数据，释放存储空间。
        </div>
      </div>

      {/* 搜索与工具栏 */}
      {trashDocs.length > 0 && (
        <div className="mx-6 mt-3 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#080F35]/45" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索垃圾箱中的笔记标题或内容..."
              className="w-full pl-9 pr-3 py-1.5 bg-white border border-[#C9C5FF] rounded-lg text-xs text-[#080F35] placeholder-[#080F35] focus:outline-none focus:border-[#0131CD] focus:ring-1 focus:ring-[#0131CD] transition-all"
            />
          </div>
          <span className="text-xs text-[#080F35]/58">
            共找到 {filteredTrashDocs.length} 项已删除笔记
          </span>
        </div>
      )}

      {/* 垃圾箱主体内容区 */}
      <div className="flex-1 p-6 overflow-y-auto">
        {trashDocs.length === 0 ? (
          /* 空状态 */
          <div className="h-full flex flex-col items-center justify-center text-center p-8">
            <div className="w-16 h-16 rounded-2xl bg-white border border-[#C9C5FF] shadow-xs flex items-center justify-center text-[#080F35]/45 mb-4">
              <Trash2 size={32} />
            </div>
            <h3 className="text-base font-semibold text-[#080F35] mb-1">垃圾箱空空如也</h3>
            <p className="text-xs text-[#080F35]/58 max-w-xs mb-6">
              没有被删除的笔记。在工作区删除的文件都会先暂存到这里，保留 14 天供您随时恢复。
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-[#0131CD] text-white text-xs font-medium rounded-lg hover:bg-[#0131CD] transition-colors cursor-pointer"
            >
              返回工作区写笔记
            </button>
          </div>
        ) : filteredTrashDocs.length === 0 ? (
          /* 搜索无结果 */
          <div className="py-12 text-center text-xs text-[#080F35]/58">
            未匹配到相关已删除笔记，可尝试更换搜索关键词。
          </div>
        ) : (
          /* 卡片网格/列表 */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTrashDocs.map((doc) => {
              const { daysLeft, isUrgent, formattedDate } = getRemainingTimeInfo(doc.deletedAt);
              const folderName = doc.folderId ? folderMap.get(doc.folderId) || '已归档' : '未归档';

              // 提取纯文本预览
              let previewText = doc.content || '';
              if (!previewText && doc.blocks && doc.blocks.length > 0) {
                previewText = doc.blocks
                  .map((b) => (b.content || '').replace(/<[^>]+>/g, ''))
                  .join(' ')
                  .slice(0, 140);
              }

              return (
                <div
                  key={doc.id}
                  onClick={() => setPreviewDocId(doc.id)}
                  className="bg-white border border-[#C9C5FF] rounded-xl p-4 shadow-xs hover:shadow-md hover:border-[#C9C5FF] transition-all flex flex-col justify-between group cursor-pointer"
                  title="点击预览此笔记完整内容"
                >
                  <div>
                    {/* 卡片顶部元数据 */}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="flex items-center gap-1 text-[11px] text-[#080F35]/58 bg-[#E8EFFF] px-2 py-0.5 rounded-md truncate max-w-[140px]">
                        <Folder size={11} className="text-[#080F35]/45" />
                        <span className="truncate">{folderName}</span>
                      </span>

                      {/* 剩余天数胶囊 */}
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                          isUrgent
                            ? 'bg-[#E8EFFF] text-[#080F35] animate-pulse'
                            : 'bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25'
                        }`}
                        title={`将于删除时间算起满 14 天后自动清除`}
                      >
                        <Clock size={10} />
                        <span>剩余 {daysLeft} 天</span>
                      </span>
                    </div>

                    {/* 笔记标题 */}
                    <h4 className="text-sm font-semibold text-[#080F35] line-clamp-1 mb-1.5 group-hover:text-[#0131CD] transition-colors">
                      {doc.title || '无标题笔记'}
                    </h4>

                    {/* 文本摘要 */}
                    <p className="text-xs text-[#080F35]/58 line-clamp-2 leading-relaxed min-h-[36px] mb-3">
                      {previewText ? previewText : '（笔记暂无正文内容）'}
                    </p>
                  </div>

                  {/* 底部信息与操作按钮 */}
                  <div className="pt-3 border-t border-[#E8EFFF] flex items-center justify-between">
                    <span className="text-[10px] text-[#080F35]/45 flex items-center gap-1">
                      <Calendar size={10} />
                      <span>{formattedDate} 删除</span>
                    </span>

                    <div className="flex items-center gap-1">
                      {/* 一键恢复 */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRestore(doc.id);
                          onToast(`已恢复笔记《${doc.title || '无标题'}》`);
                        }}
                        className="px-2.5 py-1 rounded-md text-xs font-medium text-[#080F35] bg-[#B9FC01] hover:bg-[#B9FC01] border border-[#080F35]/25 flex items-center gap-1 transition-colors cursor-pointer"
                        title="还原回原分类目录"
                      >
                        <RotateCcw size={12} />
                        <span>恢复</span>
                      </button>

                      {/* 彻底永久删除 */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDocToDelete(doc);
                        }}
                        className="p-1 rounded-md text-slate-400 hover:text-[#080F35] hover:bg-[#E8EFFF] transition-colors cursor-pointer"
                        title="彻底永久删除（不可恢复）"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 彻底删除单篇二次确认弹窗 */}
      <Modal
        isOpen={Boolean(docToDelete)}
        onClose={() => setDocToDelete(null)}
        title="彻底删除笔记确认"
      >
        <div className="space-y-4">
          <div className="p-3 bg-[#E8EFFF] border border-[#080F35] rounded-xl flex items-start gap-3">
            <AlertTriangle size={20} className="text-[#080F35] shrink-0 mt-0.5" />
            <div className="text-xs text-[#080F35] leading-relaxed">
              您确定要彻底删除笔记
              <strong className="font-semibold text-[#080F35]">
                《{docToDelete?.title || '无标题'}》
              </strong>
              吗？
              <br />
              此操作将同步抹除本地磁盘 JSON 与 Markdown 数据，
              <strong className="font-semibold text-[#080F35]">不可恢复</strong>。
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setDocToDelete(null)}>
              取消
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (docToDelete) {
                  onPermanentlyDelete(docToDelete.id);
                  onToast(`已彻底删除笔记《${docToDelete.title || '无标题'}》`);
                  setDocToDelete(null);
                }
              }}
            >
              彻底删除
            </Button>
          </div>
        </div>
      </Modal>

      {/* 清空垃圾箱二次确认弹窗 */}
      <Modal
        isOpen={isClearAllModalOpen}
        onClose={() => setIsClearAllModalOpen(false)}
        title="清空垃圾箱确认"
      >
        <div className="space-y-4">
          <div className="p-3 bg-[#E8EFFF] border border-[#080F35] rounded-xl flex items-start gap-3">
            <AlertTriangle size={20} className="text-[#080F35] shrink-0 mt-0.5" />
            <div className="text-xs text-[#080F35] leading-relaxed">
              您确定要清空垃圾箱中的全部
              <strong className="font-semibold text-[#080F35]"> {trashDocs.length} 篇 </strong>
              笔记吗？
              <br />
              所有已删除笔记将从本地磁盘中彻底物理清除，
              <strong className="font-semibold text-[#080F35]">无法找回</strong>。
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setIsClearAllModalOpen(false)}>
              取消
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                onClearAll();
                onToast('已清空垃圾箱');
                setIsClearAllModalOpen(false);
              }}
            >
              清空全部
            </Button>
          </div>
        </div>
      </Modal>

      {/* 笔记详情只读预览模态框 */}
      {previewDoc && (
        <Modal
          isOpen={Boolean(previewDoc)}
          onClose={() => setPreviewDocId(null)}
          title={`笔记预览：《${previewDoc.title || '无标题'}》`}
          maxWidth="max-w-4xl"
        >
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
            {/* 顶部处于垃圾箱的醒目标签与快捷操作 */}
            <div className="p-3 bg-[#C9C5FF] border border-[#C9C5FF] rounded-xl flex items-center justify-between gap-3 text-xs text-[#080F35]">
              <div className="flex items-center gap-2">
                <AlertTriangle size={16} className="text-[#080F35] shrink-0" />
                <span>
                  当前笔记处于垃圾箱中（{getRemainingTimeInfo(previewDoc.deletedAt).daysLeft} 天后将自动清理），内容为只读状态。
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    onRestore(previewDoc.id);
                    onToast(`已恢复笔记《${previewDoc.title || '无标题'}》`);
                    setPreviewDocId(null);
                  }}
                  className="flex items-center gap-1 bg-[#B9FC01] hover:bg-[#B9FC01]"
                >
                  <RotateCcw size={12} />
                  <span>立即恢复</span>
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    const toDelete = previewDoc;
                    setPreviewDocId(null);
                    setDocToDelete(toDelete);
                  }}
                  className="flex items-center gap-1"
                >
                  <Trash2 size={12} />
                  <span>彻底删除</span>
                </Button>
              </div>
            </div>

            {/* 笔记标题与元信息 */}
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-xl font-bold text-slate-800">{previewDoc.title || '无标题'}</h2>
              <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-400">
                <span>原归档：{previewDoc.folderId ? folderMap.get(previewDoc.folderId) || '已归档' : '未归档'}</span>
                <span>创建日期：{previewDoc.date || '未知'}</span>
                {previewDoc.tags && previewDoc.tags.length > 0 && (
                  <div className="flex items-center gap-1">
                    {previewDoc.tags.map((t) => (
                      <span key={t} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 笔记主体内容渲染 */}
            <div className="text-sm text-slate-700 leading-relaxed space-y-3">
              {Array.isArray(previewDoc.blocks) && previewDoc.blocks.length > 0 ? (
                previewDoc.blocks.map((block) => (
                  <div key={block.id} className="py-0.5">
                    {block.type === 'heading' ? (
                      <h3
                        className={`font-bold text-slate-800 ${
                          block.meta?.level === 1 ? 'text-lg mt-3' : block.meta?.level === 3 ? 'text-sm' : 'text-base mt-2'
                        }`}
                      >
                        {block.content}
                      </h3>
                    ) : block.type === 'code' ? (
                      <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-xs font-mono overflow-x-auto">
                        <code>{block.content}</code>
                      </pre>
                    ) : block.type === 'quote' ? (
                      <blockquote className="border-l-4 border-[#0131CD] pl-3 py-1 italic bg-[#E8EFFF]/40 rounded-r text-slate-600">
                        {block.content}
                      </blockquote>
                    ) : block.type === 'todo' ? (
                      <div className="flex items-center gap-2">
                        <input type="checkbox" checked={Boolean(block.meta?.checked)} readOnly className="rounded" />
                        <span className={block.meta?.checked ? 'line-through text-slate-400' : ''}>{block.content}</span>
                      </div>
                    ) : block.type === 'image' ? (
                      <div className="flex flex-col items-center py-2">
                        <img src={block.content} alt={block.meta?.caption || '图片'} className="max-h-80 rounded-lg object-contain shadow-xs" />
                        {block.meta?.caption && <span className="text-xs text-slate-400 mt-1">{block.meta.caption}</span>}
                      </div>
                    ) : (
                      <div
                        dangerouslySetInnerHTML={{
                          __html: (block.content || '').replace(/\n/g, '<br/>'),
                        }}
                      />
                    )}
                  </div>
                ))
              ) : (
                <div className="whitespace-pre-wrap">{previewDoc.content || '（暂无正文）'}</div>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
