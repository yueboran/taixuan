/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 商业MVP实验室：商业画布与六大维度探索 (Lean Canvas & Six Tabs)
 * 对应第二张设计图：商业画布、假设管理、实验设计、MVP制作、数据与证据、迭代决策
 */

import React, { useState } from 'react';
import {
  Layers,
  Save,
  CheckCircle2,
  FileSpreadsheet,
  Target,
  FlaskConical,
  Wrench,
  Database,
  GitBranch,
  Edit2,
  Check,
  Plus,
} from 'lucide-react';
import { BusinessIdea, LeanCanvas, Experiment } from './businessMvpTypes';

interface LeanCanvasSectionProps {
  ideas: BusinessIdea[];
  selectedIdeaId: string;
  experiments: Experiment[];
  onSelectIdeaId: (id: string) => void;
  onUpdateIdeaCanvas: (ideaId: string, canvas: LeanCanvas) => void;
}

type TabType =
  | 'canvas'
  | 'hypothesis'
  | 'design'
  | 'mvp-build'
  | 'evidence'
  | 'decision';

const TAB_CONFIG: { key: TabType; label: string; icon: any; desc: string }[] = [
  {
    key: 'canvas',
    label: '商业画布',
    icon: Layers,
    desc: '在一张结构化画布上编辑目标客户、用户问题、价值主张、渠道、收入和成本。每个模块均支持就地编辑。',
  },
  {
    key: 'hypothesis',
    label: '假设管理',
    icon: Target,
    desc: '把可能让商业项目失败的最脆弱致命假设挑出来，按风险优先级排序。',
  },
  {
    key: 'design',
    label: '实验设计',
    icon: FlaskConical,
    desc: '为高危假设匹配 48 小时内的极低成本验证方案，明确成功标准。',
  },
  {
    key: 'mvp-build',
    label: 'MVP 制作',
    icon: Wrench,
    desc: '选择最小可行产品交付载体（人工 Concierge、落地页、社群、飞书表格、线下快闪）。',
  },
  {
    key: 'evidence',
    label: '数据与证据',
    icon: Database,
    desc: '汇总来自真实市场的一手定性访谈反馈、意向订单与收款截图凭证。',
  },
  {
    key: 'decision',
    label: '迭代决策',
    icon: GitBranch,
    desc: '基于真实证据做出理性决策：继续加码 (Persevere)、小步转型 (Pivot) 还是果断终止 (Kill)。',
  },
];

