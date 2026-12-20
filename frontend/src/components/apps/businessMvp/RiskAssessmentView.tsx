/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 现实阻碍与风险评估 (Risk Assessment)
 * 聚焦真实落地阻碍：启动资金、获客渠道、供应商合作、招投标资格、付款账期、履约能力、合规要求
 * 杜绝空洞套话，严格包含：发生条件、可能影响、事实依据、应对办法与低成本提前验证
 */

import React, { useState } from 'react';
import {
  AlertTriangle,
  Plus,
  ShieldAlert,
  Coins,
  CreditCard,
  Truck,
  FileCheck,
  Clock,
  Wrench,
  Scale,
  CheckCircle2,
  Trash2,
  Edit2,
  X,
  Sparkles,
  HelpCircle,
} from 'lucide-react';
import {
  BusinessProject,
  RiskItem,
  RiskCategory,
  FactLevel,
} from './businessMvpTypes';
import { FACT_LEVEL_MAP } from './businessMvpData';

interface RiskAssessmentViewProps {
  projects: BusinessProject[];
  risks: RiskItem[];
  selectedProjectId?: string;
  onSaveRisk: (risk: RiskItem) => void;
  onDeleteRisk: (id: string) => void;
}

const CATEGORY_MAP: Record<RiskCategory, { label: string; icon: any; color: string; bg: string }> = {
  payment_cycle: { label: '客户账期与坏账', icon: Clock, color: '#080F35', bg: '#E8EFFF' },
  capital: { label: '启动资金与现金流', icon: Coins, color: '#080F35', bg: '#C9C5FF' },
  channel: { label: '获客渠道与销售网络', icon: CreditCard, color: '#0131CD', bg: '#E8EFFF' },
  supplier: { label: '供应商合作与起订量', icon: Truck, color: '#0131CD', bg: '#C9C5FF' },
  qualification: { label: '招投标资格与牌照', icon: FileCheck, color: '#080F35', bg: '#B9FC01' },
  fulfillment: { label: '履约与人力交付瓶颈', icon: Wrench, color: 'rgba(8, 15, 53, 0.72)', bg: '#E8EFFF' },
  compliance: { label: '合规安全与法律风险', icon: Scale, color: '#080F35', bg: '#E8EFFF' },
  competition: { label: '恶性竞争与抄袭', icon: ShieldAlert, color: '#0131CD', bg: '#E8EFFF' },
  other: { label: '其他现实阻碍', icon: AlertTriangle, color: 'rgba(8, 15, 53, 0.58)', bg: '#E8EFFF' },
};

