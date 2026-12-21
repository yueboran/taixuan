/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 产品多模态分类资源高级预览中枢 (ProductResourceViewerModal)
 * 深度支持 图（图纸/设计）、文（PRD/规格）、视频（Demo/讲解）、表格（BOM/定价）交互预览与管理
 */

import React, { useState, useMemo } from 'react';
import {
  Image as ImageIcon,
  FileText,
  Video,
  Table as TableIcon,
  X,
  Search,
  ExternalLink,
  Copy,
  Check,
  Play,
  Layers,
  Sparkles,
  Tag,
  Clock,
  Plus,
  Trash2,
  Maximize2,
  FileSpreadsheet,
  Film,
  Compass,
} from 'lucide-react';
import {
  ProductPrototype,
  ProductResourceItem,
  ProductResourceType,
} from './businessMvpTypes';

interface ProductResourceViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: ProductPrototype;
  initialResourceId?: string;
  initialType?: ProductResourceType | 'all';
  onUpdateProductResources?: (updatedResources: ProductResourceItem[]) => void;
}

const RESOURCE_TYPE_CONFIG: Record<
  ProductResourceType,
  { label: string; icon: React.ReactNode; bg: string; color: string; border: string }
> = {
  image: {
    label: '效果图与图纸',
    icon: <ImageIcon size={14} />,
    bg: 'bg-[#E8EFFF]',
    color: 'text-[#0131CD]',
    border: 'border-[#C9C5FF]',
  },
  document: {
    label: '规格说明与PRD',
    icon: <FileText size={14} />,
    bg: 'bg-[#B9FC01]',
    color: 'text-[#080F35]',
    border: 'border-[#080F35]/25',
  },
  video: {
    label: '演示视频与Demo',
    icon: <Video size={14} />,
    bg: 'bg-[#C9C5FF]',
    color: 'text-[#0131CD]',
    border: 'border-[#C9C5FF]',
  },
  table: {
    label: '参数表与BOM清单',
    icon: <TableIcon size={14} />,
    bg: 'bg-[#C9C5FF]',
    color: 'text-[#080F35]',
    border: 'border-[#C9C5FF]',
  },
};

