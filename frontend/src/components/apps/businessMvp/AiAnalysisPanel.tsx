/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 商业MVP实验室：AI 商业分析与就地编辑 (AI Business Analysis)
 */

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Clock,
  Coins,
  Target,
  ArrowRight,
  TrendingUp,
  FileText,
  Edit2,
  Check,
} from 'lucide-react';
import { BusinessIdea, BusinessAnalysis } from './businessMvpTypes';
import { BUSINESS_TYPE_MAP } from './businessMvpData';

function createAnalysisDraft(idea: BusinessIdea): BusinessAnalysis {
  const audience = idea.targetUser || '目标用户';
  return {
    marketDemand: idea.painPoint ? `待验证的需求：${idea.painPoint}` : '访谈目标用户，记录反复出现的需求。',
    targetUsersInsight: audience,
    competitorAnalysis: '调研用户正在使用的替代方案及其成本。',
    monetization: '用试单验证用户是否愿意付费。',
    keyRisks: '需求强度、触达和交付成本有待验证。',
    resourceRecommendation: '先使用现有渠道招募访谈对象。',
    lowestCostMvp: {
      suggestedAction: `联系 ${audience}，演示并尝试手动交付一次核心服务。`,
      timeEstimate: '48 小时',
      budgetEstimate: '优先使用现有资源',
      successMetric: '记录试用反馈和明确的付费意向。',
    },
    lastAnalyzedAt: new Date().toISOString().slice(0, 10),
  };
}

interface AiAnalysisPanelProps {
  ideas: BusinessIdea[];
  selectedIdeaId: string;
  onSelectIdeaId: (id: string) => void;
  onUpdateIdeaAnalysis: (ideaId: string, analysis: BusinessAnalysis) => void;
  onNavigateToExperiments?: () => void;
}

