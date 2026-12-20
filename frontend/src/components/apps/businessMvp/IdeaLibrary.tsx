/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 商业MVP实验室：想法库 (Idea Hub)
 */

import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Star,
  Sparkles,
  FlaskConical,
  Filter,
  LayoutGrid,
  List,
  Tag,
  ArrowRight,
  Trash2,
  Edit3,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Briefcase,
  X,
} from 'lucide-react';
import {
  BusinessIdea,
  BusinessType,
  BusinessStage,
  UncertaintyLevel,
} from './businessMvpTypes';
import { BUSINESS_TYPE_MAP } from './businessMvpData';

interface IdeaLibraryProps {
  ideas: BusinessIdea[];
  onSelectIdea: (idea: BusinessIdea) => void;
  onOpenAnalysis: (idea: BusinessIdea) => void;
  onOpenAddExperiment: (idea: BusinessIdea) => void;
  onSaveIdea: (idea: BusinessIdea) => void;
  onDeleteIdea: (id: string) => void;
  onToggleStar: (id: string) => void;
}

// 推进阶段中文字典
const STAGE_MAP: Record<BusinessStage, { label: string; bg: string; color: string }> = {
  explore: { label: '探索阶段', bg: '#E8EFFF', color: 'rgba(8, 15, 53, 0.72)' },
  hypothesis: { label: '假设提炼', bg: '#C9C5FF', color: '#080F35' },
  experiment: { label: '实验推进', bg: '#E8EFFF', color: '#0131CD' },
  validation: { label: '商业验证', bg: '#B9FC01', color: '#080F35' },
  archived: { label: '已搁置', bg: '#E8EFFF', color: 'rgba(8, 15, 53, 0.58)' },
};

// 不确定性等级字典
const UNCERTAINTY_MAP: Record<UncertaintyLevel, { label: string; color: string; border: string }> = {
  high: { label: '高不确定性', color: '#080F35', border: '#080F35' },
  medium: { label: '中不确定性', color: '#080F35', border: '#C9C5FF' },
  low: { label: '低不确定性 (已收敛)', color: '#B9FC01', border: '#B9FC01' },
};

