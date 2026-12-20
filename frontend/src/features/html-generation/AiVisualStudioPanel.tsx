import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Layers,
  Loader2,
  Maximize2,
  Play,
  RefreshCw,
  Sparkles,
  StopCircle,
  Trash2,
  X,
} from 'lucide-react';
import { busyJob, Catalog, generationApi, GenerationJob, sourceSnapshot } from './client';
import { CascadeModelSelector } from '../../components/common/CascadeModelSelector';
import { buildModelHierarchy, pickDefaultHierarchyModel } from '../../utils/modelCatalog';
import type { DocOutline } from '../../hooks/useKnowledgeBase';
import { buildOutlineGenerationPayload } from '../../utils/docOutlineUtils';

export interface AiVisualDocItem {
  id: string;
  title: string;
  content?: string;
  date?: string;
  updatedAt?: number | string;
  folderId?: string | null;
  isDeleted?: boolean;
  blocks?: unknown[];
  outlines?: DocOutline[];
  tags?: string[];
}

export interface AiVisualFolderItem {
  id: string;
  name: string;
  parentId?: string | null;
}

export interface AiVisualStudioPanelProps {
  /** 当前激活的文档 ID */
  activeDocId?: string;
  /** 从大纲编制页跳转过来时默认选中的大纲 ID */
  initialOutlineId?: string;
  /** 知识库全部文档列表 */
  docs: AiVisualDocItem[];
  /** 知识库目录列表 */
  folders: AiVisualFolderItem[];
  /** 顶部视图切换 Tab 插槽 */
  headerTabs?: React.ReactNode;
  /** 全局提示回调 */
  onToast?: (msg: string) => void;
}

// 阶段文案与进度百分比映射
const STAGE_INFO: Record<string, { label: string; detail: string; progress: number; stepIndex: number }> = {
  queued: {
    label: '排队等待中',
    detail: '任务已加入生成队列，等待分配执行资源...',
    progress: 12,
    stepIndex: 0,
  },
  starting: {
    label: '初始化会话',
    detail: '正在创建 OpenCode 会话并加载文档上下文...',
    progress: 28,
    stepIndex: 1,
  },
  model: {
    label: '内容与图解编排',
    detail: 'AI 模型正在提炼文档核心结构、数据与可视化图解...',
    progress: 64,
    stepIndex: 2,
  },
  rendering: {
    label: '页面渲染排版',
    detail: '正在将结构化内容渲染排版为交互式 HTML 页面...',
    progress: 88,
    stepIndex: 3,
  },
  complete: {
    label: '生成完成',
    detail: '可视化页面已生成完毕，点击卡片即可弹窗预览与导出。',
    progress: 100,
    stepIndex: 4,
  },
  succeeded: {
    label: '生成完成',
    detail: '可视化页面已生成完毕，点击卡片即可弹窗预览与导出。',
    progress: 100,
    stepIndex: 4,
  },
};

const PROCESS_STEPS = ['队列调度', '初始化会话', 'AI 内容编排', 'HTML 排版渲染', '生成完成'];

function getJobStageMeta(job: GenerationJob) {
  if (job.status === 'succeeded') {
    return STAGE_INFO.succeeded;
  }
  if (job.status === 'failed') {
    return {
      label: '生成失败',
      detail: job.error || '执行过程中发生异常，请重试或更换模型。',
      progress: 100,
      stepIndex: -1,
    };
  }
  if (job.status === 'cancelled') {
    return {
      label: '已取消',
      detail: '任务已被手动中止。',
      progress: 100,
      stepIndex: -1,
    };
  }
  if (job.status === 'queued') {
    return STAGE_INFO.queued;
  }
  const stageKey = (job.stage || 'starting').toLowerCase();
  return (
    STAGE_INFO[stageKey] || {
      label: job.stage || '执行中',
      detail: `正在执行阶段：${job.stage || '处理中'}...`,
      progress: 48,
      stepIndex: 2,
    }
  );
}

function formatTime(ts?: number): string {
  if (!ts) return '';
  // 兼容秒级和毫秒级时间戳
  const ms = ts < 1e12 ? ts * 1000 : ts;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function encodeModelKey(providerId: string, modelId: string): string {
  return JSON.stringify([providerId, modelId]);
}

function decodeModelKey(value: string): { providerId: string; modelId: string } | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed) && parsed.length === 2 && typeof parsed[0] === 'string' && typeof parsed[1] === 'string') {
      return { providerId: parsed[0], modelId: parsed[1] };
    }
  } catch {
    // 忽略非 JSON 格式的旧值
  }
  return null;
}