export const RiskAssessmentView: React.FC<RiskAssessmentViewProps> = ({
  projects,
  risks,
  selectedProjectId,
  onSaveRisk,
  onDeleteRisk,
}) => {
  const [filterProjectId, setFilterProjectId] = useState<string>(selectedProjectId || 'all');
  const [filterCategory, setFilterCategory] = useState<string>('all');

  // 弹窗
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRisk, setEditingRisk] = useState<Partial<RiskItem> | null>(null);

  const filteredRisks = risks.filter((r) => {
    if (filterProjectId !== 'all' && r.projectId !== filterProjectId) return false;
    if (filterCategory !== 'all' && r.category !== filterCategory) return false;
    return true;
  });

  const handleOpenCreate = () => {
    const defaultProj = projects.find((p) => p.id === filterProjectId) || projects[0];
    setEditingRisk({
      id: 'risk-' + Date.now(),
      projectId: defaultProj?.id || '',
      category: 'payment_cycle',
      title: '',
      condition: '',
      impact: '',
      evidence: '',
      mitigation: '',
      lowCostValidation: '',
      status: 'identified',
      factLevel: 'fact',
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (risk: RiskItem) => {
    setEditingRisk({ ...risk });
    setIsModalOpen(true);
  };

  const handleSubmitSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRisk || !editingRisk.title?.trim() || !editingRisk.projectId) return;

    const finalRisk: RiskItem = {
      id: editingRisk.id || 'risk-' + Date.now(),
      projectId: editingRisk.projectId,
      category: (editingRisk.category as RiskCategory) || 'other',
      title: editingRisk.title.trim(),
      condition: editingRisk.condition?.trim() || '',
      impact: editingRisk.impact?.trim() || '',
      evidence: editingRisk.evidence?.trim() || '',
      mitigation: editingRisk.mitigation?.trim() || '',
      lowCostValidation: editingRisk.lowCostValidation?.trim() || '',
      status: editingRisk.status || 'identified',
      factLevel: (editingRisk.factLevel as FactLevel) || 'fact',
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    onSaveRisk(finalRisk);
    setIsModalOpen(false);
    setEditingRisk(null);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* 顶部控制栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-lg border border-[#C9C5FF]">
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold text-[#080F35]/58">商业项目：</label>
          <select
            value={filterProjectId}
            onChange={(e) => setFilterProjectId(e.target.value)}
            className="bg-[#E8EFFF] border border-transparent focus:border-[#080F35] text-[13px] text-[#080F35] rounded-md px-2.5 py-1.5 outline-none cursor-pointer max-w-xs"
          >
            <option value="all">全部项目风险 ({risks.length})</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="bg-[#E8EFFF] border border-transparent focus:border-[#080F35] text-[13px] text-[#080F35] rounded-md px-2.5 py-1.5 outline-none cursor-pointer"
          >
            <option value="all">所有现实阻碍类别</option>
            {Object.entries(CATEGORY_MAP).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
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
          <span>登记现实阻碍与风险</span>
        </button>
      </div>

      {/* 风险卡片列表 */}
      {filteredRisks.length === 0 ? (
        <div className="bg-white rounded-lg border border-[#C9C5FF] p-12 text-center text-[#080F35]/58">
          <ShieldAlert size={36} className="mx-auto text-[#080F35]/45 mb-3" />
          <h3 className="text-sm font-semibold text-[#080F35] mb-1">
            暂无现实阻碍记录
          </h3>
          <p className="text-xs text-[#080F35]/58 mb-4">
            商业落地中最怕的不是竞争，而是账期拖垮现金流、供应商起订量太高或缺少准入门槛资质。
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mvp-btn mvp-btn-primary"
          >
            <Plus size={14} />
            <span>登记第一条现实阻碍</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRisks.map((item) => {
            const project = projects.find((p) => p.id === item.projectId);
            const catMeta = CATEGORY_MAP[item.category] || CATEGORY_MAP.other;
            const factMeta = FACT_LEVEL_MAP[item.factLevel] || FACT_LEVEL_MAP.fact;
            const CatIcon = catMeta.icon;

            return (
              <div
                key={item.id}
                className="mvp-card hover:border-[#080F35] flex flex-col justify-between group"
              >
                <div>
                  {/* 顶栏：类别与项目 */}
                  <div className="flex items-center justify-between mb-2 pb-2 border-b border-[#E8EFFF]">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="text-[11px] font-semibold px-2 py-0.5 rounded flex items-center gap-1"
                        style={{
                          backgroundColor: catMeta.bg,
                          color: catMeta.color,
                        }}
                      >
                        <CatIcon size={12} />
                        {catMeta.label}
                      </span>
                      <span className="text-[11px] text-[#080F35]/58 bg-[#E8EFFF] px-2 py-0.5 rounded">
                        {project ? project.name : '未关联项目'}
                      </span>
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

                  {/* 风险标题 */}
                  <h4 className="text-sm font-bold text-[#080F35] mb-2.5">
                    {item.title}
                  </h4>

                  {/* 5 大核心维度：条件、影响、依据、应对、验证 */}
                  <div className="space-y-2 text-xs">
                    <div className="bg-[#E8EFFF] p-2 rounded border border-[#E8EFFF]">
                      <span className="font-semibold text-[#080F35] block mb-0.5">
                        ⚡ 发生条件与实际影响：
                      </span>
                      <div className="text-[#080F35]/86">
                        <span className="text-[#080F35]/58">条件：</span>{item.condition}
                      </div>
                      <div className="text-[#080F35]/86 mt-0.5">
                        <span className="text-[#080F35]/58">影响：</span>{item.impact}
                      </div>
                    </div>

                    <div className="bg-[#C9C5FF] p-2 rounded border border-[#C9C5FF]">
                      <span className="font-semibold text-[#080F35] block mb-0.5">
                        🔍 现实事实依据 (拒绝套话)：
                      </span>
                      <div className="text-[#080F35] leading-relaxed">
                        {item.evidence || '暂无具体真实证据'}
                      </div>
                    </div>

                    <div className="bg-[#B9FC01] p-2 rounded border border-[#080F35]/25">
                      <span className="font-semibold text-[#080F35] block mb-0.5">
                        🛡️ 应对办法与规避策略：
                      </span>
                      <div className="text-[#080F35] leading-relaxed">
                        {item.mitigation || '待制定规避策略'}
                      </div>
                    </div>

                    <div className="bg-[#FFFFFF] p-2 rounded border border-[#C9C5FF]">
                      <span className="font-semibold text-[#080F35] block mb-0.5">
                        🧪 如何低成本提前验证：
                      </span>
                      <div className="text-[#080F35]/72 leading-relaxed">
                        {item.lowCostValidation || '待设计极小验证动作'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 底部信息 */}
                <div className="pt-2.5 mt-2 border-t border-[#E8EFFF] flex items-center justify-between text-[11px] text-[#080F35]/58">
                  <span>状态：{item.status === 'mitigated' ? '已规避缓解' : '重点排查中'}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(item)}
                      className="p-1 rounded text-[#080F35]/45 hover:text-[#080F35]"
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`确定删除该风险「${item.title}」吗？`)) {
                          onDeleteRisk(item.id);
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

      {/* 新建/编辑风险弹窗 */}
      {isModalOpen && editingRisk && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg border border-[#C9C5FF] overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#C9C5FF]">
              <h3 className="text-sm font-bold text-[#080F35]">
                {editingRisk.title ? '编辑现实阻碍与风险' : '登记现实阻碍与风险'}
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
                    关联商业项目 <span className="text-[#080F35]">*</span>
                  </label>
                  <select
                    required
                    value={editingRisk.projectId || ''}
                    onChange={(e) =>
                      setEditingRisk({ ...editingRisk, projectId: e.target.value })
                    }
                    className="mvp-editable-block cursor-pointer text-xs"
                  >
                    <option value="">请选择项目...</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    阻碍类别
                  </label>
                  <select
                    value={editingRisk.category || 'payment_cycle'}
                    onChange={(e) =>
                      setEditingRisk({
                        ...editingRisk,
                        category: e.target.value as RiskCategory,
                      })
                    }
                    className="mvp-editable-block cursor-pointer text-xs"
                  >
                    {Object.entries(CATEGORY_MAP).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  风险/阻碍简述 <span className="text-[#080F35]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="例如：中小企业客户以各种理由拖欠尾款致使现金流断裂"
                  value={editingRisk.title || ''}
                  onChange={(e) =>
                    setEditingRisk({ ...editingRisk, title: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    发生条件（在什么前提下出现）
                  </label>
                  <textarea
                    rows={2}
                    placeholder="若合同未明确大模型幻觉与验收标准..."
                    value={editingRisk.condition || ''}
                    onChange={(e) =>
                      setEditingRisk({ ...editingRisk, condition: e.target.value })
                    }
                    className="mvp-editable-block"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    可能造成的实际影响
                  </label>
                  <textarea
                    rows={2}
                    placeholder="垫资采购的硬件无法回款，直接亏损数千元..."
                    value={editingRisk.impact || ''}
                    onChange={(e) =>
                      setEditingRisk({ ...editingRisk, impact: e.target.value })
                    }
                    className="mvp-editable-block"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  事实依据（拒绝“市场竞争激烈”等空洞套话，写具体调研案例）
                </label>
                <textarea
                  rows={2}
                  placeholder="例如：B2B交付中40%的纠纷是由于大模型回答错一次即被认定为验收不合格..."
                  value={editingRisk.evidence || ''}
                  onChange={(e) =>
                    setEditingRisk({ ...editingRisk, evidence: e.target.value })
                  }
                  className="mvp-editable-block border-[#C9C5FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  应对办法与规避策略
                </label>
                <textarea
                  rows={2}
                  placeholder="例如：硬件全款预付 + 软件部署定金50%，合同列明测试用例文档集..."
                  value={editingRisk.mitigation || ''}
                  onChange={(e) =>
                    setEditingRisk({ ...editingRisk, mitigation: e.target.value })
                  }
                  className="mvp-editable-block border-[#080F35]/25"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  如何低成本提前验证
                </label>
                <input
                  type="text"
                  placeholder="在与第1家意向客户签约时坚决写入该付款条款，观察客户反应"
                  value={editingRisk.lowCostValidation || ''}
                  onChange={(e) =>
                    setEditingRisk({ ...editingRisk, lowCostValidation: e.target.value })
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
                  保存现实阻碍
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