export const IdeaLibrary: React.FC<IdeaLibraryProps> = ({
  ideas,
  onSelectIdea,
  onOpenAnalysis,
  onOpenAddExperiment,
  onSaveIdea,
  onDeleteIdea,
  onToggleStar,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedStage, setSelectedStage] = useState<string>('all');
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // 新建/编辑弹窗状态
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIdea, setEditingIdea] = useState<Partial<BusinessIdea> | null>(null);

  // 过滤后的想法列表
  const filteredIdeas = useMemo(() => {
    return ideas.filter((item) => {
      if (onlyStarred && !item.isStarred) return false;
      if (selectedType !== 'all' && item.type !== selectedType) return false;
      if (selectedStage !== 'all' && item.stage !== selectedStage) return false;
      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase();
      const matchTitle = item.title.toLowerCase().includes(q);
      const matchOneLiner = item.oneLiner.toLowerCase().includes(q);
      const matchPain = item.painPoint.toLowerCase().includes(q);
      const matchUser = item.targetUser.toLowerCase().includes(q);
      const matchTags = item.tags.some((t) => t.toLowerCase().includes(q));
      return matchTitle || matchOneLiner || matchPain || matchUser || matchTags;
    });
  }, [ideas, searchQuery, selectedType, selectedStage, onlyStarred]);

  // 打开新建弹窗
  const handleOpenCreate = () => {
    setEditingIdea({
      id: 'idea-' + Date.now(),
      title: '',
      oneLiner: '',
      type: 'b2b-software',
      tags: [],
      targetUser: '',
      painPoint: '',
      stage: 'explore',
      uncertainty: 'high',
      isStarred: false,
      createdAt: new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    setIsModalOpen(true);
  };

  // 打开编辑弹窗
  const handleOpenEdit = (item: BusinessIdea, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingIdea({ ...item });
    setIsModalOpen(true);
  };

  // 提交保存想法
  const handleSubmitSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIdea || !editingIdea.title?.trim()) return;

    const finalIdea: BusinessIdea = {
      ...editingIdea,
      factLevel: editingIdea.factLevel ?? 'question',
      id: editingIdea.id || 'idea-' + Date.now(),
      title: editingIdea.title.trim(),
      oneLiner: editingIdea.oneLiner?.trim() || '',
      type: (editingIdea.type as BusinessType) || 'other',
      tags: editingIdea.tags || [],
      targetUser: editingIdea.targetUser?.trim() || '',
      painPoint: editingIdea.painPoint?.trim() || '',
      stage: (editingIdea.stage as BusinessStage) || 'explore',
      uncertainty: (editingIdea.uncertainty as UncertaintyLevel) || 'high',
      isStarred: !!editingIdea.isStarred,
      createdAt: editingIdea.createdAt || new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString().slice(0, 10),
      analysis: editingIdea.analysis,
      canvas: editingIdea.canvas,
    };

    onSaveIdea(finalIdea);
    setIsModalOpen(false);
    setEditingIdea(null);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* 顶部控制栏：搜索、筛选、视图模式与新增按钮 */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-lg border border-[#C9C5FF]">
        <div className="flex items-center gap-3 flex-1 min-w-[280px]">
          {/* 搜索框 */}
          <div className="relative flex-1 max-w-md">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#080F35]/58"
            />
            <input
              type="text"
              placeholder="搜索商业想法、痛点、目标用户或标签..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#E8EFFF] border border-transparent focus:border-[#080F35] focus:bg-white text-[13px] rounded-md pl-9 pr-3 py-1.5 outline-none transition-all placeholder:text-[#080F35]/45"
            />
          </div>

          {/* 商业类型下拉筛选 */}
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="bg-[#E8EFFF] border border-transparent focus:border-[#080F35] text-[13px] text-[#080F35] rounded-md px-2.5 py-1.5 outline-none cursor-pointer"
          >
            <option value="all">所有商业类型</option>
            {Object.entries(BUSINESS_TYPE_MAP).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>

          {/* 阶段筛选 */}
          <select
            value={selectedStage}
            onChange={(e) => setSelectedStage(e.target.value)}
            className="bg-[#E8EFFF] border border-transparent focus:border-[#080F35] text-[13px] text-[#080F35] rounded-md px-2.5 py-1.5 outline-none cursor-pointer"
          >
            <option value="all">所有推进阶段</option>
            {Object.entries(STAGE_MAP).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>

          {/* 仅看收藏星标 */}
          <button
            type="button"
            onClick={() => setOnlyStarred(!onlyStarred)}
            className={`mvp-btn mvp-btn-sm ${
              onlyStarred
                ? 'bg-[#C9C5FF] text-[#080F35] border-[#C9C5FF]'
                : 'mvp-btn-secondary'
            }`}
          >
            <Star size={13} className={onlyStarred ? 'fill-[#080F35]' : ''} />
            <span>收藏星标</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* 视图切换 */}
          <div className="flex items-center bg-[#E8EFFF] p-0.5 rounded-md border border-[#C9C5FF]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded text-xs ${
                viewMode === 'grid'
                  ? 'bg-white text-[#080F35] shadow-xs'
                  : 'text-[#080F35]/58 hover:text-[#080F35]'
              }`}
              title="卡片网格视图"
            >
              <LayoutGrid size={14} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded text-xs ${
                viewMode === 'table'
                  ? 'bg-white text-[#080F35] shadow-xs'
                  : 'text-[#080F35]/58 hover:text-[#080F35]'
              }`}
              title="紧凑表格视图"
            >
              <List size={14} />
            </button>
          </div>

          {/* 记录新灵感 */}
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mvp-btn mvp-btn-primary"
          >
            <Plus size={14} />
            <span>记录新灵感</span>
          </button>
        </div>
      </div>

      {/* 想法列表展示 */}
      {filteredIdeas.length === 0 ? (
        <div className="bg-white rounded-lg border border-[#C9C5FF] p-12 text-center">
          <HelpCircle size={36} className="mx-auto text-[#080F35]/45 mb-3" />
          <h3 className="text-sm font-semibold text-[#080F35] mb-1">
            暂无匹配的商业想法
          </h3>
          <p className="text-xs text-[#080F35]/58 mb-4">
            无论是一个模糊痛点、一次线下观察还是一个 B2B 软件构思，立即记录下来开启验证。
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mvp-btn mvp-btn-primary"
          >
            <Plus size={14} />
            <span>记录第一个想法</span>
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        /* 网格卡片视图 */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredIdeas.map((idea) => {
            const typeMeta = BUSINESS_TYPE_MAP[idea.type] || BUSINESS_TYPE_MAP.other;
            const stageMeta = STAGE_MAP[idea.stage] || STAGE_MAP.explore;
            const uncMeta = UNCERTAINTY_MAP[idea.uncertainty] || UNCERTAINTY_MAP.high;

            return (
              <div
                key={idea.id}
                onClick={() => onSelectIdea(idea)}
                className="mvp-card cursor-pointer hover:border-[#080F35] flex flex-col justify-between group relative"
              >
                <div>
                  {/* 顶栏：类型 Badge、推进阶段与星标收藏 */}
                  <div className="flex items-center justify-between mb-2.5">
                    <span
                      className="mvp-badge text-[11px]"
                      style={{
                        backgroundColor: typeMeta.bg,
                        color: typeMeta.color,
                        borderColor: typeMeta.border,
                        borderWidth: 1,
                      }}
                    >
                      {typeMeta.label}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <span
                        className="text-[11px] px-2 py-0.5 rounded-full font-medium"
                        style={{
                          backgroundColor: stageMeta.bg,
                          color: stageMeta.color,
                        }}
                      >
                        {stageMeta.label}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleStar(idea.id);
                        }}
                        className="text-[#080F35]/45 hover:text-[#C9C5FF] p-1 rounded"
                        title={idea.isStarred ? '取消收藏' : '收藏想法'}
                      >
                        <Star
                          size={14}
                          className={idea.isStarred ? 'fill-[#C9C5FF] text-[#C9C5FF]' : ''}
                        />
                      </button>
                    </div>
                  </div>

                  {/* 想法标题 */}
                  <h4 className="mvp-card-title mb-1.5 group-hover:text-[#080F35]">
                    {idea.title}
                  </h4>

                  {/* 一句话价值主张 */}
                  <p className="text-[12px] text-[#080F35]/72 line-clamp-2 mb-3 leading-relaxed">
                    {idea.oneLiner || '未填写一句话说明'}
                  </p>

                  {/* 核心痛点与目标用户 */}
                  <div className="bg-[#E8EFFF] border border-[#E8EFFF] rounded p-2.5 mb-3 text-[11px] flex flex-col gap-1">
                    <div className="text-[#080F35]/86">
                      <span className="font-semibold text-[#080F35]/58">目标人群：</span>
                      {idea.targetUser || '待细化'}
                    </div>
                    <div className="text-[#080F35]/86 line-clamp-2">
                      <span className="font-semibold text-[#080F35]/58">核心痛点：</span>
                      {idea.painPoint || '待明确'}
                    </div>
                  </div>

                  {/* 标签 */}
                  {idea.tags && idea.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {idea.tags.map((tag, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] bg-[#E8EFFF] text-[#080F35]/58 px-1.5 py-0.5 rounded"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* 底部操作区 */}
                <div className="pt-2.5 border-t border-[#E8EFFF] flex items-center justify-between text-[11px]">
                  {/* 不确定性标记 */}
                  <span
                    className="font-medium flex items-center gap-1"
                    style={{ color: uncMeta.color }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    {uncMeta.label}
                  </span>

                  <div className="flex items-center gap-1">
                    {/* 一键 AI 分析 */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenAnalysis(idea);
                      }}
                      className="mvp-btn mvp-btn-sm mvp-btn-secondary"
                      title="打开 AI 商业分析"
                    >
                      <Sparkles size={11} />
                      <span>{idea.analysis ? '查看分析' : 'AI 分析'}</span>
                    </button>

                    {/* 新增/查看实验 */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenAddExperiment(idea);
                      }}
                      className="mvp-btn mvp-btn-sm mvp-btn-secondary"
                      title="MVP 实验验证"
                    >
                      <FlaskConical size={11} />
                      <span>实验</span>
                    </button>

                    {/* 编辑 */}
                    <button
                      type="button"
                      onClick={(e) => handleOpenEdit(idea, e)}
                      className="p-1 rounded text-[#080F35]/45 hover:text-[#080F35]"
                      title="编辑想法信息"
                    >
                      <Edit3 size={13} />
                    </button>

                    {/* 删除 */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm(`确定删除想法「${idea.title}」吗？`)) {
                          onDeleteIdea(idea.id);
                        }
                      }}
                      className="p-1 rounded text-[#080F35]/45 hover:text-[#080F35]"
                      title="删除想法"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* 紧凑表格视图 */
        <div className="bg-white rounded-lg border border-[#C9C5FF] overflow-hidden">
          <table className="w-full text-left text-[12px] border-collapse">
            <thead>
              <tr className="border-b border-[#C9C5FF] bg-[#E8EFFF] text-[#080F35]/58 font-medium">
                <th className="py-2.5 px-3 w-8"></th>
                <th className="py-2.5 px-3">商业想法 / 项目名称</th>
                <th className="py-2.5 px-3">商业类型</th>
                <th className="py-2.5 px-3">目标客户</th>
                <th className="py-2.5 px-3">推进阶段</th>
                <th className="py-2.5 px-3">不确定性</th>
                <th className="py-2.5 px-3">更新时间</th>
                <th className="py-2.5 px-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EFFF]">
              {filteredIdeas.map((idea) => {
                const typeMeta = BUSINESS_TYPE_MAP[idea.type] || BUSINESS_TYPE_MAP.other;
                const stageMeta = STAGE_MAP[idea.stage] || STAGE_MAP.explore;
                const uncMeta = UNCERTAINTY_MAP[idea.uncertainty] || UNCERTAINTY_MAP.high;

                return (
                  <tr
                    key={idea.id}
                    onClick={() => onSelectIdea(idea)}
                    className="hover:bg-[#E8EFFF] cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleStar(idea.id);
                        }}
                        className="text-[#080F35]/45 hover:text-[#C9C5FF]"
                      >
                        <Star
                          size={13}
                          className={idea.isStarred ? 'fill-[#C9C5FF] text-[#C9C5FF]' : ''}
                        />
                      </button>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-[#080F35]">{idea.title}</div>
                      <div className="text-[11px] text-[#080F35]/58 truncate max-w-sm">
                        {idea.oneLiner}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className="mvp-badge text-[11px]"
                        style={{
                          backgroundColor: typeMeta.bg,
                          color: typeMeta.color,
                        }}
                      >
                        {typeMeta.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[#080F35]/72 max-w-[180px] truncate">
                      {idea.targetUser || '-'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className="text-[11px] px-2 py-0.5 rounded-full font-medium"
                        style={{
                          backgroundColor: stageMeta.bg,
                          color: stageMeta.color,
                        }}
                      >
                        {stageMeta.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className="text-[11px] font-medium"
                        style={{ color: uncMeta.color }}
                      >
                        {uncMeta.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[#080F35]/58 text-[11px]">
                      {idea.updatedAt}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenAnalysis(idea);
                          }}
                          className="mvp-btn mvp-btn-sm mvp-btn-secondary"
                        >
                          <Sparkles size={11} />
                          <span>分析</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleOpenEdit(idea, e)}
                          className="p-1 text-[#080F35]/45 hover:text-[#080F35]"
                        >
                          <Edit3 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 新建/编辑想法模态弹窗 */}
      {isModalOpen && editingIdea && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg border border-[#C9C5FF] overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#C9C5FF]">
              <h3 className="text-sm font-bold text-[#080F35]">
                {editingIdea.title ? '编辑商业想法' : '记录新商业想法'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[#080F35]/45 hover:text-[#080F35]"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitSave} className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* 想法名称 */}
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  想法名称 / 项目简写 <span className="text-[#080F35]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="例如：外贸真实买家提单背调插件、手冲咖啡晚间自提"
                  value={editingIdea.title || ''}
                  onChange={(e) =>
                    setEditingIdea({ ...editingIdea, title: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              {/* 一句话价值主张 */}
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  一句话价值主张（用一句话说清为谁解决什么）
                </label>
                <input
                  type="text"
                  placeholder="例如：针对中小外贸工厂，一键甄别钓鱼询盘并识别买家真实采购频次"
                  value={editingIdea.oneLiner || ''}
                  onChange={(e) =>
                    setEditingIdea({ ...editingIdea, oneLiner: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              {/* 商业类型与推进阶段 */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    商业类型
                  </label>
                  <select
                    value={editingIdea.type || 'saas'}
                    onChange={(e) =>
                      setEditingIdea({
                        ...editingIdea,
                        type: e.target.value as BusinessType,
                      })
                    }
                    className="mvp-editable-block cursor-pointer"
                  >
                    {Object.entries(BUSINESS_TYPE_MAP).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    当前推进阶段
                  </label>
                  <select
                    value={editingIdea.stage || 'explore'}
                    onChange={(e) =>
                      setEditingIdea({
                        ...editingIdea,
                        stage: e.target.value as BusinessStage,
                      })
                    }
                    className="mvp-editable-block cursor-pointer"
                  >
                    {Object.entries(STAGE_MAP).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 目标用户 */}
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  目标客户画像（精准到具体人群与场景）
                </label>
                <input
                  type="text"
                  placeholder="例如：长三角年出口 500-3000 万的外贸业务经理"
                  value={editingIdea.targetUser || ''}
                  onChange={(e) =>
                    setEditingIdea({ ...editingIdea, targetUser: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              {/* 核心痛点 */}
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  用户核心痛点（现有替代方案为什么让他们抓狂）
                </label>
                <textarea
                  rows={2}
                  placeholder="例如：每日收到 70% 虚假垃圾询盘，手动查海关提单需跨 4 个网站且年费数万太重"
                  value={editingIdea.painPoint || ''}
                  onChange={(e) =>
                    setEditingIdea({ ...editingIdea, painPoint: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              {/* 标签 (逗号分隔) */}
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  标签（英文或中文逗号分隔）
                </label>
                <input
                  type="text"
                  placeholder="出海, Chrome插件, B2B"
                  value={(editingIdea.tags || []).join(', ')}
                  onChange={(e) => {
                    const tags = e.target.value
                      .split(/[,，]/)
                      .map((t) => t.trim())
                      .filter(Boolean);
                    setEditingIdea({ ...editingIdea, tags });
                  }}
                  className="mvp-editable-block"
                />
              </div>

              {/* 不确定性评级 */}
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  当前关键不确定性等级
                </label>
                <div className="flex gap-2">
                  {(['high', 'medium', 'low'] as UncertaintyLevel[]).map((level) => {
                    const isSelected = editingIdea.uncertainty === level;
                    const meta = UNCERTAINTY_MAP[level];
                    return (
                      <button
                        type="button"
                        key={level}
                        onClick={() =>
                          setEditingIdea({ ...editingIdea, uncertainty: level })
                        }
                        className={`flex-1 py-1.5 px-2 rounded-md text-xs font-medium border text-center transition-all ${
                          isSelected
                            ? 'bg-[#080F35] text-white border-[#080F35]'
                            : 'bg-[#E8EFFF] text-[#080F35]/72 border-transparent hover:bg-[#C9C5FF]'
                        }`}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 弹窗底部操作按钮 */}
              <div className="pt-3 border-t border-[#C9C5FF] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="mvp-btn mvp-btn-secondary"
                >
                  取消
                </button>
                <button type="submit" className="mvp-btn mvp-btn-primary">
                  保存商业想法
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
