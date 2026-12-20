import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CascadeModelSelector } from '../../common/CascadeModelSelector';
import {
  buildModelHierarchy,
  makeModelKey,
  type CatalogProviderItem,
  type ModelGroupItem,
  type ScenePolicyMap,
} from '../../../utils/modelCatalog';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Image as ImageIcon,
  ImagePlus,
  LoaderCircle,
  Maximize2,
  Play,
  RefreshCw,
  Settings2,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

interface ImageModelOption {
  key: string;
  providerId: string;
  providerName: string;
  baseURL: string;
  apiKey: string;
  modelId: string;
  modelName: string;
  modelType: string;
  extraParams?: {
    endpointPath?: string;
    steps?: number;
    cfgScale?: number;
    size?: string;
  };
}

interface GeneratedImageAsset {
  fileName: string;
  fileSize: number;
  url: string;
}

interface ImageJobItem {
  id: string;
  status: 'running' | 'succeeded' | 'failed';
  stage: string;
  stageLabel: string;
  createdAt: number;
  startedAt: number;
  finishedAt: number | null;
  durationMs: number;
  providerId: string;
  providerName: string;
  modelId: string;
  modelName: string;
  mode: 't2i' | 'edit';
  refImageCount?: number;
  prompt: string;
  negativePrompt?: string;
  params: {
    steps: number;
    cfgScale: number;
    size: string;
    n: number;
    seed: number;
    sigmaPreset: string;
  };
  images: GeneratedImageAsset[];
  imageUrl: string;
  error?: string;
}

const SIGMA_8_OFFICIAL = [1.0, 0.978453, 0.95418, 0.926626, 0.89508, 0.845148, 0.704534, 0.414568];
const SIGMA_20_LINEAR = [
  1.0, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55,
  0.5, 0.45, 0.4, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0.05,
];

function formatElapsed(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalSec = safeMs / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(1)}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = (totalSec % 60).toFixed(1).padStart(4, '0');
  return `${mins}m ${secs}s`;
}