export const LeanCanvasSection: React.FC<LeanCanvasSectionProps> = ({
  ideas,
  selectedIdeaId,
  experiments,
  onSelectIdeaId,
  onUpdateIdeaCanvas,
}) => {
  const currentIdea = ideas.find((i) => i.id === selectedIdeaId) || ideas[0];
  const [activeSubTab, setActiveSubTab] = useState<TabType>('canvas');

  // 画布本地编辑状态
  const defaultCanvas: LeanCanvas = {
    customerSegments: currentIdea?.targetUser || '目标细分客户群体',
    problem: currentIdea?.painPoint || '核心痛点与现有替代方案的缺陷',
    uniqueValue: currentIdea?.oneLiner || '独特价值主张 (一句话说清优势)',
    solution: '极简且直击痛点的第一版交付方案',
    channels: '定向微信群、行业论坛、熟人转介绍、线下扫街',
    revenueStreams: '单次服务收费 / 轻量月度订阅 / 定金预售',
    costStructure: '零重资产投入，仅包含物料费、域名中转及个人时间成本',
    keyMetrics: '首批付款客户数、定金转化率、深度访谈好评度',
    unfairAdvantage: '深厚的行业人脉或独家一手真实数据黑名单',
  };

  const [canvasState, setCanvasState] = useState<LeanCanvas>(
    currentIdea?.canvas || defaultCanvas
  );
  const [isSavedToast, setIsSavedToast] = useState(false);

  // 当外部切换 idea 时同步
  React.useEffect(() => {
    if (currentIdea) {
      setCanvasState(currentIdea.canvas || {
        customerSegments: currentIdea.targetUser || '',
        problem: currentIdea.painPoint || '',
        uniqueValue: currentIdea.oneLiner || '',
        solution: '极简第一版解决方案',
        channels: '精准社群、朋友圈或线下定点',
        revenueStreams: '按次收费或低门槛预售',
        costStructure: '极低启动成本',
        keyMetrics: '有效客户访谈量与真实付费率',
        unfairAdvantage: '领域实战经验与种子客户信任',
      });
    }
  }, [currentIdea?.id]);

  const handleSaveCanvas = () => {
    if (!currentIdea) return;
    onUpdateIdeaCanvas(currentIdea.id, canvasState);
    setIsSavedToast(true);
    setTimeout(() => setIsSavedToast(false), 2000);
  };

  if (!currentIdea) {
    return <div className="p-8 text-center text-sm text-[#080F35]/58">请先在想法库中记录一个想法</div>;
  }

  // 筛选属于当前 idea 的实验
  const ideaExperiments = experiments.filter((e) => e.ideaId === currentIdea.id);

  // 当前激活子标签信息
  const activeTabMeta = TAB_CONFIG.find((t) => t.key === activeSubTab) || TAB_CONFIG[0];
  const ActiveIcon = activeTabMeta.icon;

  return (
    <div className="flex flex-col gap-5">
      {/* 顶部关联想法与子标签切换 (对应第二张设计图) */}
      <div className="bg-white p-4 rounded-lg border border-[#C9C5FF] flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#080F35]/58">商业项目：</span>
            <select
              value={currentIdea.id}
              onChange={(e) => onSelectIdeaId(e.target.value)}
              className="bg-[#E8EFFF] border border-transparent focus:border-[#080F35] text-sm font-semibold text-[#080F35] rounded-md px-3 py-1 outline-none cursor-pointer"
            >
              {ideas.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </div>

          {activeSubTab === 'canvas' && (
            <div className="flex items-center gap-2">
              {isSavedToast && (
                <span className="text-xs text-[#080F35] font-medium flex items-center gap-1">
                  <Check size={13} /> 画布已保存
                </span>
              )}
              <button
                type="button"
                onClick={handleSaveCanvas}
                className="mvp-btn mvp-btn-primary"
              >
                <Save size={13} />
                <span>保存画布</span>
              </button>
            </div>
          )}
        </div>

        {/* 六个标签页 (Linear 风格胶囊药丸) */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E8EFFF]">
          {TAB_CONFIG.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.key;
            return (
              <button
                type="button"
                key={tab.key}
                onClick={() => setActiveSubTab(tab.key)}
                className={`mvp-pill-btn ${isActive ? 'active' : ''}`}
              >
                <Icon size={13} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 标签说明卡片 */}
        <div className="bg-[#E8EFFF] border border-[#E8EFFF] rounded-md p-3 text-xs text-[#080F35]/72 flex items-center gap-2">
          <ActiveIcon size={14} className="text-[#080F35] shrink-0" />
          <span>{activeTabMeta.desc}</span>
        </div>
      </div>

      {/* 标签页 1：商业画布 (Lean Canvas 结构化网格) */}
      {activeSubTab === 'canvas' && (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {/* 1. 用户问题 */}
          <div className="mvp-canvas-cell">
            <div className="mvp-canvas-cell-title">
              <span>⚠️ 1. 用户问题与痛点</span>
            </div>
            <textarea
              rows={6}
              value={canvasState.problem}
              onChange={(e) =>
                setCanvasState({ ...canvasState, problem: e.target.value })
              }
              className="mvp-editable-block flex-1 resize-y text-xs"
              placeholder="客户最头疼的三大问题是什么？现有替代品是什么..."
            />
          </div>

          {/* 2. 解决方案 */}
          <div className="mvp-canvas-cell">
            <div className="mvp-canvas-cell-title">
              <span>💡 2. 解决方案 (MVP)</span>
            </div>
            <textarea
              rows={6}
              value={canvasState.solution}
              onChange={(e) =>
                setCanvasState({ ...canvasState, solution: e.target.value })
              }
              className="mvp-editable-block flex-1 resize-y text-xs"
              placeholder="最简单能解决该问题的核心功能与交付形式..."
            />
          </div>

          {/* 3. 独特价值主张 */}
          <div className="mvp-canvas-cell bg-[#FFFFFF]">
            <div className="mvp-canvas-cell-title">
              <span>💎 3. 独特价值主张</span>
            </div>
            <textarea
              rows={6}
              value={canvasState.uniqueValue}
              onChange={(e) =>
                setCanvasState({ ...canvasState, uniqueValue: e.target.value })
              }
              className="mvp-editable-block flex-1 resize-y text-xs font-medium"
              placeholder="清晰、直观、让人过目不忘的差异化承诺..."
            />
          </div>

          {/* 4. 触达渠道 */}
          <div className="mvp-canvas-cell">
            <div className="mvp-canvas-cell-title">
              <span>📢 4. 获客渠道</span>
            </div>
            <textarea
              rows={6}
              value={canvasState.channels}
              onChange={(e) =>
                setCanvasState({ ...canvasState, channels: e.target.value })
              }
              className="mvp-editable-block flex-1 resize-y text-xs"
              placeholder="从哪里找到前 10 个种子客户？免费或极低成本获客路径..."
            />
          </div>

          {/* 5. 目标客户细分 */}
          <div className="mvp-canvas-cell">
            <div className="mvp-canvas-cell-title">
              <span>👥 5. 目标客户细分</span>
            </div>
            <textarea
              rows={6}
              value={canvasState.customerSegments}
              onChange={(e) =>
                setCanvasState({
                  ...canvasState,
                  customerSegments: e.target.value,
                })
              }
              className="mvp-editable-block flex-1 resize-y text-xs"
              placeholder="谁最先付费？早期尝鲜者画像..."
            />
          </div>

          {/* 下排两宽列：成本构成与收入来源 */}
          <div className="mvp-canvas-cell md:col-span-2 lg:col-span-2">
            <div className="mvp-canvas-cell-title">
              <span>📉 6. 成本结构</span>
            </div>
            <textarea
              rows={4}
              value={canvasState.costStructure}
              onChange={(e) =>
                setCanvasState({ ...canvasState, costStructure: e.target.value })
              }
              className="mvp-editable-block flex-1 resize-y text-xs"
              placeholder="起步阶段的固定成本与变动成本..."
            />
          </div>

          <div className="mvp-canvas-cell md:col-span-1 lg:col-span-1">
            <div className="mvp-canvas-cell-title">
              <span>📊 7. 关键衡量指标</span>
            </div>
            <textarea
              rows={4}
              value={canvasState.keyMetrics}
              onChange={(e) =>
                setCanvasState({ ...canvasState, keyMetrics: e.target.value })
              }
              className="mvp-editable-block flex-1 resize-y text-xs"
              placeholder="用来衡量是否成功的核心指标..."
            />
          </div>

          <div className="mvp-canvas-cell md:col-span-3 lg:col-span-2">
            <div className="mvp-canvas-cell-title">
              <span>💰 8. 收入来源与收费机制</span>
            </div>
            <textarea
              rows={4}
              value={canvasState.revenueStreams}
              onChange={(e) =>
                setCanvasState({ ...canvasState, revenueStreams: e.target.value })
              }
              className="mvp-editable-block flex-1 resize-y text-xs"
              placeholder="盈利模式、客单价、付款时机..."
            />
          </div>
        </div>
      )}

      {/* 标签页 2：假设管理 */}
      {activeSubTab === 'hypothesis' && (
        <div className="bg-white rounded-lg border border-[#C9C5FF] p-5">
          <h4 className="text-sm font-bold text-[#080F35] mb-2">高危假设管理清单</h4>
          <p className="text-xs text-[#080F35]/58 mb-4">
            商业项目中最致命的不是技术做不出来，而是基于未经证实的假设投入了大量金钱与时间。
          </p>

          <div className="space-y-3">
            <div className="p-3 bg-[#E8EFFF] border border-[#080F35] rounded-md text-xs">
              <div className="font-bold text-[#080F35] mb-1">
                🔴 客户价值假设（高危）：用户真的感到痛苦，并愿意为此支付费用吗？
              </div>
              <div className="text-[#080F35]">
                验证方案：直接找 5 位目标用户收取哪怕 ¥9.9 的定金，观察抵触程度。
              </div>
            </div>

            <div className="p-3 bg-[#C9C5FF] border border-[#C9C5FF] rounded-md text-xs">
              <div className="font-bold text-[#080F35] mb-1">
                🟡 渠道可行性假设（中危）：能否通过低成本渠道稳定获取到真实潜客？
              </div>
              <div className="text-[#080F35]">
                验证方案：在 3 个垂直社群发布针对性极强的干货笔记，统计意向加好友人数。
              </div>
            </div>

            <div className="p-3 bg-[#B9FC01] border border-[#080F35]/25 rounded-md text-xs">
              <div className="font-bold text-[#080F35] mb-1">
                🟢 履约成本假设（低危）：单次交付的时间与成本是否在承受范围内？
              </div>
              <div className="text-[#080F35]">
                验证方案：手工跑通 1 次完整流程，记录总耗时与物料支出。
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 标签页 3：实验设计 */}
      {activeSubTab === 'design' && (
        <div className="bg-white rounded-lg border border-[#C9C5FF] p-5">
          <h4 className="text-sm font-bold text-[#080F35] mb-2">48 小时极简实验设计原则</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs mt-3">
            <div className="border border-[#C9C5FF] rounded p-3 bg-[#E8EFFF]">
              <div className="font-bold text-[#080F35] mb-1">1. Concierge (门房式人工交付)</div>
              <div className="text-[#080F35]/72">
                不开发任何后端逻辑或复杂系统，由创始人手动充当后台，纯人工处理前几个订单。
              </div>
            </div>
            <div className="border border-[#C9C5FF] rounded p-3 bg-[#E8EFFF]">
              <div className="font-bold text-[#080F35] mb-1">2. Smoke Test (冒烟落地页)</div>
              <div className="text-[#080F35]/72">
                仅制作一个单页展示产品卖点与预售按钮，测试用户点击“立即预约/预付”的比例。
              </div>
            </div>
            <div className="border border-[#C9C5FF] rounded p-3 bg-[#E8EFFF]">
              <div className="font-bold text-[#080F35] mb-1">3. Flash Pop-up (线下微快闪)</div>
              <div className="text-[#080F35]/72">
                利用便携设备在目标人群高频出没的地点，试摆摊 2 小时验证真实成交转化。
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 标签页 4：MVP 制作 */}
      {activeSubTab === 'mvp-build' && (
        <div className="bg-white rounded-lg border border-[#C9C5FF] p-5">
          <h4 className="text-sm font-bold text-[#080F35] mb-2">当前项目 MVP 交付载体方案</h4>
          <p className="text-xs text-[#080F35]/58 mb-4">
            当前处于【{currentIdea.stage}】阶段，建议 MVP 交付载体如下：
          </p>

          <div className="border border-[#C9C5FF] rounded-lg p-4 bg-[#E8EFFF] text-xs">
            <div className="font-bold text-[#080F35] mb-1 text-sm">
              推荐交付物：{currentIdea.analysis?.lowestCostMvp.suggestedAction || '纯人工提供免费测试'}
            </div>
            <div className="text-[#080F35]/72 mb-3">
              预计完成周期：{currentIdea.analysis?.lowestCostMvp.timeEstimate || '48小时'} · 预算上限：{currentIdea.analysis?.lowestCostMvp.budgetEstimate || '0元'}
            </div>
            <div className="bg-white border border-[#C9C5FF] p-3 rounded font-mono text-[11px] text-[#080F35]/86">
              验证通过标准：{currentIdea.analysis?.lowestCostMvp.successMetric || '获得至少 3 笔真实意向付款'}
            </div>
          </div>
        </div>
      )}

      {/* 标签页 5：数据与证据 */}
      {activeSubTab === 'evidence' && (
        <div className="bg-white rounded-lg border border-[#C9C5FF] p-5">
          <h4 className="text-sm font-bold text-[#080F35] mb-2">
            一手市场证据库（已汇总 {ideaExperiments.reduce((acc, cur) => acc + (cur.evidenceList?.length || 0), 0)} 条）
          </h4>
          <p className="text-xs text-[#080F35]/58 mb-4">
            真实的客户付款截图、微信长截图、聊天记录比任何 AI 生成的商业计划书都更有力量。
          </p>

          {ideaExperiments.length === 0 ? (
            <div className="text-xs text-[#080F35]/45 py-6 text-center">
              该项目暂无实验证据，去 MVP 实验中心建立实验并补充证据吧。
            </div>
          ) : (
            <div className="space-y-3">
              {ideaExperiments.map((exp) => (
                <div key={exp.id} className="border border-[#C9C5FF] rounded p-3 text-xs">
                  <div className="font-bold text-[#080F35] mb-1">{exp.title}</div>
                  <div className="text-[#080F35]/72 mb-2">{exp.feedback}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {exp.evidenceList?.map((ev, idx) => (
                      <span
                        key={idx}
                        className="bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25 px-2 py-0.5 rounded text-[11px]"
                      >
                        📎 {ev}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 标签页 6：迭代决策 */}
      {activeSubTab === 'decision' && (
        <div className="bg-white rounded-lg border border-[#C9C5FF] p-5">
          <h4 className="text-sm font-bold text-[#080F35] mb-2">项目迭代决策记录</h4>
          <p className="text-xs text-[#080F35]/58 mb-4">
            根据实验结果，决定是继续推进加码、小幅调整定位还是果断终止止损。
          </p>

          <div className="space-y-3 text-xs">
            {ideaExperiments.map((exp) => (
              <div key={exp.id} className="p-3 border border-[#C9C5FF] rounded flex items-center justify-between">
                <div>
                  <div className="font-semibold text-[#080F35]">{exp.title}</div>
                  <div className="text-[#080F35]/58 mt-0.5">下一步：{exp.nextStep}</div>
                </div>
                <span className="font-bold uppercase text-[11px] px-2 py-1 rounded bg-[#E8EFFF] text-[#080F35]">
                  决策：{exp.decision}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
