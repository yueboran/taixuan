/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 商业MVP实验室：MVP 实验记录与证据收集 (Experiment Tracker)
 */

import React, { useState, useMemo } from 'react';
import {
  FlaskConical,
  Plus,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Clock,
  ArrowRight,
  TrendingUp,
  AlertCircle,
  Edit2,
  Trash2,
  FileCheck,
  Tag,
  Target,
  DollarSign,
  X,
  PlusCircle,
} from 'lucide-react';
import {
  Experiment,
  BusinessIdea,
} from './businessMvpTypes';

type ExperimentStatus = Experiment['status'];
type ExperimentResult = Experiment['result'];
type IterationDecision = Experiment['decision'];

interface ExperimentTrackerProps {
  ideas: BusinessIdea[];
  experiments: Experiment[];
  selectedIdeaId?: string;
  onSaveExperiment: (exp: Experiment) => void;
  onDeleteExperiment: (id: string) => void;
  onSelectIdeaId?: (id: string) => void;
}

// 状态字典
const STATUS_MAP: Record<ExperimentStatus, { label: string; bg: string; color: string }> = {
  planning: { label: '待开始', bg: '#E8EFFF', color: 'rgba(8, 15, 53, 0.58)' },
  running: { label: '进行中', bg: '#E8EFFF', color: '#0131CD' },
  completed: { label: '已完成', bg: '#B9FC01', color: '#B9FC01' },
  cancelled: { label: '已取消', bg: '#E8EFFF', color: '#080F35' },
};

// 结论字典
const RESULT_MAP: Record<ExperimentResult, { label: string; color: string }> = {
  validated: { label: '✓ 假设已验证', color: '#B9FC01' },
  invalidated: { label: '✕ 假设已证伪', color: '#080F35' },
  inconclusive: { label: '？证据不足/待定', color: '#080F35' },
  pending: { label: '进行中验证中', color: 'rgba(8, 15, 53, 0.58)' },
};

// 决策字典
const DECISION_MAP: Record<IterationDecision, { label: string; bg: string; color: string }> = {
  persevere: { label: '推进加码 (Persevere)', bg: '#B9FC01', color: '#B9FC01' },
  pivot: { label: '调整转型 (Pivot)', bg: '#C9C5FF', color: '#080F35' },
  kill: { label: '果断终止 (Kill)', bg: '#E8EFFF', color: '#080F35' },
  pending: { label: '待出结果', bg: '#E8EFFF', color: 'rgba(8, 15, 53, 0.58)' },
};