function formatClockTimer(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalSec = Math.floor(safeMs / 1000);
  const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');
  const tenths = Math.floor((safeMs % 1000) / 100);
  return `${mins}:${secs}.${tenths}`;
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

function formatDateTime(ts: number): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}:${pad(d.getSeconds())}`;
}

function getStageProgress(job: ImageJobItem): number {
  if (job.status === 'succeeded' || job.status === 'failed') return 100;
  switch (job.stage) {
    case 'submitting':
      return 18;
    case 'inferring':
      return 65;
    case 'saving':
      return 92;
    default:
      return 40;
  }
}

export const ImageStudioView: React.FC = () => {
  const [modelOptions, setModelOptions] = useState<ImageModelOption[]>([]);
  const [rawCatalogMeta, setRawCatalogMeta] = useState<{
    groups: ModelGroupItem[];
    providers: CatalogProviderItem[];
    scenePolicies: ScenePolicyMap;
  }>({ groups: [], providers: [], scenePolicies: {} });
  const [showAllModels, setShowAllModels] = useState(false);
  const [selectedModelKey, setSelectedModelKey] = useState<string>('custom');

  // 端点配置
  const [baseURL, setBaseURL] = useState('http://118.123.202.171:8985/v1');
  const [apiKey, setApiKey] = useState('');
  const [modelId, setModelId] = useState('qwen-image-2.1-turbo');
  const [endpointPath, setEndpointPath] = useState('/images/generations');

  // 生成参数
  const [mode, setMode] = useState<'t2i' | 'edit'>('t2i');
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('blurry, low quality, distorted, watermark');
  const [steps, setSteps] = useState<number>(8);
  const [cfgScale, setCfgScale] = useState<number>(1.0);
  const [size, setSize] = useState('1024x1024');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '16:9' | '9:16' | '4:3' | '3:4'>('1:1');
  const [imageSize, setImageSize] = useState<'' | '1K' | '2K' | '4K'>('');
  const [countN, setCountN] = useState<number>(1);
  const [seed, setSeed] = useState<number>(-1);
  const [sigmaPreset, setSigmaPreset] = useState<'default' | 'official8' | 'linear20' | 'custom'>('default');
  const isGeminiModel = useMemo(() => /gemini/i.test(modelId), [modelId]);
  const [customSigmasText, setCustomSigmasText] = useState(JSON.stringify(SIGMA_8_OFFICIAL));

  // 多图编辑参考图列表
  const [refImages, setRefImages] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 任务与计时
  const [jobs, setJobs] = useState<ImageJobItem[]>([]);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [nowTick, setNowTick] = useState(() => Date.now());

  const loadConfiguredModels = useCallback(async () => {
    try {
      const res = await fetch('/opencode-api/model-settings');
      if (!res.ok) return;
      const json = await res.json();
      const opts: ImageModelOption[] = [];
      for (const p of json.providers || []) {
        if (p.enabled === false) continue;
        for (const m of p.models || []) {
          if (m.enabled === false) continue;
          opts.push({
            key: `${p.id}::${m.id}`,
            providerId: p.id,
            providerName: p.name || p.id,
            baseURL: p.baseURL || '',
            apiKey: p.apiKey || '',
            modelId: m.id,
            modelName: m.name || m.id,
            modelType: m.modelType || 'chat',
            extraParams: m.extraParams || {},
          });
        }
      }
      setModelOptions(opts);
      const catalogProviders: CatalogProviderItem[] = (json.providers || [])
        .filter((p: any) => p.enabled !== false)
        .map((p: any) => ({
          id: p.id,
          name: p.name || p.id,
          groupId: p.groupId || '',
          models: (p.models || [])
            .filter((m: any) => m.enabled !== false)
            .map((m: any) => ({
              id: m.id,
              name: m.name || m.id,
              modelType: m.modelType || 'chat',
            })),
        }));
      const groups: ModelGroupItem[] = Array.isArray(json.groups) ? json.groups : [];
      const scenePolicies: ScenePolicyMap = json.scenePolicies || {};
      setRawCatalogMeta({ groups, providers: catalogProviders, scenePolicies });

      const policy = scenePolicies['image-studio'];
      const allowedSet = policy?.enabled ? new Set(policy.allowedModels || []) : null;
      const imgOpts = opts.filter(
        (o) => o.modelType === 'image' && (!allowedSet || allowedSet.has(o.key))
      );
      if (imgOpts.length > 0 && selectedModelKey === 'custom') {
        const first = imgOpts[0];
        setSelectedModelKey(first.key);
        setBaseURL(first.baseURL);
        setApiKey(first.apiKey);
        setModelId(first.modelId);
        setEndpointPath(first.extraParams?.endpointPath || '/images/generations');
        setSteps(first.extraParams?.steps ?? 8);
        setCfgScale(first.extraParams?.cfgScale ?? 1.0);
        if (first.extraParams?.size) setSize(first.extraParams.size);
      }
    } catch {
      // 忽略异常
    }
  }, [selectedModelKey]);

  const loadJobs = useCallback(async () => {
    try {
      const res = await fetch('/opencode-api/image-studio/jobs');
      if (!res.ok) return;
      const list: ImageJobItem[] = await res.json();
      setJobs(list);
      setActiveJobId((prev) => {
        if (prev && list.some((j) => j.id === prev)) return prev;
        return list[0]?.id || null;
      });
    } catch {
      // 忽略异常
    }
  }, []);

  useEffect(() => {
    void loadConfiguredModels();
    void loadJobs();
  }, [loadConfiguredModels, loadJobs]);

  const runningJobs = useMemo(() => jobs.filter((j) => j.status === 'running'), [jobs]);

  useEffect(() => {
    if (runningJobs.length === 0) return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [runningJobs.length]);

  useEffect(() => {
    if (runningJobs.length === 0) return;
    const poller = window.setInterval(() => void loadJobs(), 1200);
    return () => window.clearInterval(poller);
  }, [loadJobs, runningJobs.length]);

  const visibleModelOptions = useMemo(() => {
    if (showAllModels) return modelOptions;
    return modelOptions.filter((m) => m.modelType === 'image');
  }, [modelOptions, showAllModels]);

  const handleSelectModel = (key: string) => {
    setSelectedModelKey(key);
    if (key === 'custom') return;
    const matched = modelOptions.find((m) => m.key === key);
    if (!matched) return;
    setBaseURL(matched.baseURL);
    setApiKey(matched.apiKey);
    setModelId(matched.modelId);
    setEndpointPath(matched.extraParams?.endpointPath || '/images/generations');
    setSteps(matched.extraParams?.steps ?? 8);
    setCfgScale(matched.extraParams?.cfgScale ?? 1.0);
    if (matched.extraParams?.size) setSize(matched.extraParams.size);
  };

  const handleAddImages = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const dataUrl = reader.result;
          setRefImages((prev) => [...prev, dataUrl]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  // 构建受「AI 图像工坊」场景策略与模型类型过滤的三级结构
  const imageModelHierarchy = useMemo(() => {
    const filteredProviders = rawCatalogMeta.providers.map((p) => ({
      ...p,
      models: showAllModels
        ? p.models
        : p.models.filter((m) => (m.modelType || 'chat') === 'image'),
    }));
    return buildModelHierarchy({
      providers: filteredProviders,
      groups: rawCatalogMeta.groups,
      scenePolicies: rawCatalogMeta.scenePolicies,
      sceneId: 'image-studio',
    });
  }, [rawCatalogMeta, showAllModels]);

  const selectedPair = useMemo(() => {
    if (!selectedModelKey || selectedModelKey === 'custom') return { providerId: '', modelId: '' };
    const idx = selectedModelKey.indexOf('::');
    if (idx === -1) return { providerId: '', modelId: '' };
    return {
      providerId: selectedModelKey.slice(0, idx),
      modelId: selectedModelKey.slice(idx + 2),
    };
  }, [selectedModelKey]);

  const handleSigmaPresetChange = (preset: 'default' | 'official8' | 'linear20' | 'custom') => {
    setSigmaPreset(preset);
    if (preset === 'official8') {
      setSteps(8);
    } else if (preset === 'linear20') {
      setSteps(20);
    }
  };

  const handleSubmitGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!baseURL.trim()) {
      setErrorMsg('请填写图片生成模型 Base URL 地址');
      return;
    }
    if (!prompt.trim()) {
      setErrorMsg('请输入图像描述提示词 (Prompt)');
      return;
    }
    if (mode === 'edit' && refImages.length === 0) {
      setErrorMsg('单图编辑 / 多图融合模式下请至少上传 1 张参考图');
      return;
    }

    let sigmas: number[] | null = null;
    if (sigmaPreset === 'official8') {
      sigmas = SIGMA_8_OFFICIAL;
    } else if (sigmaPreset === 'linear20') {
      sigmas = SIGMA_20_LINEAR;
    } else if (sigmaPreset === 'custom') {
      try {
        const parsed = JSON.parse(customSigmasText);
        if (!Array.isArray(parsed) || parsed.some((v) => typeof v !== 'number')) {
          throw new Error();
        }
        sigmas = parsed;
      } catch {
        setErrorMsg('自定义 Sigma 格式无效，请输入数字数组，例如 [1.0, 0.8, 0.5]');
        return;
      }
    }

    const selectedOpt = modelOptions.find((m) => m.key === selectedModelKey);
    setSubmitting(true);
    try {
      const res = await fetch('/opencode-api/image-studio/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId: selectedOpt?.providerId || 'custom',
          providerName: selectedOpt?.providerName || '自定义端点',
          baseURL: baseURL.trim(),
          apiKey: apiKey.trim(),
          modelId: modelId.trim(),
          modelName: selectedOpt?.modelName || modelId.trim() || '图像生成模型',
          endpointPath: endpointPath.trim() || '/images/generations',
          mode,
          prompt: prompt.trim(),
          negativePrompt: negativePrompt.trim(),
          steps,
          cfgScale,
          size: size.trim(),
          aspectRatio: isGeminiModel ? aspectRatio : undefined,
          imageSize: isGeminiModel && imageSize ? imageSize : undefined,
          n: countN,
          seed,
          sigmaPreset,
          sigmas,
          images: mode === 'edit' ? refImages : [],
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || '提交图片生成任务失败');
      }
      setJobs((prev) => [json, ...prev]);
      setActiveJobId(json.id);
      setNowTick(Date.now());
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteJob = async (jobId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    await fetch(`/opencode-api/image-studio/jobs/${encodeURIComponent(jobId)}`, {
      method: 'DELETE',
    });
    setJobs((prev) => {
      const next = prev.filter((j) => j.id !== jobId);
      if (activeJobId === jobId) {
        setActiveJobId(next[0]?.id || null);
      }
      return next;
    });
  };

  const activeJob = useMemo(
    () => jobs.find((j) => j.id === activeJobId) || null,
    [jobs, activeJobId]
  );

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[#E8EFFF]">
      {/* 顶部标题栏 */}
      <header className="px-6 py-3.5 bg-white border-b border-slate-200/80 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-xs">
            <ImageIcon size={18} />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900 leading-tight">
              图片生成测试台
            </h1>
            <p className="text-xs text-slate-500">
              支持文生图 (/images/generations) 与单图编辑、多图融合 (/chat/completions)，实时计时与高清画廊回放
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {runningJobs.length > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C9C5FF] border border-[#C9C5FF] text-[#080F35] text-xs font-semibold">
              <LoaderCircle size={13} className="animate-spin" />
              <span>{runningJobs.length} 张图像生成中</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              void loadConfiguredModels();
              void loadJobs();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>刷新模型与列表</span>
          </button>
        </div>
      </header>

      {/* 主工作区：左侧参数面板 + 右侧画廊预览与生成列表 */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[410px_1fr] overflow-hidden">
        {/* 左侧：模型选择与参数输入 */}
        <aside className="border-r border-slate-200/80 bg-white overflow-y-auto p-5">
          <form onSubmit={handleSubmitGenerate} className="space-y-4">
            {/* 1. 模型与端点选择 */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <Settings2 size={14} className="text-[#0131CD]" />
                  <span>图像生成模型</span>
                </span>
                <label className="inline-flex items-center gap-1 text-[11px] text-slate-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showAllModels}
                    onChange={(e) => setShowAllModels(e.target.checked)}
                    className="accent-slate-900"
                  />
                  <span>显示全部模型</span>
                </label>
              </div>

              <CascadeModelSelector
                hierarchy={imageModelHierarchy}
                providerId={selectedPair.providerId}
                modelId={selectedPair.modelId}
                onChange={(pid, mid) => handleSelectModel(makeModelKey(pid, mid))}
                extraOptions={[{ value: 'custom', label: '自定义端点直连 (手动配置 URL)' }]}
                selectedExtraValue={selectedModelKey === 'custom' ? 'custom' : undefined}
                onSelectExtra={() => handleSelectModel('custom')}
                placeholder="选择模型或自定义端点"
                emptyText="暂无符合条件的图像模型"
              />

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Base URL</label>
                  <input
                    type="text"
                    value={baseURL}
                    onChange={(e) => setBaseURL(e.target.value)}
                    placeholder="http://118.123.202.171:8985/v1"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Model ID</label>
                  <input
                    type="text"
                    value={modelId}
                    onChange={(e) => setModelId(e.target.value)}
                    placeholder="qwen-image-2.1-turbo"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
              </div>
            </div>

            {/* 2. 生成模式 */}
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                生成模式
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 text-xs">
                <button
                  type="button"
                  onClick={() => setMode('t2i')}
                  className={`py-1.5 px-2 rounded-lg font-medium cursor-pointer transition-all ${
                    mode === 't2i'
                      ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  文生图 (/images/generations)
                </button>
                <button
                  type="button"
                  onClick={() => setMode('edit')}
                  className={`py-1.5 px-2 rounded-lg font-medium cursor-pointer transition-all ${
                    mode === 'edit'
                      ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  图像编辑 / 多图融合
                </button>
              </div>
            </div>

            {/* 3. 参考图上传（编辑/融合模式） */}
            {mode === 'edit' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-800">
                    参考图片 ({refImages.length} 张)
                  </label>
                  <span className="text-[11px] text-slate-400">
                    单图编辑传 1 张，多图融合可传多张
                  </span>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleAddImages(e.target.files);
                    e.target.value = '';
                  }}
                />
                <div className="grid grid-cols-3 gap-2">
                  {refImages.map((imgUrl, idx) => (
                    <div
                      key={idx}
                      className="relative rounded-xl overflow-hidden border border-slate-200 h-20 bg-slate-100"
                    >
                      <img src={imgUrl} alt={`参考图${idx + 1}`} className="w-full h-full object-cover" />
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.2 rounded bg-slate-900/70 text-white text-[10px]">
                        图{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => setRefImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1 right-1 p-0.5 rounded-full bg-slate-900/70 text-white cursor-pointer"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-20 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 flex flex-col items-center justify-center gap-1 text-[11px] text-slate-500 cursor-pointer"
                  >
                    <ImagePlus size={16} />
                    <span>添加图片</span>
                  </button>
                </div>
              </div>
            )}

            {/* 4. 提示词 */}
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                图像描述提示词 (Prompt)
              </label>
              <textarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  mode === 't2i'
                    ? '例如：一只橘猫坐在窗台上，窗外阳光明媚，真实摄影风格'
                    : '例如：保持人物面部和背景不变，仅将黑色外套改为红色'
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-slate-400 resize-none"
              />
            </div>

            {/* 负向提示词（文生图与 Gemini 编辑模式均支持自动语义拼接） */}
            {(mode === 't2i' || isGeminiModel) && (
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  负向提示词 (Negative Prompt，可选{isGeminiModel ? ' · 已启用语义自动拼接' : ''})
                </label>
                <input
                  type="text"
                  value={negativePrompt}
                  onChange={(e) => setNegativePrompt(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-slate-400"
                />
              </div>
            )}

            {/* 5. 推理参数：根据模型类型自动适配云端 Gemini 或本地扩散参数 */}
            {isGeminiModel ? (
              <div className="p-3.5 rounded-2xl bg-[#E8EFFF]/60 border border-[#C9C5FF]/80 space-y-2.5">
                <div className="text-xs font-semibold text-slate-800 flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5">
                    <Sparkles size={13.5} className="text-[#0131CD]" />
                    <span>云端 Gemini 图像参数</span>
                  </span>
                  <span className="text-[10px] font-normal text-[#0131CD] bg-white px-2 py-0.5 rounded-full border border-[#C9C5FF]">
                    已适配反向提示词拼接
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">宽高比 (aspectRatio / size)</label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {(
                      [
                        { ratio: '1:1', sz: '1024x1024' },
                        { ratio: '16:9', sz: '1344x768' },
                        { ratio: '9:16', sz: '768x1344' },
                        { ratio: '4:3', sz: '1280x960' },
                        { ratio: '3:4', sz: '960x1280' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.ratio}
                        type="button"
                        onClick={() => {
                          setAspectRatio(opt.ratio);
                          setSize(opt.sz);
                        }}
                        className={`py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                          aspectRatio === opt.ratio
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                        title={`对应尺寸 ${opt.sz}`}
                      >
                        {opt.ratio}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">清晰度档位 (imageSize)</label>
                    <select
                      value={imageSize}
                      onChange={(e) => setImageSize(e.target.value as '' | '1K' | '2K' | '4K')}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                    >
                      <option value="">默认（模型自动）</option>
                      <option value="1K">1K 标准高清</option>
                      <option value="2K">2K 超清</option>
                      <option value="4K">4K 极清</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">生成数量 (n)</label>
                    <input
                      type="number"
                      min="1"
                      max="4"
                      value={countN}
                      onChange={(e) => setCountN(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
              <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <Sliders size={13.5} className="text-[#0131CD]" />
                <span>扩散推理参数</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">步数 (Steps)</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={steps}
                    onChange={(e) => setSteps(Number(e.target.value))}
                    className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">true_cfg_scale</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={cfgScale}
                    onChange={(e) => setCfgScale(Number(e.target.value))}
                    className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Seed (-1随机)</label>
                  <input
                    type="number"
                    value={seed}
                    onChange={(e) => setSeed(Number(e.target.value))}
                    className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">分辨率 Size</label>
                  <input
                    type="text"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="1024x1024"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                {mode === 't2i' && (
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">生成数量 (n)</label>
                    <input
                      type="number"
                      min="1"
                      max="4"
                      value={countN}
                      onChange={(e) => setCountN(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Sigma 调度预设</label>
                <select
                  value={sigmaPreset}
                  onChange={(e) =>
                    handleSigmaPresetChange(
                      e.target.value as 'default' | 'official8' | 'linear20' | 'custom'
                    )
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                >
                  <option value="default">默认（服务端内置调度）</option>
                  <option value="official8">原生 8 步官方推荐 Sigma</option>
                  <option value="linear20">20 步线性 Sigma（自动设 steps=20）</option>
                  <option value="custom">自定义 Sigma JSON 数组</option>
                </select>
              </div>

              {sigmaPreset === 'custom' && (
                <div>
                  <textarea
                    rows={2}
                    value={customSigmasText}
                    onChange={(e) => setCustomSigmasText(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-[11px] font-mono rounded-lg border border-slate-200 bg-white"
                  />
                </div>
              )}
              </div>
            )}

            {errorMsg && (
              <div className="px-3 py-2 rounded-xl bg-[#E8EFFF] border border-[#080F35] text-[#080F35] text-xs flex items-start gap-2">
                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold shadow-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {submitting ? (
                <>
                  <LoaderCircle size={14} className="animate-spin" />
                  <span>正在提交任务...</span>
                </>
              ) : (
                <>
                  <Play size={14} />
                  <span>开始生成图片</span>
                </>
              )}
            </button>
          </form>
        </aside>

        {/* 右侧：高清结果展示 + 生成列表 */}
        <section className="flex flex-col min-h-0 overflow-y-auto p-5 gap-4">
          {/* 上方：结果展示 / 实时计时 */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shrink-0">
            {!activeJob ? (
              <div className="h-72 rounded-xl bg-slate-50 border border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 text-center px-6">
                <ImageIcon size={32} className="text-slate-300 mb-2" />
                <div className="text-sm font-medium text-slate-600">
                  在左侧输入提示词并点击「开始生成图片」
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  支持实时生成计时、文生图及多图融合结果高清预览与 PNG 导出
                </p>
              </div>
            ) : activeJob.status === 'running' ? (
              <div className="h-72 rounded-xl bg-slate-950 text-white flex flex-col items-center justify-center p-6 gap-4">
                <div className="flex items-center gap-2 text-[#0131CD] text-xs font-semibold uppercase tracking-wider">
                  <LoaderCircle size={15} className="animate-spin" />
                  <span>{activeJob.stageLabel}</span>
                </div>
                <div className="text-4xl font-mono font-bold tracking-wider tabular-nums">
                  {formatClockTimer(nowTick - activeJob.startedAt)}
                </div>
                <div className="w-full max-w-md space-y-1.5">
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>生成进度</span>
                    <span>{getStageProgress(activeJob)}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#0131CD] rounded-full transition-all duration-500"
                      style={{ width: `${getStageProgress(activeJob)}%` }}
                    />
                  </div>
                </div>
                <p className="text-xs text-slate-400 max-w-lg text-center line-clamp-2">
                  {activeJob.prompt}
                </p>
              </div>
            ) : activeJob.status === 'failed' ? (
              <div className="h-72 rounded-xl bg-[#E8EFFF]/70 border border-[#080F35] flex flex-col items-center justify-center p-6 text-center gap-2">
                <AlertCircle size={28} className="text-[#080F35]" />
                <div className="text-sm font-semibold text-[#080F35]">图片生成失败</div>
                <p className="text-xs text-[#080F35] max-w-lg break-all">{activeJob.error}</p>
                <div className="text-[11px] text-[#080F35] mt-1">
                  耗时：{formatElapsed(activeJob.durationMs)}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div
                  className={`grid gap-3 ${
                    activeJob.images.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {activeJob.images.map((img, idx) => (
                    <div
                      key={img.fileName || idx}
                      className="relative group rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center max-h-[440px]"
                    >
                      <img
                        src={img.url}
                        alt={`生成结果 ${idx + 1}`}
                        className="w-full max-h-[440px] object-contain"
                      />
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <a
                          href={img.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-lg bg-slate-900/75 text-white hover:bg-slate-900"
                          title="新窗口查看大图"
                        >
                          <Maximize2 size={14} />
                        </a>
                        <a
                          href={img.url}
                          download={img.fileName}
                          className="p-2 rounded-lg bg-slate-900/75 text-white hover:bg-slate-900"
                          title="下载 PNG"
                        >
                          <Download size={14} />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {activeJob.prompt}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#B9FC01] text-[#080F35] font-medium">
                        <Clock size={11} />
                        耗时 {formatElapsed(activeJob.durationMs)}
                      </span>
                      <span>{activeJob.modelName}</span>
                      <span>· {activeJob.mode === 'edit' ? `图像编辑 (${activeJob.refImageCount || 1}图)` : '文生图'}</span>
                      <span>· {activeJob.params.steps} 步</span>
                      <span>· {activeJob.params.size}</span>
                      {activeJob.images[0]?.fileSize ? (
                        <span>· {formatBytes(activeJob.images[0].fileSize)}</span>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {activeJob.imageUrl && (
                      <a
                        href={activeJob.imageUrl}
                        download={activeJob.images[0]?.fileName || 'generated.png'}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium"
                      >
                        <Download size={13} />
                        <span>下载图片</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={(e) => void handleDeleteJob(activeJob.id, e)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#080F35] bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#080F35] text-xs font-medium cursor-pointer"
                    >
                      <Trash2 size={13} />
                      <span>删除</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 下方：生成记录列表 */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 flex-1 min-h-[240px] flex flex-col">
            <div className="flex items-center justify-between mb-3 shrink-0">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Sparkles size={15} className="text-[#0131CD]" />
                <span>图片生成记录</span>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px]">
                  {jobs.length}
                </span>
              </h3>
            </div>

            {jobs.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                暂无生成记录
              </div>
            ) : (
              <div className="space-y-2.5 overflow-y-auto pr-1">
                {jobs.map((job) => {
                  const isActive = job.id === activeJobId;
                  const isRunning = job.status === 'running';
                  const elapsed = isRunning ? nowTick - job.startedAt : job.durationMs;
                  return (
                    <div
                      key={job.id}
                      onClick={() => setActiveJobId(job.id)}
                      className={`rounded-xl border p-3 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        isActive
                          ? 'border-slate-900 bg-slate-50/80 shadow-2xs'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {job.imageUrl ? (
                          <img
                            src={job.imageUrl}
                            alt=""
                            className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 text-slate-400">
                            <ImageIcon size={18} />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            {job.status === 'succeeded' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#B9FC01] text-[#080F35] text-[11px] font-medium">
                                <CheckCircle2 size={11} />
                                已完成
                              </span>
                            ) : job.status === 'failed' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8EFFF] text-[#080F35] text-[11px] font-medium">
                                <AlertCircle size={11} />
                                失败
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#C9C5FF] text-[#0131CD] text-[11px] font-medium">
                                <LoaderCircle size={11} className="animate-spin" />
                                生成中
                              </span>
                            )}
                            <span className="text-xs font-semibold text-slate-800 truncate max-w-[340px]">
                              {job.prompt}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-[11px] text-slate-500 flex-wrap">
                            <span className="inline-flex items-center gap-1 tabular-nums font-medium text-slate-700">
                              <Clock size={11} />
                              {formatElapsed(elapsed)}
                            </span>
                            <span>{job.modelName}</span>
                            <span>· {job.mode === 'edit' ? '图像编辑' : '文生图'}</span>
                            <span>· {formatDateTime(job.createdAt)}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => void handleDeleteJob(job.id, e)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#080F35] hover:bg-[#E8EFFF] cursor-pointer shrink-0"
                        title="删除记录"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
