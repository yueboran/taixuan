/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 商业项目详情中枢 (Project Detail Hub)
 * 以「商业项目」为探索入口，自由切换【商业模式 / 产品方案 / 竞品研究 / 风险阻碍 / 验证实验】五大视角
 */

import React, { useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Package,
  Globe,
  AlertTriangle,
  FlaskConical,
  Sparkles,
  Lightbulb,
  Edit2,
  Save,
  Check,
  Star,
  ExternalLink,
} from 'lucide-react';
import {
  BusinessProject,
  BusinessModelOption,
  ProductPrototype,
  CompetitorItem,
  RiskItem,
  BusinessIdea,
  Experiment,
} from './businessMvpTypes';
import { BusinessModelView } from './BusinessModelView';
import { ProductLibraryView } from './ProductLibraryView';
import { CompetitorResearchView } from './CompetitorResearchView';
import { RiskAssessmentView } from './RiskAssessmentView';
import { ExperimentTracker } from './ExperimentTracker';
import { BUSINESS_TYPE_MAP } from './businessMvpData';

interface ProjectDetailViewProps {
  project: BusinessProject;
  projects: BusinessProject[];
  models: BusinessModelOption[];
  products: ProductPrototype[];
  competitors: CompetitorItem[];
  risks: RiskItem[];
  ideas: BusinessIdea[];
  experiments: Experiment[];
  onBack: () => void;
  onUpdateProject: (proj: BusinessProject) => void;
  onSaveModel: (m: BusinessModelOption) => void;
  onDeleteModel: (id: string) => void;
  onSaveProduct: (p: ProductPrototype) => void;
  onDeleteProduct: (id: string) => void;
  onSaveCompetitor: (c: CompetitorItem) => void;
  onDeleteCompetitor: (id: string) => void;
  onSaveRisk: (r: RiskItem) => void;
  onDeleteRisk: (id: string) => void;
  onSaveExperiment: (e: Experiment) => void;
  onDeleteExperiment: (id: string) => void;
  onOpenCopilotWithContext: (prompt: string) => void;
}

type ProjectSubView = 'models' | 'products' | 'competitors' | 'risks' | 'experiments';