export const AiAnalysisPanel: React.FC<AiAnalysisPanelProps> = ({
  ideas,
  selectedIdeaId,
  onSelectIdeaId,
  onUpdateIdeaAnalysis,
  onNavigateToExperiments,
}) => {
  const currentIdea = ideas.find((i) => i.id === selectedIdeaId) || ideas[0];

  // 当前正在编辑的分析结果副本
  const [analysisState, setAnalysisState] = useState<BusinessAnalysis | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [saveToast, setSaveToast] = useState(false);

  // 当选中的想法变化时同步状态
  useEffect(() => {
    if (currentIdea) {
      if (currentIdea.analysis) {
        setAnalysisState({ ...currentIdea.analysis });
      } else {
        // 如果当前想法还没有分析，自动生成一份专业的初始分析
        const generated = createAnalysisDraft(currentIdea);
        setAnalysisState(generated);
        onUpdateIdeaAnalysis(currentIdea.id, generated);
      }
    }
  }, [currentIdea?.id]);

  if (!currentIdea || !analysisState) {
    return (
      <div className="bg-white rounded-lg border border-[#C9C5FF] p-12 text-center text-[#080F35]/58">
        暂无可分析的商业想法，请先在想法库中创建想法。
      </div>
    );
  }

  const typeMeta = BUSINESS_TYPE_MAP[currentIdea.type] || BUSINESS_TYPE_MAP.other;

  // 手动重新生成
  const handleRegenerate = () => {
    setIsGenerating(true);
    setTimeout(() => {
      const regenerated = createAnalysisDraft(currentIdea);
      setAnalysisState(regenerated);
      onUpdateIdeaAnalysis(currentIdea.id, regenerated);
      setIsGenerating(false);
      triggerToast('已重新生成待验证的分析草稿');
    }, 600);
  };

  // 保存当前手动编辑的结果
  const handleSaveEdits = () => {
    if (!analysisState) return;
    onUpdateIdeaAnalysis(currentIdea.id, analysisState);
    triggerToast('已保存对分析结果的修改');
  };

  const triggerToast = (msg: string) => {
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2200);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* 顶部想法切换栏与操作栏 */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-lg border border-[#C9C5FF]">
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold text-[#080F35]/58">当前分析的想法：</label>
          <select
            value={currentIdea.id}
            onChange={(e) => onSelectIdeaId(e.target.value)}
            className="bg-[#E8EFFF] border border-transparent focus:border-[#080F35] text-sm font-semibold text-[#080F35] rounded-md px-3 py-1.5 outline-none cursor-pointer max-w-xs"
          >
            {ideas.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
          <span
            className="mvp-badge text-[11px]"
            style={{
              backgroundColor: typeMeta.bg,
              color: typeMeta.color,
            }}
          >
            {typeMeta.label}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {saveToast && (
            <span className="text-xs text-[#080F35] font-medium flex items-center gap-1">
              <Check size={13} /> 已保存
            </span>
          )}

          <button
            type="button"
            onClick={handleRegenerate}
            disabled={isGenerating}
            className="mvp-btn mvp-btn-secondary"
            title="结合精益创业框架与商业三问重新生成"
          >
            <RotateCcw size={13} className={isGenerating ? 'animate-spin' : ''} />
            <span>{isGenerating ? '推演生成中...' : '重新智能推演'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveEdits}
            className="mvp-btn mvp-btn-primary"
            title="保存当前直接编辑的文字"
          >
            <Save size={13} />
            <span>保存修改</span>
          </button>
        </div>
      </div>

      {/* 核心价值：直接回答商业三问 (置顶卡片) */}
      <div className="mvp-three-questions-box bg-white shadow-xs">
        <div className="mvp-three-questions-header">
          <Target size={16} className="text-[#080F35]" />
          <span>直击商业核心三问 · 减少关键不确定性</span>
          <span className="text-xs text-[#080F35]/58 font-normal ml-auto">
            最后更新于：{analysisState.lastAnalyzedAt || '刚刚'}
          </span>
        </div>

        <div className="mvp-questions-grid">
          {/* 问题 1：这个商业想法真的有市场吗？ */}
          <div className="mvp-q-card border-l-2 border-l-[#0131CD]">
            <div className="mvp-q-num">Question 01</div>
            <div className="mvp-q-title">这个商业想法真的有市场需求吗？</div>
            <div className="mvp-q-desc">
              {analysisState.marketDemand ? (
                <textarea
                  rows={3}
                  value={analysisState.marketDemand}
                  onChange={(e) =>
                    setAnalysisState({
                      ...analysisState,
                      marketDemand: e.target.value,
                    })
                  }
                  className="w-full bg-transparent border-none p-0 text-xs text-[#080F35]/86 focus:outline-none focus:ring-1 focus:ring-black/10 rounded resize-none"
                  title="可直接点击编辑"
                />
              ) : (
                '待明确真实用户支付意愿与高频替代成本。'
              )}
            </div>
          </div>

          {/* 问题 2：我们用什么最低成本的方式证明它？ */}
          <div className="mvp-q-card border-l-2 border-l-[#080F35]">
            <div className="mvp-q-num">Question 02</div>
            <div className="mvp-q-title">我们用什么最低成本的方式证明它？</div>
            <div className="mvp-q-desc">
              <textarea
                rows={3}
                value={analysisState.lowestCostMvp.suggestedAction}
                onChange={(e) =>
                  setAnalysisState({
                    ...analysisState,
                    lowestCostMvp: {
                      ...analysisState.lowestCostMvp,
                      suggestedAction: e.target.value,
                    },
                  })
                }
                className="w-full bg-transparent border-none p-0 text-xs text-[#080F35]/86 focus:outline-none focus:ring-1 focus:ring-black/10 rounded resize-none"
                title="可直接点击编辑"
              />
              <div className="mt-2 flex items-center gap-3 text-[11px] text-[#080F35]/58 font-medium border-t border-[#C9C5FF] pt-1.5">
                <span className="flex items-center gap-1">
                  <Clock size={11} /> 预计：{analysisState.lowestCostMvp.timeEstimate}
                </span>
                <span className="flex items-center gap-1">
                  <Coins size={11} /> 预算：{analysisState.lowestCostMvp.budgetEstimate}
                </span>
              </div>
            </div>
          </div>

          {/* 问题 3：下一步值得投入多少资源？ */}
          <div className="mvp-q-card border-l-2 border-l-[#080F35]">
            <div className="mvp-q-num">Question 03</div>
            <div className="mvp-q-title">下一步值得投入多少资源？</div>
            <div className="mvp-q-desc">
              <textarea
                rows={3}
                value={analysisState.resourceRecommendation}
                onChange={(e) =>
                  setAnalysisState({
                    ...analysisState,
                    resourceRecommendation: e.target.value,
                  })
                }
                className="w-full bg-transparent border-none p-0 text-xs text-[#080F35]/86 focus:outline-none focus:ring-1 focus:ring-black/10 rounded resize-none"
                title="可直接点击编辑"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 详细可就地编辑模块网格 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* 1. 目标用户画像与使用场景 */}
        <div className="bg-white rounded-lg border border-[#C9C5FF] p-4 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-bold text-[#080F35] flex items-center gap-1.5">
              <span>🎯 目标用户真实画像与场景特征</span>
            </h4>
            <span className="text-[11px] text-[#080F35]/45 flex items-center gap-1">
              <Edit2 size={10} /> 就地编辑
            </span>
          </div>
          <textarea
            rows={5}
            value={analysisState.targetUsersInsight}
            onChange={(e) =>
              setAnalysisState({
                ...analysisState,
                targetUsersInsight: e.target.value,
              })
            }
            className="mvp-editable-block flex-1 resize-y"
            placeholder="描述目标人群画像、痛点触发场景与情绪体验..."
          />
        </div>

        {/* 2. 现有替代品与差异化破局点 */}
        <div className="bg-white rounded-lg border border-[#C9C5FF] p-4 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-bold text-[#080F35] flex items-center gap-1.5">
              <span>⚔️ 竞争格局与差异化切入点</span>
            </h4>
            <span className="text-[11px] text-[#080F35]/45 flex items-center gap-1">
              <Edit2 size={10} /> 就地编辑
            </span>
          </div>
          <textarea
            rows={5}
            value={analysisState.competitorAnalysis}
            onChange={(e) =>
              setAnalysisState({
                ...analysisState,
                competitorAnalysis: e.target.value,
              })
            }
            className="mvp-editable-block flex-1 resize-y"
            placeholder="用户目前在用什么？现有产品的缺点是什么？你的切入优势在哪..."
          />
        </div>

        {/* 3. 盈利方式与单位经济模型 */}
        <div className="bg-white rounded-lg border border-[#C9C5FF] p-4 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-bold text-[#080F35] flex items-center gap-1.5">
              <span>💰 盈利模式与单位经济学 (Unit Economics)</span>
            </h4>
            <span className="text-[11px] text-[#080F35]/45 flex items-center gap-1">
              <Edit2 size={10} /> 就地编辑
            </span>
          </div>
          <textarea
            rows={5}
            value={analysisState.monetization}
            onChange={(e) =>
              setAnalysisState({
                ...analysisState,
                monetization: e.target.value,
              })
            }
            className="mvp-editable-block flex-1 resize-y"
            placeholder="定价模式、客单价测算、预估毛利率、边际交付成本..."
          />
        </div>

        {/* 4. 潜在致命风险与可能死因 */}
        <div className="bg-white rounded-lg border border-[#C9C5FF] p-4 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-bold text-[#080F35] flex items-center gap-1.5">
              <AlertTriangle size={14} />
              <span>潜在致命风险（如果它会死，死在哪？）</span>
            </h4>
            <span className="text-[11px] text-[#080F35]/45 flex items-center gap-1">
              <Edit2 size={10} /> 就地编辑
            </span>
          </div>
          <textarea
            rows={5}
            value={analysisState.keyRisks}
            onChange={(e) =>
              setAnalysisState({
                ...analysisState,
                keyRisks: e.target.value,
              })
            }
            className="mvp-editable-block flex-1 resize-y border-[#080F35] focus:border-[#080F35]"
            placeholder="政策合规、获客成本高昂、伪需求、巨头挤压、单点技术故障..."
          />
        </div>
      </div>

      {/* 底部行动建议栏：一键去往实验 */}
      <div className="bg-[#E8EFFF] border border-[#C9C5FF] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-[#080F35]">
            💡 最小成本行动已就绪：{analysisState.lowestCostMvp.suggestedAction}
          </div>
          <div className="text-[11px] text-[#080F35]/58">
            评判标准：{analysisState.lowestCostMvp.successMetric}
          </div>
        </div>

        {onNavigateToExperiments && (
          <button
            type="button"
            onClick={onNavigateToExperiments}
            className="mvp-btn mvp-btn-primary"
          >
            <span>进入 MVP 实验中心建立验证任务</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>
    </div>
  );
};