export const AiVisualStudioPanel: React.FC<AiVisualStudioPanelProps> = ({
  activeDocId,
  initialOutlineId,
  docs,
  folders,
  headerTabs,
  onToast,
}) => {
  // 过滤出未进入垃圾箱的有效文档
  const availableDocs = useMemo(
    () => docs.filter((d) => !d.isDeleted),
    [docs]
  );

  // 文档目录映射
  const folderNameMap = useMemo(() => {
    const map = new Map<string, string>();
    folders.forEach((f) => map.set(f.id, f.name));
    return map;
  }, [folders]);

  const getDocFolderLabel = useCallback(
    (doc?: AiVisualDocItem | null) => {
      if (!doc?.folderId) return '未归档';
      return folderNameMap.get(doc.folderId) || '未归档';
    },
    [folderNameMap]
  );

  // 生成配置状态
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [selectedModelKey, setSelectedModelKey] = useState('');
  const [theme, setTheme] = useState('');
  const [mode, setMode] = useState<'presentation' | 'webpage'>('presentation');
  const [pageCount, setPageCount] = useState<number>(6);
  const [instructions, setInstructions] = useState('');
  const [contentSourceMode, setContentSourceMode] = useState<'outline' | 'full'>('full');
  const [selectedOutlineId, setSelectedOutlineId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  // 任务列表状态（仅展示当前选中文档的生成任务）
  const [jobs, setJobs] = useState<(GenerationJob & { source_id?: string })[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // 弹窗预览状态
  const [previewJobId, setPreviewJobId] = useState<string | null>(null);
  const [previewViewMode, setPreviewViewMode] = useState<'html' | 'native'>('html');
  const [previewHtml, setPreviewHtml] = useState<string>('');
  const [nativeUrl, setNativeUrl] = useState<string>('');
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [nativeFrameLoaded, setNativeFrameLoaded] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [savingPreview, setSavingPreview] = useState(false);
  const nativeFrameRef = useRef<HTMLIFrameElement>(null);

  // 当前左侧目录树选中的文档
  const selectedDoc = useMemo(
    () =>
      (activeDocId ? availableDocs.find((d) => d.id === activeDocId) : null) ||
      availableDocs[0] ||
      null,
    [activeDocId, availableDocs]
  );

  const selectedDocOutlines = useMemo(
    () => selectedDoc?.outlines || [],
    [selectedDoc]
  );

  // 切换文档或从大纲页跳转时，同步该文档的大纲列表与默认选中状态
  useEffect(() => {
    if (selectedDocOutlines.length === 0) {
      setSelectedOutlineId('');
      setContentSourceMode('full');
      return;
    }
    const matched =
      (initialOutlineId && selectedDocOutlines.find((o) => o.id === initialOutlineId)) ||
      selectedDocOutlines.find((o) => o.id === selectedOutlineId) ||
      selectedDocOutlines[0];
    setSelectedOutlineId(matched.id);
    setContentSourceMode('outline');
  }, [selectedDoc?.id, selectedDocOutlines, initialOutlineId]);

  const selectedOutline = useMemo(
    () => selectedDocOutlines.find((o) => o.id === selectedOutlineId) || null,
    [selectedDocOutlines, selectedOutlineId]
  );

  // 按一级分类 -> 二级分类 -> 模型组织（并应用「AI 可视化生成工作台」场景可见性控制）
  const modelHierarchy = useMemo(
    () =>
      buildModelHierarchy({
        providers: catalog?.providers,
        groups: catalog?.groups,
        scenePolicies: catalog?.scenePolicies,
        sceneId: 'html-studio',
      }),
    [catalog]
  );

  // 加载模型与主题目录
  useEffect(() => {
    let cancelled = false;
    generationApi<Catalog>('/catalog')
      .then((c) => {
        if (cancelled) return;
        setCatalog(c);
        const hierarchy = buildModelHierarchy({
          providers: c.providers,
          groups: c.groups,
          scenePolicies: c.scenePolicies,
          sceneId: 'html-studio',
        });
        const picked = pickDefaultHierarchyModel(hierarchy);
        const defaultKey = picked ? encodeModelKey(picked.providerId, picked.modelId) : '';
        setSelectedModelKey((prev) => prev || defaultKey);
        setTheme((prev) => prev || c.themes?.[0]?.id || '');
      })
      .catch((e) => {
        if (!cancelled) {
          setErrorMsg(e instanceof Error ? e.message : '加载模型配置失败');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 拉取当前选中文档对应的可视化生成任务列表
  const loadJobs = useCallback(
    async (silent = false) => {
      if (!selectedDoc) {
        setJobs([]);
        return;
      }
      if (!silent) setLoadingJobs(true);
      try {
        const list = await generationApi<GenerationJob[]>(
          `/jobs?source_type=journal&source_id=${encodeURIComponent(selectedDoc.id)}`
        );
        const sorted = list
          .map((j) => ({ ...j, source_id: selectedDoc.id }))
          .sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
        setJobs(sorted);
      } catch (e) {
        if (!silent) {
          setErrorMsg(e instanceof Error ? e.message : '获取任务列表失败');
        }
      } finally {
        if (!silent) setLoadingJobs(false);
      }
    },
    [selectedDoc]
  );

  useEffect(() => {
    void loadJobs(false);
  }, [loadJobs]);

  // 轮询运行中/排队中的任务进度与过程阶段
  const activeJobs = useMemo(() => jobs.filter((j) => busyJob(j)), [jobs]);
  useEffect(() => {
    if (activeJobs.length === 0) return;
    const timer = window.setInterval(() => {
      Promise.allSettled(
        activeJobs.map((aj) => generationApi<GenerationJob>(`/jobs/${aj.id}`))
      ).then((results) => {
        setJobs((prev) => {
          const nextMap = new Map<string, GenerationJob & { source_id?: string }>();
          prev.forEach((item) => nextMap.set(item.id, item));
          results.forEach((res) => {
            if (res.status === 'fulfilled') {
              const existing = nextMap.get(res.value.id);
              nextMap.set(res.value.id, {
                ...existing,
                ...res.value,
              });
            }
          });
          return Array.from(nextMap.values()).sort(
            (a, b) => (b.created_at || 0) - (a.created_at || 0)
          );
        });
      });
    }, 2000);
    return () => window.clearInterval(timer);
  }, [activeJobs]);

  // 创建新的生成任务
  const handleStartGenerate = async () => {
    if (!selectedDoc) {
      onToast?.('请先选择一篇用于生成的文档');
      return;
    }
    const selectedModel = decodeModelKey(selectedModelKey);
    if (!selectedModel) {
      onToast?.('请先选择生成模型');
      return;
    }
    let content = '';
    let finalInstructions = instructions.trim();
    if (contentSourceMode === 'outline' && selectedOutline) {
      const built = buildOutlineGenerationPayload(selectedDoc, selectedOutline);
      content = built.content;
      finalInstructions = finalInstructions
        ? `${built.outlineInstruction}\n补充要求：${finalInstructions}`
        : built.outlineInstruction;
    } else {
      content = sourceSnapshot(selectedDoc);
    }
    if (!content.trim()) {
      onToast?.('当前文档内容为空，无法发起生成');
      return;
    }
    if (content.length > 80000) {
      setErrorMsg('当前文档内容超过 80,000 字符限制，请精简后再生成。');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      const created = await generationApi<GenerationJob>('/jobs', {
        method: 'POST',
        body: JSON.stringify({
          source_type: 'journal',
          source_id: selectedDoc.id,
          title: (selectedDoc.title || '未命名文档').slice(0, 160),
          content,
          provider_id: selectedModel.providerId,
          model_id: selectedModel.modelId,
          theme,
          mode: mode === 'presentation' ? 'slides' : 'explainer',
          page_count: mode === 'presentation' ? pageCount : 6,
          instructions: finalInstructions.slice(0, 2000),
          editor: 'native',
        }),
      });
      const enriched = { ...created, source_id: selectedDoc.id };
      setJobs((prev) => [enriched, ...prev.filter((j) => j.id !== enriched.id)]);
      onToast?.(`已启动《${selectedDoc.title || '未命名文档'}》的可视化生成任务`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '发起生成任务失败';
      setErrorMsg(msg);
      onToast?.(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // 取消任务
  const handleCancelJob = async (jobId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      const updated = await generationApi<GenerationJob>(`/jobs/${jobId}/cancel`, {
        method: 'POST',
      });
      setJobs((prev) =>
        prev.map((j) => (j.id === jobId ? { ...j, ...updated } : j))
      );
      onToast?.('已取消生成任务');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : '取消任务失败');
    }
  };

  // 删除单个任务
  const handleDeleteJob = async (jobId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await generationApi<{ deleted: boolean; id: string }>(`/jobs/${jobId}`, {
        method: 'DELETE',
      });
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      if (previewJobId === jobId) {
        setPreviewJobId(null);
      }
      onToast?.('已删除生成任务');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : '删除任务失败');
    }
  };

  // 批量清理失败与已取消任务
  const failedOrCancelledJobs = useMemo(
    () => jobs.filter((j) => j.status === 'failed' || j.status === 'cancelled'),
    [jobs]
  );

  const handleClearFailedJobs = async () => {
    if (failedOrCancelledJobs.length === 0) return;
    const results = await Promise.allSettled(
      failedOrCancelledJobs.map((j) =>
        generationApi<{ deleted: boolean; id: string }>(`/jobs/${j.id}`, {
          method: 'DELETE',
        })
      )
    );
    const deletedIds = new Set<string>();
    results.forEach((res, idx) => {
      if (res.status === 'fulfilled') {
        deletedIds.add(failedOrCancelledJobs[idx].id);
      }
    });
    if (deletedIds.size > 0) {
      setJobs((prev) => prev.filter((j) => !deletedIds.has(j.id)));
      if (previewJobId && deletedIds.has(previewJobId)) {
        setPreviewJobId(null);
      }
      onToast?.(`已清理 ${deletedIds.size} 条失败/已取消任务`);
    }
  };

  // 当前弹窗预览的任务对象
  const previewJob = useMemo(
    () => jobs.find((j) => j.id === previewJobId) || null,
    [jobs, previewJobId]
  );

  // 加载预览弹窗的内容（支持 HTML 预览秒开与原生编辑器按需拉起）
  const loadPreviewContent = useCallback(
    async (job: GenerationJob, targetMode: 'html' | 'native' = 'html') => {
      if (job.status !== 'succeeded') return;
      setLoadingPreview(true);
      setPreviewError('');
      if (targetMode === 'native') {
        setNativeFrameLoaded(false);
        setNativeUrl('');
        try {
          const res = await generationApi<GenerationJob>(`/jobs/${job.id}/editor`, {
            method: 'POST',
          });
          if (res.editor_url) {
            setNativeUrl(res.editor_url);
            setPreviewViewMode('native');
          } else {
            throw new Error('未获取到原生编辑器地址');
          }
        } catch (e) {
          setPreviewError(e instanceof Error ? e.message : '启动原生编辑器失败');
        } finally {
          setLoadingPreview(false);
        }
        return;
      }

      setPreviewHtml('');
      try {
        const html = await generationApi<string>(`/jobs/${job.id}/result`, {}, true);
        setPreviewHtml(html);
        setPreviewViewMode('html');
      } catch (e) {
        setPreviewError(e instanceof Error ? e.message : '加载可视化 HTML 结果失败');
      } finally {
        setLoadingPreview(false);
      }
    },
    []
  );

  // 打开任务弹窗（默认直接加载 HTML 预览，秒开不白屏）
  const handleOpenPreview = (job: GenerationJob) => {
    setPreviewJobId(job.id);
    setPreviewViewMode('html');
    setPreviewHtml('');
    setNativeUrl('');
    setPreviewError('');
    setNativeFrameLoaded(false);
    if (job.status === 'succeeded') {
      void loadPreviewContent(job, 'html');
    }
  };

  // 当弹窗打开的任务由运行中变为 succeeded 时自动加载 HTML 预览
  useEffect(() => {
    if (
      previewJob &&
      previewJob.status === 'succeeded' &&
      !previewHtml &&
      !nativeUrl &&
      !loadingPreview &&
      !previewError
    ) {
      void loadPreviewContent(previewJob, 'html');
    }
  }, [loadPreviewContent, loadingPreview, nativeUrl, previewError, previewHtml, previewJob]);

  // 在原生编辑器中保存或在新窗口打开
  const handleOpenNativeEditor = async () => {
    if (!previewJob) return;
    try {
      const res = await generationApi<{ editor_url: string }>(
        `/jobs/${previewJob.id}/editor`,
        { method: 'POST' }
      );
      if (res.editor_url) {
        setNativeUrl(res.editor_url);
        window.open(res.editor_url, '_blank', 'noopener,noreferrer');
      }
    } catch (e) {
      onToast?.(e instanceof Error ? e.message : '打开编辑器失败');
    }
  };

  // 下载生成的 HTML 文件
  const handleDownloadHtml = async () => {
    if (!previewJob) return;
    try {
      const content =
        previewHtml ||
        (await generationApi<string>(`/jobs/${previewJob.id}/result`, {}, true));
      const blob = new Blob([content], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(previewJob.title || 'visualization').replace(/[\\/:*?"<>|]/g, '_')}.html`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      onToast?.(e instanceof Error ? e.message : '导出 HTML 失败');
    }
  };

  // 保存编辑后的 HTML（如果当前是原生编辑器）
  const handleSaveNative = async () => {
    if (!previewJob || !nativeFrameRef.current) return;
    setSavingPreview(true);
    try {
      const html = await generationApi<string>(`/jobs/${previewJob.id}/result`, {}, true);
      await generationApi(`/jobs/${previewJob.id}/result`, {
        method: 'PUT',
        body: JSON.stringify({ html }),
      });
      onToast?.('已保存可视化结果');
    } catch (e) {
      onToast?.(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSavingPreview(false);
    }
  };

  const docMap = useMemo(() => {
    const m = new Map<string, AiVisualDocItem>();
    availableDocs.forEach((d) => m.set(d.id, d));
    return m;
  }, [availableDocs]);

  return (
    <div className="h-full flex flex-col overflow-hidden bg-slate-50/70">
      {/* 顶部统一导航栏：放置合并后的 [正文 | 关系图谱与时间线 | AI 可视化生成] Tab */}
      <div className="px-5 py-2.5 border-b border-[#E8EFFF] bg-white flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {headerTabs}
          <div className="hidden md:flex items-center gap-1.5 text-xs text-[#080F35]/65 pl-2 border-l border-[#E8EFFF]">
            <Sparkles size={13} className="text-[#0131CD]" />
            <span>选择知识库已有文档，一键生成交互式演示文稿与可视化网页</span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {activeJobs.length > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8EFFF] border border-[#C9C5FF] text-[#0131CD] text-xs font-semibold">
              <Loader2 size={12} className="animate-spin" />
              {activeJobs.length} 个任务执行中
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadJobs(false)}
            disabled={loadingJobs}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E8EFFF] bg-white hover:bg-[#E8EFFF] text-xs font-medium text-[#080F35] cursor-pointer transition-colors disabled:opacity-50"
          >
            <RefreshCw size={12.5} className={loadingJobs ? 'animate-spin text-[#0131CD]' : 'text-[#0131CD]'} />
            <span>刷新任务</span>
          </button>
        </div>
      </div>

      {/* 主工作区：左侧文档选择与生成配置，右侧任务列表与执行进度 */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[360px_1fr] overflow-hidden">
        {/* 左侧：当前选中文档卡片 + 生成参数配置 */}
        <aside className="border-r border-[#E8EFFF] bg-white flex flex-col min-h-0 overflow-y-auto p-4 gap-4">
          {/* 1. 当前文档摘要卡片（与左侧目录树联动） */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#080F35] flex items-center gap-1.5">
              <FileText size={13.5} className="text-[#0131CD]" />
              <span>当前文档</span>
            </label>
            {selectedDoc ? (
              <div className="rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/55 p-3 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-[#080F35] leading-snug">
                    {selectedDoc.title || '无标题文档'}
                  </span>
                  <CheckCircle2 size={14} className="text-[#0131CD] shrink-0 mt-0.5" />
                </div>
                <div className="text-[11px] text-[#080F35]/65 flex items-center gap-1.5 flex-wrap">
                  <FolderOpen size={10.5} />
                  <span>{getDocFolderLabel(selectedDoc)}</span>
                  {selectedDoc.date && <span>· {selectedDoc.date}</span>}
                  {selectedDocOutlines.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded bg-[#C9C5FF]/45 text-[#080F35] border border-[#C9C5FF] text-[10px] font-semibold">
                      {selectedDocOutlines.length} 份大纲
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#C9C5FF] p-4 text-center text-xs text-[#080F35]/45">
                请先在左侧目录树中选择一篇文档
              </div>
            )}
          </div>

          {/* 2. 生成模式与参数 */}
          <div className="space-y-3 pt-2 border-t border-[#E8EFFF]">
            {/* 内容依据：选用该文档的大纲（及绑定内容）或全文 */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[#080F35]">
                  生成内容依据
                </label>
                {selectedDocOutlines.length > 0 && (
                  <span className="text-[10px] text-[#0131CD] font-semibold">
                    已有 {selectedDocOutlines.length} 份编制大纲
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#E8EFFF]">
                <button
                  type="button"
                  disabled={selectedDocOutlines.length === 0}
                  onClick={() => setContentSourceMode('outline')}
                  className={`py-1.5 px-2 rounded-md text-xs font-medium transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    contentSourceMode === 'outline' && selectedDocOutlines.length > 0
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  按编制大纲生成
                </button>
                <button
                  type="button"
                  onClick={() => setContentSourceMode('full')}
                  className={`py-1.5 px-2 rounded-md text-xs font-medium transition-all cursor-pointer ${
                    contentSourceMode === 'full' || selectedDocOutlines.length === 0
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  基于文档全文
                </button>
              </div>

              {contentSourceMode === 'outline' && selectedDocOutlines.length > 0 ? (
                <div className="mt-2 space-y-1.5 rounded-xl border border-[#C9C5FF]/80 bg-[#E8EFFF]/40 p-2.5">
                  <select
                    value={selectedOutlineId}
                    onChange={(e) => setSelectedOutlineId(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#C9C5FF] bg-white focus:outline-none focus:border-[#0131CD]"
                  >
                    {selectedDocOutlines.map((o) => {
                      const boundTotal = o.nodes.reduce(
                        (sum, n) => sum + (n.boundBlockIds?.length || 0),
                        0
                      );
                      return (
                        <option key={o.id} value={o.id}>
                          {o.title}（{o.nodes.length} 节点 · 绑 {boundTotal} 块）
                        </option>
                      );
                    })}
                  </select>
                  {selectedOutline && (
                    <div className="text-[11px] text-slate-600 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 truncate">
                          {selectedOutline.description || '将按以下大纲节点及绑定内容依次生成'}
                        </span>
                        {mode === 'presentation' &&
                          selectedOutline.nodes.length >= 3 &&
                          selectedOutline.nodes.length <= 12 &&
                          pageCount !== selectedOutline.nodes.length && (
                            <button
                              type="button"
                              onClick={() => setPageCount(selectedOutline.nodes.length)}
                              className="shrink-0 text-[10px] font-semibold text-[#0131CD] hover:underline cursor-pointer"
                            >
                              对齐页数({selectedOutline.nodes.length}页)
                            </button>
                          )}
                      </div>
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {selectedOutline.nodes.slice(0, 6).map((n, idx) => (
                          <span
                            key={n.id}
                            className="px-1.5 py-0.5 rounded bg-white border border-slate-200/80 text-[10px] text-slate-700 truncate max-w-[140px]"
                            title={`${idx + 1}. ${n.title}`}
                          >
                            {idx + 1}. {n.title}
                          </span>
                        ))}
                        {selectedOutline.nodes.length > 6 && (
                          <span className="px-1.5 py-0.5 text-[10px] text-slate-400">
                            +{selectedOutline.nodes.length - 6}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                selectedDoc &&
                selectedDocOutlines.length === 0 && (
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    当前文档暂未编制大纲（可前往顶部「大纲编制」Tab 创建多份大纲并绑定正文内容）。
                  </p>
                )
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                输出形态
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100/90">
                <button
                  type="button"
                  onClick={() => setMode('presentation')}
                  className={`py-1.5 px-2 rounded-md text-xs font-medium transition-all cursor-pointer ${
                    mode === 'presentation'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  演示文稿 (PPT)
                </button>
                <button
                  type="button"
                  onClick={() => setMode('webpage')}
                  className={`py-1.5 px-2 rounded-md text-xs font-medium transition-all cursor-pointer ${
                    mode === 'webpage'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  可视化网页
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  生成模型
                </label>
                <CascadeModelSelector
                  hierarchy={modelHierarchy}
                  providerId={decodeModelKey(selectedModelKey)?.providerId || ''}
                  modelId={decodeModelKey(selectedModelKey)?.modelId || ''}
                  onChange={(pid, mid) => setSelectedModelKey(encodeModelKey(pid, mid))}
                  placeholder={!catalog ? '加载中...' : '选择模型'}
                  emptyText="暂无可用模型"
                  disabled={!catalog}
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  视觉主题
                </label>
                <select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#E8EFFF] bg-white focus:outline-none focus:border-[#0131CD] text-[#080F35]"
                >
                  {!catalog && <option value="">加载中...</option>}
                  {catalog?.themes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {mode === 'presentation' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-medium text-[#080F35]/70">
                    目标页数
                  </label>
                  <span className="text-xs font-semibold text-[#0131CD]">
                    {pageCount} 页
                  </span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={12}
                  value={pageCount}
                  onChange={(e) => setPageCount(Number(e.target.value))}
                  className="w-full accent-[#0131CD] cursor-pointer"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                补充要求 / 重点指示（可选）
              </label>
              <textarea
                rows={3}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="例如：突出核心数据对比、保留时间线演进图、使用浅色商务风..."
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#0131CD] resize-none"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="px-3 py-2 rounded-lg bg-[#080F35] text-white text-xs flex items-start gap-2">
              <AlertCircle size={14} className="text-[#B9FC01] shrink-0 mt-0.5" />
              <span className="break-all">{errorMsg}</span>
            </div>
          )}

          {/* 3. 发起生成按钮 */}
          <button
            type="button"
            onClick={() => void handleStartGenerate()}
            disabled={submitting || !selectedDoc || !selectedModelKey}
            className="mt-auto w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0131CD] to-[#080F35] hover:from-[#0131CD] hover:to-[#080F35] disabled:bg-none disabled:bg-[#E8EFFF] disabled:text-[#080F35]/60 disabled:border disabled:border-[#C9C5FF] text-white text-xs font-semibold shadow-[0_4px_12px_rgba(8,15,53,0.22)] disabled:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 size={14} className="animate-spin text-[#B9FC01]" />
                <span>正在提交任务...</span>
              </>
            ) : (
              <>
                <Play size={14} className="text-[#B9FC01]" />
                <span>
                  使用《{selectedDoc?.title ? selectedDoc.title.slice(0, 14) : '未选择文档'}》开始生成
                </span>
              </>
            )}
          </button>
        </aside>

        {/* 右侧：任务列表与执行进度详情 */}
        <section className="flex flex-col min-h-0 overflow-hidden p-5">
          <div className="flex items-center justify-between gap-3 mb-4 shrink-0">
            <div>
              <h3 className="text-sm font-semibold text-[#080F35] flex items-center gap-2">
                <Layers size={15} className="text-[#0131CD]" />
                <span>
                  {selectedDoc ? `《${selectedDoc.title || '未命名文档'}》生成任务` : '可视化生成任务列表'}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#E8EFFF] text-[#0131CD] text-[11px] font-semibold">
                  {jobs.length}
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                展示当前选中文档的执行阶段与历史生成记录，点击任意任务卡片可弹出预览窗口。
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {failedOrCancelledJobs.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleClearFailedJobs()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#080F35] bg-[#E8EFFF]/70 hover:bg-[#E8EFFF] text-[#080F35] text-xs font-medium cursor-pointer transition-colors"
                  title="清理全部失败或已取消的任务记录"
                >
                  <Trash2 size={12} />
                  <span>清理失败任务 ({failedOrCancelledJobs.length})</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1">
            {loadingJobs && jobs.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-[#080F35]/55 text-xs gap-2">
                <Loader2 size={20} className="animate-spin text-[#0131CD]" />
                <span>正在加载生成任务列表...</span>
              </div>
            ) : jobs.length === 0 ? (
              <div className="h-64 rounded-2xl border border-dashed border-[#C9C5FF] bg-white/85 flex flex-col items-center justify-center text-[#080F35]/60 px-6 text-center">
                <Sparkles size={26} className="text-[#0131CD] mb-2" />
                <div className="text-sm font-semibold text-[#080F35]">
                  暂无可视化生成任务
                </div>
                <p className="text-xs text-[#080F35]/55 mt-1 max-w-sm">
                  在左侧选择一篇已有文档并配置输出形态与主题，点击「开始生成」即可在此处追踪实时进度。
                </p>
              </div>
            ) : (
              jobs.map((job) => {
                const meta = getJobStageMeta(job);
                const isRunning = busyJob(job);
                const isSucceeded = job.status === 'succeeded';
                const isFailed = job.status === 'failed';
                const isCancelled = job.status === 'cancelled';
                const sourceDoc = job.source_id ? docMap.get(job.source_id) : undefined;

                return (
                  <div
                    key={job.id}
                    onClick={() => handleOpenPreview(job)}
                    className={`group rounded-2xl border bg-white p-4 transition-all cursor-pointer hover:shadow-md ${
                      isRunning
                        ? 'border-[#0131CD] ring-1 ring-[#C9C5FF]'
                        : isFailed
                        ? 'border-[#080F35]/40 hover:border-[#080F35]'
                        : 'border-[#E8EFFF] hover:border-[#C9C5FF]'
                    }`}
                  >
                    {/* 第一行：标题、标签与操作按钮 */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-[#080F35] truncate">
                            {job.title || sourceDoc?.title || '未命名可视化任务'}
                          </span>
                          {/* 状态徽章 */}
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              isSucceeded
                                ? 'bg-[#B9FC01] text-[#080F35] border border-[#080F35]/15'
                                : isFailed
                                ? 'bg-[#080F35] text-white border border-[#080F35]'
                                : isCancelled
                                ? 'bg-[#E8EFFF] text-[#080F35]/70 border border-[#E8EFFF]'
                                : 'bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]'
                            }`}
                          >
                            {isRunning && <Loader2 size={11} className="animate-spin" />}
                            {isSucceeded && <CheckCircle2 size={11} />}
                            {isFailed && <AlertCircle size={11} />}
                            {meta.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500 flex-wrap">
                          {sourceDoc && (
                            <span className="inline-flex items-center gap-1">
                              <FolderOpen size={11} />
                              {getDocFolderLabel(sourceDoc)}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Clock size={11} />
                            {formatTime(job.created_at) || '刚刚'}
                          </span>
                          {job.model_id && (
                            <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                              {job.model_id}
                            </span>
                          )}
                          {job.theme && (
                            <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                              主题: {job.theme}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isRunning && (
                          <button
                            type="button"
                            onClick={(e) => void handleCancelJob(job.id, e)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#080F35] bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#080F35] text-xs font-medium cursor-pointer transition-colors"
                          >
                            <StopCircle size={12} />
                            <span>取消</span>
                          </button>
                        )}
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 group-hover:bg-[#0131CD] group-hover:text-white text-slate-700 text-xs font-medium transition-colors">
                          <Maximize2 size={12} />
                          <span>{isSucceeded ? '弹窗查看' : '查看进度'}</span>
                        </span>
                        <button
                          type="button"
                          onClick={(e) => void handleDeleteJob(job.id, e)}
                          title="删除此任务"
                          aria-label="删除此任务"
                          className="p-1.5 rounded-lg border border-slate-200/80 bg-white hover:bg-[#E8EFFF] hover:border-[#080F35] text-slate-400 hover:text-[#080F35] cursor-pointer transition-colors"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {/* 第二行：进度条与过程阶段信息 */}
                    <div className="mt-3 space-y-2">
                      <div className="flex items-start justify-between gap-3 text-xs">
                        <span
                          className={`break-words ${
                            isFailed
                              ? 'text-[#080F35] font-medium'
                              : isRunning
                              ? 'text-[#0131CD] font-medium'
                              : 'text-slate-600'
                          }`}
                        >
                          {meta.detail}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500 tabular-nums ml-2 shrink-0">
                          {isFailed || isCancelled ? (isFailed ? '失败' : '已中止') : `${meta.progress}%`}
                        </span>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isFailed
                              ? 'bg-[#080F35]'
                              : isCancelled
                              ? 'bg-slate-400'
                              : isSucceeded
                              ? 'bg-[#B9FC01]'
                              : 'bg-[#0131CD]'
                          }`}
                          style={{ width: `${meta.progress}%` }}
                        />
                      </div>

                      {/* 分步流程指示 */}
                      {meta.stepIndex >= 0 && (
                        <div className="flex items-center gap-1.5 pt-0.5 overflow-x-auto">
                          {PROCESS_STEPS.map((stepName, idx) => {
                            const done = idx < meta.stepIndex || isSucceeded;
                            const current = idx === meta.stepIndex && isRunning;
                            return (
                              <React.Fragment key={stepName}>
                                <span
                                  className={`text-[10px] px-1.5 py-0.5 rounded whitespace-nowrap ${
                                    done
                                      ? 'bg-[#B9FC01] text-[#080F35] font-medium'
                                      : current
                                      ? 'bg-[#E8EFFF] text-[#0131CD] font-semibold'
                                      : 'bg-slate-50 text-slate-400'
                                  }`}
                                >
                                  {stepName}
                                </span>
                                {idx < PROCESS_STEPS.length - 1 && (
                                  <span className="text-slate-300 text-[10px]">→</span>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* 点击任务后弹出的预览/进度弹窗 */}
      {previewJob &&
        createPortal(
          <div
            className="fixed inset-0 z-[1000] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setPreviewJobId(null)}
          >
            <div
              className="w-[min(1260px,95vw)] h-[min(860px,92vh)] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* 弹窗头部 */}
              <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70 shrink-0">
                <div className="min-w-0 flex items-center gap-2.5">
                  <Sparkles size={16} className="text-[#0131CD] shrink-0" />
                  <h4 className="text-sm font-semibold text-slate-900 truncate">
                    {previewJob.title || '可视化生成预览'}
                  </h4>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-white border border-slate-200 text-slate-600 shrink-0">
                    {getJobStageMeta(previewJob).label}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {previewJob.status === 'succeeded' && (
                    <>
                      <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/80 text-xs">
                        <button
                          type="button"
                          onClick={() => void loadPreviewContent(previewJob, 'html')}
                          className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-all ${
                            previewViewMode === 'html'
                              ? 'bg-white text-slate-900 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          HTML 预览
                        </button>
                        {previewJob.editor === 'native' && (
                          <button
                            type="button"
                            onClick={() => void loadPreviewContent(previewJob, 'native')}
                            className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-all ${
                              previewViewMode === 'native'
                                ? 'bg-white text-slate-900 shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            原生编辑器
                          </button>
                        )}
                      </div>
                      {previewViewMode === 'native' && nativeUrl && (
                        <button
                          type="button"
                          onClick={() => void handleSaveNative()}
                          disabled={savingPreview}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0131CD] hover:bg-[#0131CD] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                        >
                          {savingPreview ? '保存中...' : '保存修改'}
                        </button>
                      )}
                      {previewJob.editor === 'native' && (
                        <button
                          type="button"
                          onClick={() => void handleOpenNativeEditor()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer"
                        >
                          <ExternalLink size={13} />
                          <span>新窗口打开编辑器</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDownloadHtml()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer"
                      >
                        <Download size={13} />
                        <span>导出 HTML</span>
                      </button>
                    </>
                  )}
                  {busyJob(previewJob) && (
                    <button
                      type="button"
                      onClick={() => void handleCancelJob(previewJob.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#080F35] bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#080F35] text-xs font-medium cursor-pointer"
                    >
                      <StopCircle size={13} />
                      <span>取消生成</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPreviewJobId(null)}
                    className="p-1.5 rounded-lg hover:bg-slate-200/70 text-slate-500 hover:text-slate-800 cursor-pointer"
                    title="关闭弹窗"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* 弹窗主体 */}
              <div className="flex-1 min-h-0 bg-slate-100/70 flex flex-col relative">
                {previewJob.status === 'succeeded' ? (
                  loadingPreview ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-500 text-sm gap-2">
                      <Loader2 size={24} className="animate-spin text-[#0131CD]" />
                      <span>正在加载可视化页面...</span>
                    </div>
                  ) : previewError ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                      <AlertCircle size={28} className="text-[#080F35]" />
                      <div className="text-sm font-medium text-slate-800 max-w-md">{previewError}</div>
                      <button
                        type="button"
                        onClick={() => void loadPreviewContent(previewJob, 'html')}
                        className="px-3.5 py-1.5 rounded-lg bg-[#0131CD] hover:bg-[#0131CD] text-white text-xs font-medium cursor-pointer"
                      >
                        切换为 HTML 预览
                      </button>
                    </div>
                  ) : previewViewMode === 'native' && nativeUrl ? (
                    <div className="relative flex-1 min-h-0 w-full h-full">
                      {!nativeFrameLoaded && (
                        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/90 text-slate-600 text-xs gap-2.5">
                          <Loader2 size={24} className="animate-spin text-[#0131CD]" />
                          <span>正在加载原生编辑器（首次编译可能需要数秒）...</span>
                          <button
                            type="button"
                            onClick={() => void loadPreviewContent(previewJob, 'html')}
                            className="mt-1 px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                          >
                            直接查看 HTML 预览
                          </button>
                        </div>
                      )}
                      <iframe
                        ref={nativeFrameRef}
                        src={nativeUrl}
                        onLoad={() => setNativeFrameLoaded(true)}
                        title={previewJob.title || 'AI 可视化编辑器'}
                        className="w-full h-full border-0 bg-white"
                      />
                    </div>
                  ) : (
                    <iframe
                      srcDoc={previewHtml}
                      title={previewJob.title || 'AI 可视化预览'}
                      sandbox="allow-scripts allow-same-origin allow-forms"
                      className="w-full h-full border-0 bg-white"
                    />
                  )
                ) : (
                  /* 未完成/失败/取消状态：在弹窗内展示实时进度与过程信息 */
                  <div className="flex-1 flex items-center justify-center p-8">
                    <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-5">
                      <div className="flex items-center gap-3">
                        {busyJob(previewJob) ? (
                          <div className="w-10 h-10 rounded-xl bg-[#E8EFFF] text-[#0131CD] flex items-center justify-center">
                            <Loader2 size={20} className="animate-spin" />
                          </div>
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-[#E8EFFF] text-[#080F35] flex items-center justify-center">
                            <AlertCircle size={20} />
                          </div>
                        )}
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            {getJobStageMeta(previewJob).label}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {getJobStageMeta(previewJob).detail}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs text-slate-500">
                          <span>执行进度</span>
                          <span className="font-semibold text-slate-700">
                            {getJobStageMeta(previewJob).progress}%
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              previewJob.status === 'failed'
                                ? 'bg-[#080F35]'
                                : previewJob.status === 'cancelled'
                                ? 'bg-slate-400'
                                : 'bg-[#0131CD]'
                            }`}
                            style={{
                              width: `${getJobStageMeta(previewJob).progress}%`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        <div className="text-xs font-medium text-slate-600">
                          过程阶段
                        </div>
                        <div className="grid grid-cols-5 gap-1.5">
                          {PROCESS_STEPS.map((stepName, idx) => {
                            const curIdx = getJobStageMeta(previewJob).stepIndex;
                            const done = curIdx > idx;
                            const active = curIdx === idx && busyJob(previewJob);
                            return (
                              <div
                                key={stepName}
                                className={`px-2 py-1.5 rounded-lg text-center text-[11px] border ${
                                  done
                                    ? 'bg-[#B9FC01] border-[#080F35]/25 text-[#080F35] font-medium'
                                    : active
                                    ? 'bg-[#E8EFFF] border-[#C9C5FF] text-[#0131CD] font-semibold'
                                    : 'bg-slate-50 border-slate-200 text-slate-400'
                                }`}
                              >
                                {stepName}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