export const ProjectDetailView: React.FC<ProjectDetailViewProps> = ({
  project,
  projects,
  models,
  products,
  competitors,
  risks,
  ideas,
  experiments,
  onBack,
  onUpdateProject,
  onSaveModel,
  onDeleteModel,
  onSaveProduct,
  onDeleteProduct,
  onSaveCompetitor,
  onDeleteCompetitor,
  onSaveRisk,
  onDeleteRisk,
  onSaveExperiment,
  onDeleteExperiment,
  onOpenCopilotWithContext,
}) => {
  const [subView, setSubView] = useState<ProjectSubView>('models');
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [notesState, setNotesState] = useState(project.notes || '');

  const typeMeta = BUSINESS_TYPE_MAP[project.type] || BUSINESS_TYPE_MAP.other;

  // 属于当前项目的各项资产统计
  const projectModels = models.filter((m) => m.projectId === project.id);
  const projectProducts = products.filter((p) => p.projectId === project.id);
  const projectCompetitors = competitors.filter((c) => c.projectId === project.id);
  const projectRisks = risks.filter((r) => r.projectId === project.id);
  const projectExperiments = experiments.filter((e) => e.projectId === project.id);

  const handleSaveNotes = () => {
    onUpdateProject({
      ...project,
      notes: notesState,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    setIsEditingNotes(false);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* 顶部返回与项目标题区 */}
      <div className="bg-white rounded-lg border border-[#C9C5FF] p-5 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={onBack}
            className="mvp-btn mvp-btn-sm mvp-btn-secondary"
          >
            <ArrowLeft size={13} />
            <span>返回工作台</span>
          </button>

          <div className="flex items-center gap-2">
            <span
              className="text-xs px-2 py-0.5 rounded font-medium"
              style={{
                backgroundColor: typeMeta.bg,
                color: typeMeta.color,
              }}
            >
              {typeMeta.label}
            </span>
            <span className="text-xs text-[#080F35]/58 bg-[#E8EFFF] px-2 py-0.5 rounded">
              状态：{project.status === 'researching' ? '市场研究中' : '推进探索中'}
            </span>
          </div>
        </div>

        <h2 className="text-lg font-bold text-[#080F35] mb-1.5">{project.name}</h2>
        <p className="text-xs text-[#080F35]/72 mb-3 leading-relaxed">
          {project.oneLiner}
        </p>

        {/* 研究备忘/笔记区域（随时就地记录） */}
        <div className="bg-[#E8EFFF] border border-[#E8EFFF] rounded-md p-3 text-xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-semibold text-[#080F35]/72">
              📝 商业认知备忘与核心假说：
            </span>
            {isEditingNotes ? (
              <button
                type="button"
                onClick={handleSaveNotes}
                className="mvp-btn mvp-btn-sm mvp-btn-primary"
              >
                <Check size={11} />
                <span>保存笔记</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsEditingNotes(true)}
                className="text-[#080F35]/58 hover:text-[#080F35] flex items-center gap-1 text-[11px]"
              >
                <Edit2 size={11} />
                <span>编辑笔记</span>
              </button>
            )}
          </div>

          {isEditingNotes ? (
            <textarea
              rows={3}
              value={notesState}
              onChange={(e) => setNotesState(e.target.value)}
              className="mvp-editable-block"
              placeholder="记录您在这个项目上的关键商业心得、客户反馈、或者尚未解开的疑问..."
            />
          ) : (
            <div className="text-[#080F35]/86 leading-relaxed whitespace-pre-wrap">
              {project.notes || '暂未添加备忘，点击右上角随时记录你的商业思考。'}
            </div>
          )}
        </div>

        {/* 唤起 AI 提问条 (对应用户图示：向 AI 提问，深入探索当前模块...) */}
        <div className="mt-3 pt-3 border-t border-[#E8EFFF] flex items-center justify-between gap-2">
          <div className="text-xs text-[#080F35]/58 flex items-center gap-1.5">
            <Sparkles size={13} className="text-[#080F35]" />
            <span>AI 助手已锁定当前项目上下文，随时为你提供研究与判断支持</span>
          </div>
          <button
            type="button"
            onClick={() =>
              onOpenCopilotWithContext(
                `请针对商业项目「${project.name}」，帮我深度分析该方向在当下的获客难点与前三个真实潜在客户在哪里。`
              )
            }
            className="mvp-btn mvp-btn-sm mvp-btn-secondary"
          >
            <span>深度提问当前项目</span>
          </button>
        </div>
      </div>

      {/* 5 个核心探索视角切换 (Linear 胶囊药丸) */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2.5 rounded-lg border border-[#C9C5FF]">
        <button
          type="button"
          onClick={() => setSubView('models')}
          className={`mvp-pill-btn ${subView === 'models' ? 'active' : ''}`}
        >
          <Coins size={13} />
          <span>商业模式 ({projectModels.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubView('products')}
          className={`mvp-pill-btn ${subView === 'products' ? 'active' : ''}`}
        >
          <Package size={13} />
          <span>产品方案与版本 ({projectProducts.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubView('competitors')}
          className={`mvp-pill-btn ${subView === 'competitors' ? 'active' : ''}`}
        >
          <Globe size={13} />
          <span>竞品研究 ({projectCompetitors.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubView('risks')}
          className={`mvp-pill-btn ${subView === 'risks' ? 'active' : ''}`}
        >
          <AlertTriangle size={13} />
          <span>现实阻碍与风险 ({projectRisks.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubView('experiments')}
          className={`mvp-pill-btn ${subView === 'experiments' ? 'active' : ''}`}
        >
          <FlaskConical size={13} />
          <span>MVP 验证记录 ({projectExperiments.length})</span>
        </button>
      </div>

      {/* 视角视图分发 */}
      <div>
        {subView === 'models' && (
          <BusinessModelView
            projects={[project]}
            models={projectModels}
            selectedProjectId={project.id}
            onSaveModel={onSaveModel}
            onDeleteModel={onDeleteModel}
          />
        )}

        {subView === 'products' && (
          <ProductLibraryView
            projects={[project]}
            products={projectProducts}
            selectedProjectId={project.id}
            onSaveProduct={onSaveProduct}
            onDeleteProduct={onDeleteProduct}
          />
        )}

        {subView === 'competitors' && (
          <CompetitorResearchView
            projects={[project]}
            competitors={projectCompetitors}
            selectedProjectId={project.id}
            onSaveCompetitor={onSaveCompetitor}
            onDeleteCompetitor={onDeleteCompetitor}
          />
        )}

        {subView === 'risks' && (
          <RiskAssessmentView
            projects={[project]}
            risks={projectRisks}
            selectedProjectId={project.id}
            onSaveRisk={onSaveRisk}
            onDeleteRisk={onDeleteRisk}
          />
        )}

        {subView === 'experiments' && (
          <ExperimentTracker
            ideas={ideas.filter((i) => i.projectId === project.id)}
            experiments={projectExperiments}
            selectedIdeaId={ideas.find((i) => i.projectId === project.id)?.id}
            onSaveExperiment={onSaveExperiment}
            onDeleteExperiment={onDeleteExperiment}
          />
        )}
      </div>
    </div>
  );
};
