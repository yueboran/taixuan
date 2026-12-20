/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 商业模式库 (Business Models)
 * 支持一个项目对应多种变现模式，逐一探索六大核心赚钱维度
 */

import React, { useState } from 'react';
import {
  Coins,
  Plus,
  Sparkles,
  Users,
  CreditCard,
  Layers,
  ArrowRight,
  TrendingUp,
  Tag,
  CheckCircle2,
  Trash2,
  Edit2,
  X,
  FileSpreadsheet,
} from 'lucide-react';
import {
  BusinessProject,
  BusinessModelOption,
  FactLevel,
} from './businessMvpTypes';
import { FACT_LEVEL_MAP } from './businessMvpData';

interface BusinessModelViewProps {
  projects: BusinessProject[];
  models: BusinessModelOption[];
  selectedProjectId?: string;
  onSaveModel: (model: BusinessModelOption) => void;
  onDeleteModel: (id: string) => void;
  onSelectProject?: (id: string) => void;
}

export const BusinessModelView: React.FC<BusinessModelViewProps> = ({
  projects,
  models,
  selectedProjectId,
  onSaveModel,
  onDeleteModel,
  onSelectProject,
}) => {
  const [filterProjectId, setFilterProjectId] = useState<string>(
    selectedProjectId || 'all'
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingModel, setEditingModel] = useState<Partial<BusinessModelOption> | null>(null);

  const filteredModels = models.filter((m) => {
    if (filterProjectId !== 'all' && m.projectId !== filterProjectId) return false;
    return true;
  });

  const handleOpenCreate = () => {
    const defaultProj = projects.find((p) => p.id === filterProjectId) || projects[0];
    setEditingModel({
      id: 'model-' + Date.now(),
      projectId: defaultProj?.id || '',
      title: '',
      targetCustomer: '',
      valueReason: '',
      channels: '',
      pricing: '',
      costSources: '',
      whyChooseYou: '',
      factLevel: 'speculation',
      isPrimary: false,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (model: BusinessModelOption) => {
    setEditingModel({ ...model });
    setIsModalOpen(true);
  };

  const handleSubmitSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingModel || !editingModel.title?.trim() || !editingModel.projectId) return;

    const finalModel: BusinessModelOption = {
      id: editingModel.id || 'model-' + Date.now(),
      projectId: editingModel.projectId,
      title: editingModel.title.trim(),
      targetCustomer: editingModel.targetCustomer?.trim() || '',
      valueReason: editingModel.valueReason?.trim() || '',
      channels: editingModel.channels?.trim() || '',
      pricing: editingModel.pricing?.trim() || '',
      costSources: editingModel.costSources?.trim() || '',
      whyChooseYou: editingModel.whyChooseYou?.trim() || '',
      factLevel: (editingModel.factLevel as FactLevel) || 'speculation',
      isPrimary: !!editingModel.isPrimary,
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    onSaveModel(finalModel);
    setIsModalOpen(false);
    setEditingModel(null);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* 顶部控制栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-lg border border-[#C9C5FF]">
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold text-[#080F35]/58">筛选关联项目：</label>
          <select
            value={filterProjectId}
            onChange={(e) => setFilterProjectId(e.target.value)}
            className="bg-[#E8EFFF] border border-transparent focus:border-[#080F35] text-[13px] text-[#080F35] rounded-md px-2.5 py-1.5 outline-none cursor-pointer max-w-xs"
          >
            <option value="all">全部商业项目 ({projects.length})</option>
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
          <span>探索新商业模式</span>
        </button>
      </div>

      {/* 模式列表展示 */}
      {filteredModels.length === 0 ? (
        <div className="bg-white rounded-lg border border-[#C9C5FF] p-12 text-center text-[#080F35]/58">
          <Coins size={36} className="mx-auto text-[#080F35]/45 mb-3" />
          <h3 className="text-sm font-semibold text-[#080F35] mb-1">
            暂无商业模式探索记录
          </h3>
          <p className="text-xs text-[#080F35]/58 mb-4">
            一个好的商业想法往往有多种变现路径（如一次性买断、SaaS按月订阅、交付服务提成等）。
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mvp-btn mvp-btn-primary"
          >
            <Plus size={14} />
            <span>添加第一种商业模式</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredModels.map((item) => {
            const project = projects.find((p) => p.id === item.projectId);
            const factMeta = FACT_LEVEL_MAP[item.factLevel] || FACT_LEVEL_MAP.speculation;

            return (
              <div
                key={item.id}
                className="mvp-card hover:border-[#080F35] flex flex-col justify-between group"
              >
                <div>
                  {/* 顶栏：所属项目、主要标识与三层级 Badge */}
                  <div className="flex items-center justify-between mb-2 pb-2 border-b border-[#E8EFFF]">
                    <span className="text-[11px] font-semibold text-[#080F35]/58 bg-[#E8EFFF] px-2 py-0.5 rounded">
                      {project ? project.name : '未关联项目'}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {item.isPrimary && (
                        <span className="text-[10px] bg-[#080F35] text-white px-1.5 py-0.5 rounded font-medium">
                          主推模式
                        </span>
                      )}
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
                  </div>

                  {/* 模式标题 */}
                  <h4 className="text-sm font-bold text-[#080F35] mb-3">
                    {item.title}
                  </h4>

                  {/* 核心 6 维探讨 */}
                  <div className="space-y-2 text-xs">
                    <div className="bg-[#E8EFFF] p-2 rounded border border-[#E8EFFF]">
                      <span className="font-semibold text-[#080F35]/72 block mb-0.5">
                        👥 1. 客户是谁：
                      </span>
                      <span className="text-[#080F35]">{item.targetCustomer || '待定义'}</span>
                    </div>

                    <div className="bg-[#E8EFFF] p-2 rounded border border-[#E8EFFF]">
                      <span className="font-semibold text-[#080F35]/72 block mb-0.5">
                        💡 2. 为什么购买 (给客户算的账)：
                      </span>
                      <span className="text-[#080F35]">{item.valueReason || '待定义'}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-[#E8EFFF] p-2 rounded border border-[#E8EFFF]">
                        <span className="font-semibold text-[#080F35]/72 block mb-0.5">
                          📢 3. 触达渠道：
                        </span>
                        <span className="text-[#080F35]">{item.channels || '待定义'}</span>
                      </div>

                      <div className="bg-[#E8EFFF] p-2 rounded border border-[#E8EFFF]">
                        <span className="font-semibold text-[#080F35]/72 block mb-0.5">
                          💰 4. 收费方式与定价：
                        </span>
                        <span className="text-[#080F35] font-medium text-[#080F35]">
                          {item.pricing || '待定义'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-[#E8EFFF] p-2 rounded border border-[#E8EFFF]">
                        <span className="font-semibold text-[#080F35]/72 block mb-0.5">
                          📉 5. 成本从何产生：
                        </span>
                        <span className="text-[#080F35]">{item.costSources || '待定义'}</span>
                      </div>

                      <div className="bg-[#E8EFFF] p-2 rounded border border-[#E8EFFF]">
                        <span className="font-semibold text-[#080F35]/72 block mb-0.5">
                          💎 6. 为什么选择你：
                        </span>
                        <span className="text-[#080F35]">{item.whyChooseYou || '待定义'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 底部操作 */}
                <div className="pt-3 mt-3 border-t border-[#E8EFFF] flex items-center justify-between text-[11px] text-[#080F35]/58">
                  <span>更新于 {item.updatedAt}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(item)}
                      className="p-1 rounded text-[#080F35]/45 hover:text-[#080F35]"
                      title="编辑商业模式"
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`确定删除商业模式「${item.title}」吗？`)) {
                          onDeleteModel(item.id);
                        }
                      }}
                      className="p-1 rounded text-[#080F35]/45 hover:text-[#080F35]"
                      title="删除商业模式"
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

      {/* 新建/编辑弹窗 */}
      {isModalOpen && editingModel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg border border-[#C9C5FF] overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#C9C5FF]">
              <h3 className="text-sm font-bold text-[#080F35]">
                {editingModel.title ? '编辑商业模式' : '探索新商业模式'}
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
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  关联商业项目 <span className="text-[#080F35]">*</span>
                </label>
                <select
                  required
                  value={editingModel.projectId || ''}
                  onChange={(e) =>
                    setEditingModel({ ...editingModel, projectId: e.target.value })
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
                  模式名称（如：SaaS按月订阅、私有化一次性买断+年保） <span className="text-[#080F35]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="例如：按用户席位订阅制 (¥49/人/月)"
                  value={editingModel.title || ''}
                  onChange={(e) =>
                    setEditingModel({ ...editingModel, title: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  1. 目标客户是谁（明确具体付款决策人）
                </label>
                <input
                  type="text"
                  placeholder="例如：中小型外贸工厂外贸主管或私营老板"
                  value={editingModel.targetCustomer || ''}
                  onChange={(e) =>
                    setEditingModel({ ...editingModel, targetCustomer: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  2. 客户为什么购买（给客户算的明白账）
                </label>
                <textarea
                  rows={2}
                  placeholder="例如：每月花 ¥200，但能挽回一次数十万的海外钓鱼假买家骗局"
                  value={editingModel.valueReason || ''}
                  onChange={(e) =>
                    setEditingModel({ ...editingModel, valueReason: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    3. 触达渠道
                  </label>
                  <input
                    type="text"
                    placeholder="例如：行业微信群、地推"
                    value={editingModel.channels || ''}
                    onChange={(e) =>
                      setEditingModel({ ...editingModel, channels: e.target.value })
                    }
                    className="mvp-editable-block"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    4. 收费方式与定价
                  </label>
                  <input
                    type="text"
                    placeholder="例如：¥8800买断 + ¥2400/年"
                    value={editingModel.pricing || ''}
                    onChange={(e) =>
                      setEditingModel({ ...editingModel, pricing: e.target.value })
                    }
                    className="mvp-editable-block"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    5. 成本从哪里产生
                  </label>
                  <input
                    type="text"
                    placeholder="例如：主机硬件成本、交付工时"
                    value={editingModel.costSources || ''}
                    onChange={(e) =>
                      setEditingModel({ ...editingModel, costSources: e.target.value })
                    }
                    className="mvp-editable-block"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    6. 为什么选择你
                  </label>
                  <input
                    type="text"
                    placeholder="例如：比大厂便宜90%，上门交付"
                    value={editingModel.whyChooseYou || ''}
                    onChange={(e) =>
                      setEditingModel({ ...editingModel, whyChooseYou: e.target.value })
                    }
                    className="mvp-editable-block"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 items-center pt-1">
                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    信息置信层级
                  </label>
                  <select
                    value={editingModel.factLevel || 'speculation'}
                    onChange={(e) =>
                      setEditingModel({
                        ...editingModel,
                        factLevel: e.target.value as FactLevel,
                      })
                    }
                    className="mvp-editable-block cursor-pointer text-xs"
                  >
                    <option value="fact">🟢 已确认事实 (已有客户真金白银付款)</option>
                    <option value="speculation">🟡 分析与推测 (AI/逻辑推导假说)</option>
                    <option value="question">🔴 待验证问题 (未知但关键盲区)</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 mt-4">
                  <input
                    type="checkbox"
                    id="isPrimaryCheck"
                    checked={!!editingModel.isPrimary}
                    onChange={(e) =>
                      setEditingModel({ ...editingModel, isPrimary: e.target.checked })
                    }
                    className="w-4 h-4 rounded text-[#080F35]"
                  />
                  <label htmlFor="isPrimaryCheck" className="text-xs text-[#080F35] select-none cursor-pointer">
                    设为当前主推模式
                  </label>
                </div>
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
                  保存商业模式
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