export const ExperimentTracker: React.FC<ExperimentTrackerProps> = ({
  ideas,
  experiments,
  selectedIdeaId,
  onSaveExperiment,
  onDeleteExperiment,
  onSelectIdeaId,
}) => {
  const [filterIdeaId, setFilterIdeaId] = useState<string>(selectedIdeaId || 'all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterResult, setFilterResult] = useState<string>('all');

  // 新建/编辑实验弹窗
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExp, setEditingExp] = useState<Partial<Experiment> | null>(null);
  const [newEvidenceInput, setNewEvidenceInput] = useState('');

  // 过滤后的实验列表
  const filteredExperiments = useMemo(() => {
    return experiments.filter((exp) => {
      if (filterIdeaId !== 'all' && exp.ideaId !== filterIdeaId) return false;
      if (filterStatus !== 'all' && exp.status !== filterStatus) return false;
      if (filterResult !== 'all' && exp.result !== filterResult) return false;
      return true;
    });
  }, [experiments, filterIdeaId, filterStatus, filterResult]);

  // 打开新建弹窗
  const handleOpenCreate = () => {
    const defaultIdea = ideas.find((i) => i.id === filterIdeaId) || ideas[0];
    setEditingExp({
      id: 'exp-' + Date.now(),
      ideaId: defaultIdea?.id || '',
      title: '',
      hypothesis: '',
      action: defaultIdea?.analysis?.lowestCostMvp?.suggestedAction || '',
      status: 'running',
      result: 'pending',
      feedback: '',
      evidenceList: [],
      nextStep: '',
      decision: 'pending',
      cost: '耗时约 4 小时，花费 ¥0',
      createdAt: new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    setNewEvidenceInput('');
    setIsModalOpen(true);
  };

  // 打开编辑
  const handleOpenEdit = (exp: Experiment) => {
    setEditingExp({ ...exp });
    setNewEvidenceInput('');
    setIsModalOpen(true);
  };

  // 提交保存实验
  const handleSubmitSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExp || !editingExp.title?.trim() || !editingExp.ideaId) return;

    const finalExp: Experiment = {
      id: editingExp.id || 'exp-' + Date.now(),
      ideaId: editingExp.ideaId,
      title: editingExp.title.trim(),
      hypothesis: editingExp.hypothesis?.trim() || '',
      action: editingExp.action?.trim() || '',
      status: (editingExp.status as ExperimentStatus) || 'running',
      result: (editingExp.result as ExperimentResult) || 'pending',
      feedback: editingExp.feedback?.trim() || '',
      evidenceList: editingExp.evidenceList || [],
      nextStep: editingExp.nextStep?.trim() || '',
      decision: (editingExp.decision as IterationDecision) || 'pending',
      cost: editingExp.cost?.trim() || '未填成本',
      createdAt: editingExp.createdAt || new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    onSaveExperiment(finalExp);
    setIsModalOpen(false);
    setEditingExp(null);
  };

  // 追加证据条目
  const handleAddEvidence = () => {
    if (!newEvidenceInput.trim() || !editingExp) return;
    const list = [...(editingExp.evidenceList || []), newEvidenceInput.trim()];
    setEditingExp({ ...editingExp, evidenceList: list });
    setNewEvidenceInput('');
  };

  // 移除证据条目
  const handleRemoveEvidence = (index: number) => {
    if (!editingExp) return;
    const list = [...(editingExp.evidenceList || [])];
    list.splice(index, 1);
    setEditingExp({ ...editingExp, evidenceList: list });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* 顶部过滤控制台 */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-lg border border-[#C9C5FF]">
        <div className="flex items-center gap-3 flex-1 min-w-[280px]">
          {/* 按商业想法过滤 */}
          <select
            value={filterIdeaId}
            onChange={(e) => setFilterIdeaId(e.target.value)}
            className="bg-[#E8EFFF] border border-transparent focus:border-[#080F35] text-[13px] text-[#080F35] rounded-md px-2.5 py-1.5 outline-none cursor-pointer max-w-xs"
          >
            <option value="all">关联商业想法：全部 ({ideas.length})</option>
            {ideas.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>

          {/* 状态过滤 */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-[#E8EFFF] border border-transparent focus:border-[#080F35] text-[13px] text-[#080F35] rounded-md px-2.5 py-1.5 outline-none cursor-pointer"
          >
            <option value="all">所有状态</option>
            {Object.entries(STATUS_MAP).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>

          {/* 结论过滤 */}
          <select
            value={filterResult}
            onChange={(e) => setFilterResult(e.target.value)}
            className="bg-[#E8EFFF] border border-transparent focus:border-[#080F35] text-[13px] text-[#080F35] rounded-md px-2.5 py-1.5 outline-none cursor-pointer"
          >
            <option value="all">所有验证结论</option>
            {Object.entries(RESULT_MAP).map(([key, meta]) => (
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
          <span>新建 MVP 实验</span>
        </button>
      </div>

      {/* 实验卡片列表 */}
      {filteredExperiments.length === 0 ? (
        <div className="bg-white rounded-lg border border-[#C9C5FF] p-12 text-center">
          <FlaskConical size={36} className="mx-auto text-[#080F35]/45 mb-3" />
          <h3 className="text-sm font-semibold text-[#080F35] mb-1">
            暂无匹配的 MVP 实验记录
          </h3>
          <p className="text-xs text-[#080F35]/58 mb-4">
            设计一个极小代价的行动（如手动服务、朋友圈发帖或单页预售），快速测试真实需求。
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mvp-btn mvp-btn-primary"
          >
            <Plus size={14} />
            <span>发起第一个实验</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredExperiments.map((exp) => {
            const relatedIdea = ideas.find((i) => i.id === exp.ideaId);
            const statusMeta = STATUS_MAP[exp.status] || STATUS_MAP.running;
            const resMeta = RESULT_MAP[exp.result] || RESULT_MAP.pending;
            const decMeta = DECISION_MAP[exp.decision] || DECISION_MAP.pending;

            return (
              <div
                key={exp.id}
                className="mvp-card hover:border-[#080F35] flex flex-col gap-3 group"
              >
                {/* 顶栏：关联项目、实验标题、状态与决策 */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8EFFF] pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-[#080F35]/58 bg-[#E8EFFF] px-2 py-0.5 rounded">
                      {relatedIdea ? relatedIdea.title : '未关联项目'}
                    </span>
                    <h4 className="text-sm font-bold text-[#080F35] m-0">
                      {exp.title}
                    </h4>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* 结论 */}
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: resMeta.color }}
                    >
                      {resMeta.label}
                    </span>

                    {/* 状态徽标 */}
                    <span
                      className="text-[11px] px-2 py-0.5 rounded-full font-medium"
                      style={{
                        backgroundColor: statusMeta.bg,
                        color: statusMeta.color,
                      }}
                    >
                      {statusMeta.label}
                    </span>

                    {/* 决策结果 */}
                    <span
                      className="text-[11px] px-2 py-0.5 rounded font-medium"
                      style={{
                        backgroundColor: decMeta.bg,
                        color: decMeta.color,
                      }}
                    >
                      {decMeta.label}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleOpenEdit(exp)}
                      className="p-1 rounded text-[#080F35]/45 hover:text-[#080F35]"
                      title="编辑实验"
                    >
                      <Edit2 size={13} />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`确定删除实验「${exp.title}」吗？`)) {
                          onDeleteExperiment(exp.id);
                        }
                      }}
                      className="p-1 rounded text-[#080F35]/45 hover:text-[#080F35]"
                      title="删除实验"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* 核心 4 块结构化记录 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {/* 想验证的核心假设 */}
                  <div className="bg-[#E8EFFF] border border-[#E8EFFF] rounded p-2.5">
                    <div className="font-semibold text-[#080F35]/72 mb-1 flex items-center gap-1">
                      <Target size={12} />
                      <span>想验证的核心假设 (Hypothesis)</span>
                    </div>
                    <div className="text-[#080F35] leading-relaxed">
                      {exp.hypothesis || '未详细填写'}
                    </div>
                  </div>

                  {/* 采取的具体最低成本行动 */}
                  <div className="bg-[#E8EFFF] border border-[#E8EFFF] rounded p-2.5">
                    <div className="font-semibold text-[#080F35]/72 mb-1 flex items-center gap-1">
                      <FlaskConical size={12} />
                      <span>采取的最低成本行动 (Action)</span>
                    </div>
                    <div className="text-[#080F35] leading-relaxed">
                      {exp.action || '未详细填写'}
                    </div>
                  </div>

                  {/* 获得的真实反馈 */}
                  <div className="bg-[#E8EFFF] border border-[#E8EFFF] rounded p-2.5">
                    <div className="font-semibold text-[#080F35]/72 mb-1 flex items-center gap-1">
                      <FileCheck size={12} />
                      <span>获得的定性/定量反馈 (Feedback)</span>
                    </div>
                    <div className="text-[#080F35] leading-relaxed">
                      {exp.feedback || '实验推进中，暂未录入反馈'}
                    </div>
                  </div>

                  {/* 下一步想做什么 */}
                  <div className="bg-[#E8EFFF] border border-[#E8EFFF] rounded p-2.5">
                    <div className="font-semibold text-[#080F35]/72 mb-1 flex items-center gap-1">
                      <ArrowRight size={12} />
                      <span>下一步决策与资源投入 (Next Step)</span>
                    </div>
                    <div className="text-[#080F35] leading-relaxed">
                      {exp.nextStep || '待明确'}
                    </div>
                  </div>
                </div>

                {/* 有效证据列表 (Evidence) */}
                {exp.evidenceList && exp.evidenceList.length > 0 && (
                  <div className="bg-white border border-[#C9C5FF] rounded p-2 text-xs">
                    <span className="font-semibold text-[#080F35]/72 mr-2">
                      有效证据 ({exp.evidenceList.length}):
                    </span>
                    <div className="inline-flex flex-wrap gap-1.5 mt-1">
                      {exp.evidenceList.map((evidence, idx) => (
                        <span
                          key={idx}
                          className="bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25 px-2 py-0.5 rounded text-[11px] font-medium"
                        >
                          📎 {evidence}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* 底部小字：成本与创建时间 */}
                <div className="flex items-center justify-between text-[11px] text-[#080F35]/58 pt-1">
                  <span className="flex items-center gap-1">
                    <DollarSign size={11} /> 实际成本与耗时：{exp.cost}
                  </span>
                  <span>发起于 {exp.createdAt}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 新建/编辑实验弹窗 */}
      {isModalOpen && editingExp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg border border-[#C9C5FF] overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#C9C5FF]">
              <h3 className="text-sm font-bold text-[#080F35]">
                {editingExp.title ? '编辑 MVP 实验记录' : '新建 MVP 验证实验'}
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
              {/* 关联商业想法 */}
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  关联商业想法 <span className="text-[#080F35]">*</span>
                </label>
                <select
                  required
                  value={editingExp.ideaId || ''}
                  onChange={(e) =>
                    setEditingExp({ ...editingExp, ideaId: e.target.value })
                  }
                  className="mvp-editable-block cursor-pointer"
                >
                  <option value="">请选择想法...</option>
                  {ideas.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* 实验标题 */}
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  实验名称 / 动作主题 <span className="text-[#080F35]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="例如：极简落地页预售转化测试、后备箱快闪试饮日"
                  value={editingExp.title || ''}
                  onChange={(e) =>
                    setEditingExp({ ...editingExp, title: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              {/* 想验证什么 */}
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  想验证的核心假设（Hypothesis）
                </label>
                <textarea
                  rows={2}
                  placeholder="例如：外贸业务员是否愿意为查验可疑买家提单而每次支付 ¥9.9"
                  value={editingExp.hypothesis || ''}
                  onChange={(e) =>
                    setEditingExp({ ...editingExp, hypothesis: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              {/* 采取的具体行动 */}
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  采取的最低成本行动（Action）
                </label>
                <textarea
                  rows={2}
                  placeholder="例如：不写插件代码，手动在微信群提供 10 个免费名额，看是否有人私聊并转账"
                  value={editingExp.action || ''}
                  onChange={(e) =>
                    setEditingExp({ ...editingExp, action: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              {/* 状态与结论与决策 */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    实验状态
                  </label>
                  <select
                    value={editingExp.status || 'running'}
                    onChange={(e) =>
                      setEditingExp({
                        ...editingExp,
                        status: e.target.value as ExperimentStatus,
                      })
                    }
                    className="mvp-editable-block cursor-pointer text-xs"
                  >
                    {Object.entries(STATUS_MAP).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    验证结论
                  </label>
                  <select
                    value={editingExp.result || 'pending'}
                    onChange={(e) =>
                      setEditingExp({
                        ...editingExp,
                        result: e.target.value as ExperimentResult,
                      })
                    }
                    className="mvp-editable-block cursor-pointer text-xs"
                  >
                    {Object.entries(RESULT_MAP).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    迭代决策
                  </label>
                  <select
                    value={editingExp.decision || 'pending'}
                    onChange={(e) =>
                      setEditingExp({
                        ...editingExp,
                        decision: e.target.value as IterationDecision,
                      })
                    }
                    className="mvp-editable-block cursor-pointer text-xs"
                  >
                    {Object.entries(DECISION_MAP).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 获得的反馈 */}
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  获得的定性/定量反馈（Feedback）
                </label>
                <textarea
                  rows={2}
                  placeholder="例如：2小时内11位业务员私聊，识别出1家黑名单，当场收到50元微信红包感谢..."
                  value={editingExp.feedback || ''}
                  onChange={(e) =>
                    setEditingExp({ ...editingExp, feedback: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              {/* 有效证据管理 */}
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  有效证据记录（微信截图、收款单号、访谈记录等）
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    placeholder="例如：微信群业务员咨询截图、实收6笔订金转账记录..."
                    value={newEvidenceInput}
                    onChange={(e) => setNewEvidenceInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddEvidence();
                      }
                    }}
                    className="mvp-editable-block flex-1"
                  />
                  <button
                    type="button"
                    onClick={handleAddEvidence}
                    className="mvp-btn mvp-btn-secondary"
                  >
                    <Plus size={13} />
                    <span>添加</span>
                  </button>
                </div>

                {editingExp.evidenceList && editingExp.evidenceList.length > 0 && (
                  <div className="flex flex-col gap-1">
                    {editingExp.evidenceList.map((ev, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between bg-[#E8EFFF] px-2 py-1 rounded text-xs text-[#080F35]"
                      >
                        <span>📎 {ev}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveEvidence(idx)}
                          className="text-[#080F35]/45 hover:text-[#080F35]"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 下一步行动 */}
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  下一步决策与行动（Next Step）
                </label>
                <input
                  type="text"
                  placeholder="例如：在3天内产出极简Demo，开展20人封闭内测"
                  value={editingExp.nextStep || ''}
                  onChange={(e) =>
                    setEditingExp({ ...editingExp, nextStep: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              {/* 耗时与花费 */}
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  成本与耗时
                </label>
                <input
                  type="text"
                  placeholder="例如：耗时 4 小时，物料花费 ¥50"
                  value={editingExp.cost || ''}
                  onChange={(e) =>
                    setEditingExp({ ...editingExp, cost: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              {/* 底部操作 */}
              <div className="pt-3 border-t border-[#C9C5FF] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="mvp-btn mvp-btn-secondary"
                >
                  取消
                </button>
                <button type="submit" className="mvp-btn mvp-btn-primary">
                  保存实验记录
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
