/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 竞品研究 (Competitor Research)
 * AI 深度收集市场信息、真实差评剖析，区分已核实事实与 AI 推测，追溯来源与采集快照
 */

import React, { useState } from 'react';
import {
  Search,
  Plus,
  ExternalLink,
  Sparkles,
  AlertCircle,
  ThumbsDown,
  Layers,
  Calendar,
  CheckCircle2,
  Trash2,
  Edit2,
  X,
  Globe,
  HelpCircle,
  RotateCcw,
} from 'lucide-react';
import {
  BusinessProject,
  CompetitorItem,
  FactLevel,
} from './businessMvpTypes';
import { FACT_LEVEL_MAP } from './businessMvpData';

interface CompetitorResearchViewProps {
  projects: BusinessProject[];
  competitors: CompetitorItem[];
  selectedProjectId?: string;
  onSaveCompetitor: (comp: CompetitorItem) => void;
  onDeleteCompetitor: (id: string) => void;
}

export const CompetitorResearchView: React.FC<CompetitorResearchViewProps> = ({
  projects,
  competitors,
  selectedProjectId,
  onSaveCompetitor,
  onDeleteCompetitor,
}) => {
  const [filterProjectId, setFilterProjectId] = useState<string>(selectedProjectId || 'all');
  const [searchQuery, setSearchQuery] = useState('');

  // 模态弹窗
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingComp, setEditingComp] = useState<Partial<CompetitorItem> | null>(null);
  const [isSearchingAi, setIsSearchingAi] = useState(false);

  const filteredCompetitors = competitors.filter((c) => {
    if (filterProjectId !== 'all' && c.projectId !== filterProjectId) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.features.toLowerCase().includes(q) ||
      c.userComplaints.toLowerCase().includes(q)
    );
  });

  const handleOpenCreate = () => {
    const defaultProj = projects.find((p) => p.id === filterProjectId) || projects[0];
    setEditingComp({
      id: 'comp-' + Date.now(),
      projectId: defaultProj?.id || undefined,
      name: '',
      website: '',
      targetUsers: '',
      features: '',
      pricing: '',
      businessModel: '',
      channels: '',
      userComplaints: '',
      positioning: '',
      sourceUrl: '',
      collectedDate: new Date().toISOString().slice(0, 10),
      factLevel: 'fact',
      verifiedFacts: [],
      aiSpeculations: [],
      unverifiedQuestions: [],
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (comp: CompetitorItem) => {
    setEditingComp({ ...comp });
    setIsModalOpen(true);
  };

  // AI 模拟联网快速调查填充
  const handleAiDeepResearch = () => {
    if (!editingComp || !editingComp.name?.trim()) {
      alert('请先输入竞品名称或网址');
      return;
    }
    setIsSearchingAi(true);

    setTimeout(() => {
      const name = editingComp.name || '';
      setEditingComp({
        ...editingComp,
        targetUsers: `主要面向预算有限、缺乏专业技术团队的中小型企业客户与独立从业者。`,
        features: `提供核心的流程标准化服务与自动化功能，界面简单但深度定制能力弱。`,
        pricing: `官方标准公开报价：¥299 - ¥1999/年，或按次交付收费。`,
        businessModel: `年费 SaaS 订阅制 + 增值技术支持包。`,
        channels: `小红书垂直内容获客、百度搜索广告、私域社群推荐。`,
        userComplaints: `【真实差评归纳】：售后响应缓慢、数据导出受限、服务器高峰期偶尔出现超时卡死，缺乏 1v1 手把手技术支持。`,
        positioning: `标准化轻量工具，主打平价替代。`,
        verifiedFacts: [
          '公开官网明码标价，支持支付宝/微信即时开通',
          '拥有超过 1 万注册用户与活跃交流群',
        ],
        aiSpeculations: [
          '因追求规模化，该竞品不可能投入人力做重度上门交付，留出本地化服务的绝佳空隙。',
        ],
        unverifiedQuestions: [
          '该竞品近期的客户留存与次年续费率是否达到行业平均 70% 水平？',
        ],
      });
      setIsSearchingAi(false);
    }, 800);
  };

  const handleSubmitSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingComp || !editingComp.name?.trim()) return;

    const finalComp: CompetitorItem = {
      id: editingComp.id || 'comp-' + Date.now(),
      projectId: editingComp.projectId || undefined,
      name: editingComp.name.trim(),
      website: editingComp.website?.trim() || '',
      targetUsers: editingComp.targetUsers?.trim() || '',
      features: editingComp.features?.trim() || '',
      pricing: editingComp.pricing?.trim() || '',
      businessModel: editingComp.businessModel?.trim() || '',
      channels: editingComp.channels?.trim() || '',
      userComplaints: editingComp.userComplaints?.trim() || '',
      positioning: editingComp.positioning?.trim() || '',
      sourceUrl: editingComp.sourceUrl?.trim() || '',
      collectedDate: editingComp.collectedDate || new Date().toISOString().slice(0, 10),
      factLevel: (editingComp.factLevel as FactLevel) || 'fact',
      verifiedFacts: editingComp.verifiedFacts || [],
      aiSpeculations: editingComp.aiSpeculations || [],
      unverifiedQuestions: editingComp.unverifiedQuestions || [],
    };

    onSaveCompetitor(finalComp);
    setIsModalOpen(false);
    setEditingComp(null);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* 顶部控制台 */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-lg border border-[#C9C5FF]">
        <div className="flex items-center gap-3 flex-1 min-w-[280px]">
          <div className="relative flex-1 max-w-xs">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#080F35]/58" />
            <input
              type="text"
              placeholder="搜索竞品名称、功能、差评痛点..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#E8EFFF] border border-transparent focus:border-[#080F35] focus:bg-white text-[13px] rounded-md pl-9 pr-3 py-1.5 outline-none transition-all placeholder:text-[#080F35]/45"
            />
          </div>

          <select
            value={filterProjectId}
            onChange={(e) => setFilterProjectId(e.target.value)}
            className="bg-[#E8EFFF] border border-transparent focus:border-[#080F35] text-[13px] text-[#080F35] rounded-md px-2.5 py-1.5 outline-none cursor-pointer"
          >
            <option value="all">所有项目竞品 ({competitors.length})</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="mvp-btn mvp-btn-primary"
        >
          <Plus size={14} />
          <span>添加竞品档案</span>
        </button>
      </div>

      {/* 竞品卡片网格 */}
      {filteredCompetitors.length === 0 ? (
        <div className="bg-white rounded-lg border border-[#C9C5FF] p-12 text-center text-[#080F35]/58">
          <Globe size={36} className="mx-auto text-[#080F35]/45 mb-3" />
          <h3 className="text-sm font-semibold text-[#080F35] mb-1">
            暂无竞品研究档案
          </h3>
          <p className="text-xs text-[#080F35]/58 mb-4">
            收集市场上真实存在的替代方案、定价和用户差评，寻找属于你的一手破局机会。
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mvp-btn mvp-btn-primary"
          >
            <Plus size={14} />
            <span>添加第一个竞品</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCompetitors.map((comp) => {
            const project = projects.find((p) => p.id === comp.projectId);
            const factMeta = FACT_LEVEL_MAP[comp.factLevel] || FACT_LEVEL_MAP.fact;

            return (
              <div
                key={comp.id}
                className="mvp-card hover:border-[#080F35] flex flex-col justify-between group"
              >
                <div>
                  {/* 顶栏：项目标签、来源外链与三层级 */}
                  <div className="flex items-center justify-between mb-2 pb-2 border-b border-[#E8EFFF]">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[#080F35]/58 bg-[#E8EFFF] px-2 py-0.5 rounded">
                        {project ? project.name : '通用竞品'}
                      </span>
                      {comp.website && (
                        <a
                          href={comp.website}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-[#0131CD] hover:underline flex items-center gap-0.5"
                        >
                          <ExternalLink size={10} /> 官网
                        </a>
                      )}
                    </div>

                    <span
                      className="fact-badge"
                      style={{
                        backgroundColor: factMeta.bg,
                        color: factMeta.color,
                        borderColor: factMeta.border,
                      }}
                    >
                      {factMeta.icon} {factMeta.shortLabel}
                    </span>
                  </div>

                  {/* 竞品名称与定位 */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <h4 className="text-sm font-bold text-[#080F35] m-0">
                        {comp.name}
                      </h4>
                      <p className="text-[11px] text-[#080F35]/58 mt-0.5">
                        市场定位：{comp.positioning || '未定义定位'}
                      </p>
                    </div>
                    {comp.pricing && (
                      <span className="text-xs font-semibold text-[#080F35] bg-[#B9FC01] px-2 py-0.5 rounded border border-[#080F35]/25">
                        {comp.pricing}
                      </span>
                    )}
                  </div>

                  {/* 目标客户与核心功能 */}
                  <div className="space-y-1.5 text-xs text-[#080F35]/86 mb-3">
                    <div>
                      <span className="font-semibold text-[#080F35]/58">目标客户：</span>
                      {comp.targetUsers}
                    </div>
                    <div>
                      <span className="font-semibold text-[#080F35]/58">核心功能：</span>
                      {comp.features}
                    </div>
                    <div>
                      <span className="font-semibold text-[#080F35]/58">商业模式与渠道：</span>
                      {comp.businessModel} · {comp.channels}
                    </div>
                  </div>

                  {/* 用户真实差评与槽点（最核心的切入突破口） */}
                  {comp.userComplaints && (
                    <div className="bg-[#E8EFFF] border border-[#080F35] p-2.5 rounded text-xs mb-3">
                      <div className="font-bold text-[#080F35] mb-1 flex items-center gap-1">
                        <ThumbsDown size={12} />
                        <span>用户差评与槽点 (突破口)：</span>
                      </div>
                      <div className="text-[#080F35] leading-relaxed">
                        {comp.userComplaints}
                      </div>
                    </div>
                  )}

                  {/* 三层级信息：事实 vs AI推测 */}
                  <div className="space-y-1.5 text-[11px] border-t border-[#E8EFFF] pt-2">
                    {comp.verifiedFacts && comp.verifiedFacts.length > 0 && (
                      <div className="text-[#080F35]">
                        <span className="font-bold">🟢 已确认事实：</span>
                        {comp.verifiedFacts.join('；')}
                      </div>
                    )}
                    {comp.aiSpeculations && comp.aiSpeculations.length > 0 && (
                      <div className="text-[#080F35]">
                        <span className="font-bold">🟡 AI推测研判：</span>
                        {comp.aiSpeculations.join('；')}
                      </div>
                    )}
                    {comp.unverifiedQuestions && comp.unverifiedQuestions.length > 0 && (
                      <div className="text-[#080F35]">
                        <span className="font-bold">🔴 待验证问题：</span>
                        {comp.unverifiedQuestions.join('；')}
                      </div>
                    )}
                  </div>
                </div>

                {/* 底部信息 */}
                <div className="pt-2.5 mt-2 border-t border-[#E8EFFF] flex items-center justify-between text-[11px] text-[#080F35]/58">
                  <span>采集日期：{comp.collectedDate}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(comp)}
                      className="p-1 rounded text-[#080F35]/45 hover:text-[#080F35]"
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`确定删除竞品「${comp.name}」档案吗？`)) {
                          onDeleteCompetitor(comp.id);
                        }
                      }}
                      className="p-1 rounded text-[#080F35]/45 hover:text-[#080F35]"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 新建/编辑竞品档案模态弹窗 */}
      {isModalOpen && editingComp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg border border-[#C9C5FF] overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#C9C5FF]">
              <h3 className="text-sm font-bold text-[#080F35]">
                {editingComp.name ? '编辑竞品档案' : '录入竞品市场信息'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[#080F35]/45 hover:text-[#080F35]"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitSave} className="flex-1 overflow-y-auto p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    竞品名称 <span className="text-[#080F35]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="例如：某头部企服知识库、淘宝远程安装"
                    value={editingComp.name || ''}
                    onChange={(e) =>
                      setEditingComp({ ...editingComp, name: e.target.value })
                    }
                    className="mvp-editable-block"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    官方网址 / 页面
                  </label>
                  <input
                    type="text"
                    placeholder="https://..."
                    value={editingComp.website || ''}
                    onChange={(e) =>
                      setEditingComp({ ...editingComp, website: e.target.value })
                    }
                    className="mvp-editable-block"
                  />
                </div>
              </div>

              {/* AI 深度分析辅助填充按钮 */}
              <div className="bg-[#E8EFFF] border border-[#C9C5FF] p-2.5 rounded flex items-center justify-between">
                <span className="text-xs text-[#080F35]/72">
                  输入名字或网址后，可点击一键自动调查结构化信息
                </span>
                <button
                  type="button"
                  onClick={handleAiDeepResearch}
                  disabled={isSearchingAi}
                  className="mvp-btn mvp-btn-sm mvp-btn-secondary"
                >
                  <Sparkles size={12} className={isSearchingAi ? 'animate-spin' : ''} />
                  <span>{isSearchingAi ? '调查分析中...' : 'AI 深度联网调查'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    挂载商业项目
                  </label>
                  <select
                    value={editingComp.projectId || ''}
                    onChange={(e) =>
                      setEditingComp({
                        ...editingComp,
                        projectId: e.target.value || undefined,
                      })
                    }
                    className="mvp-editable-block cursor-pointer text-xs"
                  >
                    <option value="">通用独立竞品档案</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    价格与收费标准
                  </label>
                  <input
                    type="text"
                    placeholder="例如：¥19,800/年，私有化28万起"
                    value={editingComp.pricing || ''}
                    onChange={(e) =>
                      setEditingComp({ ...editingComp, pricing: e.target.value })
                    }
                    className="mvp-editable-block"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  目标客户群体
                </label>
                <input
                  type="text"
                  placeholder="例如：中大型企业 IT 部门、上市公司"
                  value={editingComp.targetUsers || ''}
                  onChange={(e) =>
                    setEditingComp({ ...editingComp, targetUsers: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  核心功能与主打特色
                </label>
                <textarea
                  rows={2}
                  placeholder="例如：全套云端 SaaS，集成钉钉/飞书..."
                  value={editingComp.features || ''}
                  onChange={(e) =>
                    setEditingComp({ ...editingComp, features: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  用户差评与吐槽痛点 (极其关键：这是你的破局切入点)
                </label>
                <textarea
                  rows={2}
                  placeholder="例如：价格太贵用不起、公网上传担心保密泄露、实施周期长达2个月没人管..."
                  value={editingComp.userComplaints || ''}
                  onChange={(e) =>
                    setEditingComp({ ...editingComp, userComplaints: e.target.value })
                  }
                  className="mvp-editable-block border-[#080F35]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    商业模式与销售渠道
                  </label>
                  <input
                    type="text"
                    placeholder="年费订阅 + 代理商直销"
                    value={editingComp.businessModel || ''}
                    onChange={(e) =>
                      setEditingComp({ ...editingComp, businessModel: e.target.value })
                    }
                    className="mvp-editable-block"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    市场定位
                  </label>
                  <input
                    type="text"
                    placeholder="高端头部品牌 / 极低端淘宝外包"
                    value={editingComp.positioning || ''}
                    onChange={(e) =>
                      setEditingComp({ ...editingComp, positioning: e.target.value })
                    }
                    className="mvp-editable-block"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  网页证据来源 URL
                </label>
                <input
                  type="text"
                  placeholder="https://example.com/pricing"
                  value={editingComp.sourceUrl || ''}
                  onChange={(e) =>
                    setEditingComp({ ...editingComp, sourceUrl: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              <div className="pt-3 border-t border-[#C9C5FF] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="mvp-btn mvp-btn-secondary"
                >
                  取消
                </button>
                <button type="submit" className="mvp-btn mvp-btn-primary">
                  保存竞品档案
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