export const ProductResourceViewerModal: React.FC<ProductResourceViewerModalProps> = ({
  isOpen,
  onClose,
  product,
  initialResourceId,
  initialType = 'all',
  onUpdateProductResources,
}) => {
  const resources = product.resources || [];

  // 当前分类筛选 Tab
  const [activeTypeTab, setActiveTypeTab] = useState<ProductResourceType | 'all'>(initialType);

  // 资源内快速关键词搜索
  const [searchKeyword, setSearchKeyword] = useState('');

  // 当前选中的资源 ID
  const [selectedResourceId, setSelectedResourceId] = useState<string>(() => {
    if (initialResourceId) return initialResourceId;
    return resources[0]?.id || '';
  });

  // 文档复制状态反馈
  const [copiedDoc, setCopiedDoc] = useState(false);

  // 表格内部行搜索关键词
  const [tableSearchKeyword, setTableSearchKeyword] = useState('');

  // 新建资源小弹窗状态
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newResType, setNewResType] = useState<ProductResourceType>('image');
  const [newResTitle, setNewResTitle] = useState('');
  const [newResDesc, setNewResDesc] = useState('');
  const [newResUrl, setNewResUrl] = useState('');
  const [newResDocText, setNewResDocText] = useState('');
  const [newResVideoDuration, setNewResVideoDuration] = useState('01:30');

  // 根据类型与关键词过滤左侧资源列表
  const filteredResources = useMemo(() => {
    return resources.filter((res) => {
      if (activeTypeTab !== 'all' && res.type !== activeTypeTab) return false;
      if (searchKeyword.trim()) {
        const q = searchKeyword.toLowerCase();
        const matchTitle = res.title.toLowerCase().includes(q);
        const matchDesc = res.description?.toLowerCase().includes(q);
        const matchTags = res.tags?.some((t) => t.toLowerCase().includes(q));
        if (!matchTitle && !matchDesc && !matchTags) return false;
      }
      return true;
    });
  }, [resources, activeTypeTab, searchKeyword]);

  // 当前活跃查看的资源条目
  const activeResource = useMemo(() => {
    return (
      filteredResources.find((r) => r.id === selectedResourceId) ||
      filteredResources[0] ||
      resources[0] ||
      null
    );
  }, [filteredResources, selectedResourceId, resources]);

  // 复制文档内容
  const handleCopyDoc = (text?: string) => {
    if (!text) return;
    void navigator.clipboard.writeText(text);
    setCopiedDoc(true);
    setTimeout(() => setCopiedDoc(false), 2000);
  };

  // 添加新分类资源提交
  const handleAddNewResource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newResTitle.trim()) return;

    let tableCols: any[] | undefined = undefined;
    let tableRows: any[] | undefined = undefined;

    if (newResType === 'table') {
      tableCols = [
        { key: 'item', label: '项目名称', width: '150px' },
        { key: 'spec', label: '规格说明', width: '200px' },
        { key: 'qty', label: '数量', width: '80px', align: 'center' },
        { key: 'cost', label: '金额 (元)', width: '120px', align: 'right' },
      ];
      tableRows = [
        { item: '样品打样物料', spec: '标准工业规格', qty: 1, cost: '¥350' },
        { item: '配套包装套件', spec: '牛皮纸环保定制版', qty: 10, cost: '¥80' },
      ];
    }

    const newItem: ProductResourceItem = {
      id: 'res-' + Date.now(),
      type: newResType,
      title: newResTitle.trim(),
      description: newResDesc.trim() || undefined,
      url: newResUrl.trim() || (newResType === 'image' ? 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=80' : undefined),
      thumbnail: newResType === 'image' || newResType === 'video' ? newResUrl.trim() || 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=400&q=80' : undefined,
      docContent: newResType === 'document' ? newResDocText.trim() || `# ${newResTitle}\n\n该文档为 ${product.name} 补充技术与交付规范。\n\n- 重点一：极简验证\n- 重点二：高保真交付` : undefined,
      docFormat: 'markdown',
      videoDuration: newResType === 'video' ? newResVideoDuration.trim() || '01:00' : undefined,
      videoResolution: newResType === 'video' ? '1080P' : undefined,
      tableColumns: tableCols,
      tableRows: tableRows,
      tags: ['新增资产'],
      createdAt: new Date().toISOString().slice(0, 10),
    };

    const nextList = [...resources, newItem];
    if (onUpdateProductResources) {
      onUpdateProductResources(nextList);
    }
    setSelectedResourceId(newItem.id);
    setIsAddModalOpen(false);
    setNewResTitle('');
    setNewResDesc('');
    setNewResUrl('');
    setNewResDocText('');
  };

  // 删除当前资源
  const handleDeleteResource = (resId: string) => {
    if (!window.confirm('确认删除该分类资源吗？')) return;
    const nextList = resources.filter((r) => r.id !== resId);
    if (onUpdateProductResources) {
      onUpdateProductResources(nextList);
    }
    if (selectedResourceId === resId) {
      setSelectedResourceId(nextList[0]?.id || '');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/70 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-6xl h-[92vh] max-h-[880px] bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* 顶部中枢栏 */}
        <div className="px-6 py-4 border-b border-slate-150 bg-gradient-to-r from-slate-50 via-white to-[#E8EFFF]/30 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0131CD] text-white flex items-center justify-center shadow-md shadow-[#0131CD]">
              <Layers size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
                  {product.name}
                </h2>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]">
                  多模态资产库
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                包含图纸原型、PRD规格文档、演示视频与数据BOM表 · 共计 {resources.length} 项分类资源
              </p>
            </div>
          </div>

          {/* 顶部右侧控制：分类资源 Tab 胶囊切换 + 关闭按钮 */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80 text-xs">
              <button
                type="button"
                onClick={() => setActiveTypeTab('all')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                  activeTypeTab === 'all'
                    ? 'bg-white text-slate-900 font-bold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                全部 ({resources.length})
              </button>

              {(['image', 'document', 'video', 'table'] as const).map((type) => {
                const count = resources.filter((r) => r.type === type).length;
                const cfg = RESOURCE_TYPE_CONFIG[type];
                const isActive = activeTypeTab === type;

                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setActiveTypeTab(type)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                      isActive
                        ? 'bg-white text-slate-900 font-bold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span className={isActive ? 'text-[#0131CD]' : 'text-slate-400'}>
                      {cfg.icon}
                    </span>
                    <span>{cfg.label.split('与')[0]}</span>
                    <span className="text-[10px] opacity-75 font-mono">({count})</span>
                  </button>
                );
              })}
            </div>

            {/* 添加资源按钮 */}
            {onUpdateProductResources && (
              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs cursor-pointer transition-all"
              >
                <Plus size={14} />
                <span>新增资源</span>
              </button>
            )}

            {/* 关闭按钮 */}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors"
              title="关闭"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* 主体交互视窗：左侧条目抽屉 (w-80) + 右侧大画幅交互呈现区 (flex-1) */}
        <div className="flex-1 flex overflow-hidden">
          {/* 左侧：分类条目列表 */}
          <div className="w-80 shrink-0 border-r border-slate-150 bg-slate-50/60 flex flex-col justify-between">
            {/* 搜寻框 */}
            <div className="p-3 border-b border-slate-150">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  placeholder="检索图、文、视频与表单…"
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-[#0131CD] placeholder-slate-400"
                />
              </div>
            </div>

            {/* 资源条目单列卡片 */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 scrollbar-thin scrollbar-thumb-slate-200">
              {filteredResources.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs space-y-2">
                  <Compass size={28} className="mx-auto text-slate-300" />
                  <p>未匹配到相关分类资源</p>
                </div>
              ) : (
                filteredResources.map((res) => {
                  const isSelected = activeResource?.id === res.id;
                  const cfg = RESOURCE_TYPE_CONFIG[res.type];

                  return (
                    <div
                      key={res.id}
                      onClick={() => setSelectedResourceId(res.id)}
                      className={`relative p-3 rounded-2xl border transition-all cursor-pointer flex flex-col gap-2 group ${
                        isSelected
                          ? 'bg-white border-[#0131CD] shadow-md ring-2 ring-[#0131CD]/20'
                          : 'bg-white/80 border-slate-200/80 hover:bg-white hover:border-slate-300 hover:shadow-xs'
                      }`}
                    >
                      {/* 选中态侧彩条 */}
                      {isSelected && (
                        <div className="absolute left-0 top-3 bottom-3 w-1 bg-gradient-to-b from-[#0131CD] to-[#C9C5FF] rounded-r" />
                      )}

                      <div className="flex items-start gap-2.5">
                        {/* 类型小微标 */}
                        <div
                          className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 border ${cfg.bg} ${cfg.color} ${cfg.border}`}
                        >
                          {cfg.icon}
                        </div>

                        <div className="flex-1 min-w-0">
                          <h4
                            className={`text-xs font-bold truncate leading-snug ${
                              isSelected ? 'text-[#080F35] font-extrabold' : 'text-slate-800'
                            }`}
                            title={res.title}
                          >
                            {res.title}
                          </h4>
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            {res.description || cfg.label}
                          </p>
                        </div>
                      </div>

                      {/* 底部属性胶囊 */}
                      <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-100">
                        <span className="flex items-center gap-1">
                          <Clock size={10} />
                          <span>{res.createdAt || '近期归档'}</span>
                        </span>
                        {res.type === 'video' && res.videoDuration && (
                          <span className="font-semibold text-[#0131CD] bg-[#C9C5FF] px-1.5 py-0.2 rounded border border-[#C9C5FF]">
                            {res.videoDuration}
                          </span>
                        )}
                        {res.type === 'table' && res.tableRows && (
                          <span className="font-semibold text-[#080F35] bg-[#C9C5FF] px-1.5 py-0.2 rounded border border-[#C9C5FF]">
                            {res.tableRows.length} 行数据
                          </span>
                        )}
                        {res.type === 'document' && (
                          <span className="text-[#080F35] font-medium">PRD/文档</span>
                        )}
                        {res.type === 'image' && (
                          <span className="text-[#0131CD] font-medium">高保真设计</span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* 左侧底栏统计 */}
            <div className="p-3 border-t border-slate-200 bg-white/60 text-[11px] text-slate-500 flex items-center justify-between">
              <span>当前展示：{filteredResources.length} 项</span>
              <span className="text-slate-400">支持缩放/阅读/播放</span>
            </div>
          </div>

          {/* 右侧：沉浸式多模态大画幅交互预览区 */}
          <div className="flex-1 overflow-y-auto bg-slate-100/50 p-6 flex flex-col">
            {activeResource ? (
              <div className="flex-1 flex flex-col space-y-4">
                {/* 资源头卡 */}
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border ${
                        RESOURCE_TYPE_CONFIG[activeResource.type].bg
                      } ${RESOURCE_TYPE_CONFIG[activeResource.type].color} ${
                        RESOURCE_TYPE_CONFIG[activeResource.type].border
                      }`}
                    >
                      {RESOURCE_TYPE_CONFIG[activeResource.type].icon}
                      <span>{RESOURCE_TYPE_CONFIG[activeResource.type].label}</span>
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        {activeResource.title}
                      </h3>
                      {activeResource.description && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          {activeResource.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 动作按钮：外链、复制或删除 */}
                  <div className="flex items-center gap-2">
                    {activeResource.url && (
                      <a
                        href={activeResource.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-600 hover:text-[#0131CD] hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <ExternalLink size={13} />
                        <span>新窗口打开</span>
                      </a>
                    )}
                    {activeResource.type === 'document' && activeResource.docContent && (
                      <button
                        type="button"
                        onClick={() => handleCopyDoc(activeResource.docContent)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs cursor-pointer transition-all"
                      >
                        {copiedDoc ? <Check size={13} className="text-[#080F35]" /> : <Copy size={13} />}
                        <span>{copiedDoc ? '已复制正文' : '复制文档内容'}</span>
                      </button>
                    )}
                    {onUpdateProductResources && (
                      <button
                        type="button"
                        onClick={() => handleDeleteResource(activeResource.id)}
                        className="p-2 rounded-xl text-slate-400 hover:text-[#080F35] hover:bg-[#E8EFFF] transition-colors cursor-pointer"
                        title="删除该资产"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>

                {/* 核心内容多模态根据类型渲染 */}
                <div className="flex-1 min-h-[460px] bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
                  {/* 1. 图（Image）预览 */}
                  {activeResource.type === 'image' && (
                    <div className="flex-1 flex flex-col">
                      <div className="flex-1 bg-slate-950/95 flex items-center justify-center p-4 relative group/img overflow-hidden min-h-[420px]">
                        <img
                          src={activeResource.url || activeResource.thumbnail}
                          alt={activeResource.title}
                          className="max-h-[500px] max-w-full object-contain rounded-xl shadow-2xl transition-transform duration-300 group-hover/img:scale-[1.02]"
                        />
                        <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white/80 text-xs pointer-events-none">
                          <span className="bg-black/60 px-3 py-1 rounded-full backdrop-blur-md">
                            原图分辨率适配 · 支持右键保存或放大查看
                          </span>
                          {activeResource.tags && (
                            <div className="flex gap-1.5 pointer-events-auto">
                              {activeResource.tags.map((t) => (
                                <span key={t} className="bg-white/20 px-2 py-0.5 rounded-md text-[10px]">
                                  #{t}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 2. 文（Document）预览 */}
                  {activeResource.type === 'document' && (
                    <div className="flex-1 flex flex-col p-6 overflow-y-auto">
                      <div className="max-w-3xl mx-auto w-full space-y-4">
                        <div className="pb-4 border-b border-slate-150">
                          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
                            {activeResource.title}
                          </h1>
                          <div className="flex items-center gap-3 text-xs text-slate-400 mt-2">
                            <span>格式: Markdown</span>
                            <span>·</span>
                            <span>归档日期: {activeResource.createdAt || '2026-10-25'}</span>
                            <span>·</span>
                            <span>字数预估: {activeResource.docContent?.length || 0} 字</span>
                          </div>
                        </div>

                        {/* 文档排版阅读器 */}
                        <div className="prose prose-slate max-w-none text-slate-800 text-sm leading-relaxed whitespace-pre-wrap font-sans">
                          {activeResource.docContent || '暂无文档正文'}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 3. 视频（Video）预览 */}
                  {activeResource.type === 'video' && (
                    <div className="flex-1 flex flex-col bg-slate-950 text-white">
                      <div className="flex-1 flex items-center justify-center p-6 relative">
                        {activeResource.url ? (
                          <div className="w-full max-w-4xl aspect-video rounded-2xl overflow-hidden shadow-2xl bg-black border border-white/10 relative">
                            <video
                              src={activeResource.url}
                              controls
                              poster={activeResource.thumbnail}
                              className="w-full h-full object-contain"
                            >
                              您的浏览器不支持原生视频播放
                            </video>
                          </div>
                        ) : (
                          <div className="text-center space-y-3">
                            <Film size={48} className="mx-auto text-slate-600" />
                            <p className="text-sm text-slate-400">视频流未配置有效播放地址</p>
                          </div>
                        )}
                      </div>

                      <div className="px-6 py-3 bg-slate-900/90 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#0131CD] animate-pulse" />
                          <span>视频清晰度: {activeResource.videoResolution || '1080P 60FPS'}</span>
                          <span>· 时长: {activeResource.videoDuration || '01:30'}</span>
                        </div>
                        <span>已启用硬件加速解码渲染</span>
                      </div>
                    </div>
                  )}

                  {/* 4. 表格数据（Table）预览 */}
                  {activeResource.type === 'table' && (
                    <div className="flex-1 flex flex-col">
                      {/* 表格内搜索与汇总条 */}
                      <div className="p-4 border-b border-slate-150 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="relative">
                            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                              type="text"
                              value={tableSearchKeyword}
                              onChange={(e) => setTableSearchKeyword(e.target.value)}
                              placeholder="按行关键词快速过滤数据…"
                              className="w-64 pl-8 pr-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-[#0131CD]"
                            />
                          </div>
                          <span className="text-xs text-slate-500">
                            共计 {activeResource.tableRows?.length || 0} 行记录
                          </span>
                        </div>

                        {activeResource.tags && (
                          <div className="flex items-center gap-1.5">
                            {activeResource.tags.map((tag) => (
                              <span
                                key={tag}
                                className="px-2 py-0.5 rounded-full bg-[#C9C5FF] text-[#080F35] text-[11px] font-medium border border-[#C9C5FF]"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* 结构化表格内容 */}
                      <div className="flex-1 overflow-auto p-4 scrollbar-thin scrollbar-thumb-slate-200">
                        {activeResource.tableColumns && activeResource.tableRows ? (
                          <table className="w-full text-xs text-left border-collapse">
                            <thead>
                              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-700 font-bold sticky top-0">
                                <th className="p-2.5 text-center w-12 text-slate-400">#</th>
                                {activeResource.tableColumns.map((col) => (
                                  <th
                                    key={col.key}
                                    style={{ width: col.width }}
                                    className={`p-2.5 ${
                                      col.align === 'right'
                                        ? 'text-right'
                                        : col.align === 'center'
                                        ? 'text-center'
                                        : 'text-left'
                                    }`}
                                  >
                                    {col.label}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {activeResource.tableRows
                                .filter((row) => {
                                  if (!tableSearchKeyword.trim()) return true;
                                  return Object.values(row).some((val) =>
                                    String(val).toLowerCase().includes(tableSearchKeyword.toLowerCase())
                                  );
                                })
                                .map((row, idx) => (
                                  <tr
                                    key={idx}
                                    className="hover:bg-[#E8EFFF]/40 transition-colors group/row"
                                  >
                                    <td className="p-2.5 text-center text-slate-400 font-mono text-[11px]">
                                      {idx + 1}
                                    </td>
                                    {activeResource.tableColumns!.map((col) => (
                                      <td
                                        key={col.key}
                                        className={`p-2.5 text-slate-800 font-medium ${
                                          col.align === 'right'
                                            ? 'text-right font-mono'
                                            : col.align === 'center'
                                            ? 'text-center'
                                            : 'text-left'
                                        }`}
                                      >
                                        {row[col.key] !== undefined ? String(row[col.key]) : '—'}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        ) : (
                          <div className="py-12 text-center text-slate-400 text-xs">
                            暂无结构化表格字段定义
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-slate-400 text-xs">
                请从左侧选择需要预览的分类资源
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 新增分类资源微模态窗 */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-150">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Plus size={16} className="text-[#0131CD]" />
                <span>为「{product.name}」添加新分类资源</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAddNewResource} className="space-y-3.5 text-xs">
              {/* 资源类型选择 */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1.5">资源分类形态：</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['image', 'document', 'video', 'table'] as const).map((t) => {
                    const cfg = RESOURCE_TYPE_CONFIG[t];
                    const isChecked = newResType === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setNewResType(t)}
                        className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                          isChecked
                            ? `${cfg.bg} ${cfg.color} ${cfg.border} font-bold ring-2 ring-[#0131CD]/20`
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {cfg.icon}
                        <span className="text-[11px]">{cfg.label.split('与')[0]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 资源标题 */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">资源标题：</label>
                <input
                  type="text"
                  required
                  placeholder="例如：系统硬件拓扑架构图 / 交付SOP文档 / 选型BOM表"
                  value={newResTitle}
                  onChange={(e) => setNewResTitle(e.target.value)}
                  className="w-full p-2 rounded-lg border border-slate-200 text-xs focus:border-[#0131CD] focus:outline-none"
                />
              </div>

              {/* 描述说明 */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">资源描述说明：</label>
                <input
                  type="text"
                  placeholder="一句话说明该资源的核心作用与验证目的"
                  value={newResDesc}
                  onChange={(e) => setNewResDesc(e.target.value)}
                  className="w-full p-2 rounded-lg border border-slate-200 text-xs focus:border-[#0131CD] focus:outline-none"
                />
              </div>

              {/* 根据类型特定输入 */}
              {(newResType === 'image' || newResType === 'video') && (
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {newResType === 'image' ? '图片 URL 链接：' : '视频 URL 播放地址：'}
                  </label>
                  <input
                    type="text"
                    placeholder="https://..."
                    value={newResUrl}
                    onChange={(e) => setNewResUrl(e.target.value)}
                    className="w-full p-2 rounded-lg border border-slate-200 text-xs focus:border-[#0131CD] focus:outline-none font-mono"
                  />
                </div>
              )}

              {newResType === 'document' && (
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">文档正文内容 (Markdown)：</label>
                  <textarea
                    rows={4}
                    placeholder="# 文档标题\n\n- 核心内容..."
                    value={newResDocText}
                    onChange={(e) => setNewResDocText(e.target.value)}
                    className="w-full p-2 rounded-lg border border-slate-200 text-xs focus:border-[#0131CD] focus:outline-none font-mono resize-none"
                  />
                </div>
              )}

              {newResType === 'video' && (
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">视频预估时长：</label>
                  <input
                    type="text"
                    placeholder="01:45"
                    value={newResVideoDuration}
                    onChange={(e) => setNewResVideoDuration(e.target.value)}
                    className="w-full p-2 rounded-lg border border-slate-200 text-xs focus:border-[#0131CD] focus:outline-none"
                  />
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-150">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#0131CD] hover:bg-[#0131CD] text-white font-semibold cursor-pointer shadow-xs transition-colors"
                >
                  确认添加
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
