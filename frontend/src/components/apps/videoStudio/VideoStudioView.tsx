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
  Film,
  ImagePlus,
  LoaderCircle,
  Play,
  RefreshCw,
  Settings2,
  Sliders,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';

interface VideoModelOption {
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
    submitFormat?: 'json' | 'multipart';
    steps?: number;
    flowShift?: number;
    audioFlowShift?: number;
    size?: string;
  };
}

interface VideoJobItem {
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
  mode: string;
  prompt: string;
  negativePrompt?: string;
  params: {
    endpointPath: string;
    submitFormat: 'json' | 'multipart';
    steps: number;
    flowShift: number;
    audioFlowShift: number;
    loraScale: number;
    seed: number;
    size: string;
    hasFirstFrame: boolean;
    hasLastFrame: boolean;
  };
  fileName: string;
  fileSize: number;
  videoUrl: string;
  error?: string;
}

function formatElapsed(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalSec = safeMs / 1000;
  if (totalSec < 60) {
    return `${totalSec.toFixed(1)}s`;
  }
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

function getStageProgress(job: VideoJobItem): number {
  if (job.status === 'succeeded' || job.status === 'failed') return 100;
  switch (job.stage) {
    case 'submitting':
      return 15;
    case 'inferring':
      return 62;
    case 'saving':
      return 90;
    default:
      return 35;
  }
}

export const VideoStudioView: React.FC = () => {
  // 模型目录与端点配置
  const [modelOptions, setModelOptions] = useState<VideoModelOption[]>([]);
  const [rawCatalogMeta, setRawCatalogMeta] = useState<{
    groups: ModelGroupItem[];
    providers: CatalogProviderItem[];
    scenePolicies: ScenePolicyMap;
  }>({ groups: [], providers: [], scenePolicies: {} });
  const [showAllModels, setShowAllModels] = useState(false);
  const [selectedModelKey, setSelectedModelKey] = useState<string>('custom');

  // 自定义 / 当前生效端点参数
  const [baseURL, setBaseURL] = useState('http://118.123.202.171:8010/v1');
  const [apiKey, setApiKey] = useState('');
  const [modelId, setModelId] = useState('/data1/models/MiniMax-H3/FL2VA');
  const [endpointPath, setEndpointPath] = useState('/videos/sync');
  const [submitFormat, setSubmitFormat] = useState<'multipart' | 'json'>('multipart');

  // 生成参数
  const [mode, setMode] = useState<'t2va' | 'fl2va' | 'fl2va_end'>('t2va');
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [steps, setSteps] = useState<number>(5);
  const [duration, setDuration] = useState<number>(5);
  const [flowShift, setFlowShift] = useState<number>(6);
  const [audioFlowShift, setAudioFlowShift] = useState<number>(3.0);
  const [loraScale, setLoraScale] = useState<number>(1.0);
  const [loraPath, setLoraPath] = useState<string>(
    '/data1/models/Minimax-h3-Turbo/minimax_h3_fl2v_turbo_4step_v1.3_768p_bf16.safetensors'
  );
  const [loraName, setLoraName] = useState<string>('v1.3');
  const [seed, setSeed] = useState<number>(-1);
  const [size, setSize] = useState('1344x768');

  // 首帧与尾帧图片
  const [firstFrameDataUrl, setFirstFrameDataUrl] = useState('');
  const [lastFrameDataUrl, setLastFrameDataUrl] = useState('');
  const firstFrameInputRef = useRef<HTMLInputElement>(null);
  const lastFrameInputRef = useRef<HTMLInputElement>(null);

  // 任务列表与选中任务
  const [jobs, setJobs] = useState<VideoJobItem[]>([]);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [nowTick, setNowTick] = useState(() => Date.now());

  // 加载「模型与密钥」中已配置的模型
  const loadConfiguredModels = useCallback(async () => {
    try {
      const res = await fetch('/opencode-api/model-settings');
      if (!res.ok) return;
      const json = await res.json();
      const opts: VideoModelOption[] = [];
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

      const policy = scenePolicies['video-studio'];
      const allowedSet = policy?.enabled ? new Set(policy.allowedModels || []) : null;
      const videoOpts = opts.filter(
        (o) => o.modelType === 'video' && (!allowedSet || allowedSet.has(o.key))
      );
      if (videoOpts.length > 0 && selectedModelKey === 'custom') {
        const first = videoOpts[0];
        setSelectedModelKey(first.key);
        setBaseURL(first.baseURL);
        setApiKey(first.apiKey);
        setModelId(first.modelId);
        setEndpointPath(first.extraParams?.endpointPath || '/videos/sync');
        setSubmitFormat(first.extraParams?.submitFormat || 'multipart');
        setSteps(first.extraParams?.steps ?? 5);
        setFlowShift(first.extraParams?.flowShift ?? 6);
        setAudioFlowShift(first.extraParams?.audioFlowShift ?? 3.0);
        if (first.extraParams?.size) setSize(first.extraParams.size);
      }
    } catch {
      // 忽略加载失败，保留自定义端点模式
    }
  }, [selectedModelKey]);

  const loadJobs = useCallback(async () => {
    try {
      const res = await fetch('/opencode-api/video-studio/jobs');
      if (!res.ok) return;
      const list: VideoJobItem[] = await res.json();
      setJobs(list);
      setActiveJobId((prev) => {
        if (prev && list.some((j) => j.id === prev)) return prev;
        return list[0]?.id || null;
      });
    } catch {
      // 忽略列表读取异常
    }
  }, []);

  useEffect(() => {
    void loadConfiguredModels();
    void loadJobs();
  }, [loadConfiguredModels, loadJobs]);

  const runningJobs = useMemo(() => jobs.filter((j) => j.status === 'running'), [jobs]);

  // 运行中任务毫秒级计时器跳表（每 100ms 更新）
  useEffect(() => {
    if (runningJobs.length === 0) return;
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
    }, 100);
    return () => window.clearInterval(timer);
  }, [runningJobs.length]);

  // 轮询运行中的视频任务状态（每 1.5s）
  useEffect(() => {
    if (runningJobs.length === 0) return;
    const poller = window.setInterval(() => {
      void loadJobs();
    }, 1500);
    return () => window.clearInterval(poller);
  }, [loadJobs, runningJobs.length]);

  const visibleModelOptions = useMemo(() => {
    if (showAllModels) return modelOptions;
    return modelOptions.filter((m) => m.modelType === 'video');
  }, [modelOptions, showAllModels]);

  const handleSelectModel = (key: string) => {
    setSelectedModelKey(key);
    if (key === 'custom') return;
    const matched = modelOptions.find((m) => m.key === key);
    if (!matched) return;
    setBaseURL(matched.baseURL);
    setApiKey(matched.apiKey);
    setModelId(matched.modelId);
    setEndpointPath(matched.extraParams?.endpointPath || '/videos/sync');
    setSubmitFormat(matched.extraParams?.submitFormat || 'multipart');
    setSteps(matched.extraParams?.steps ?? 5);
    setFlowShift(matched.extraParams?.flowShift ?? 6);
    setAudioFlowShift(matched.extraParams?.audioFlowShift ?? 3.0);
    if (matched.extraParams?.size) setSize(matched.extraParams.size);
  };

  // 构建受「AI 视频工坊」场景策略与模型类型过滤的三级结构
  const videoModelHierarchy = useMemo(() => {
    const filteredProviders = rawCatalogMeta.providers.map((p) => ({
      ...p,
      models: showAllModels
        ? p.models
        : p.models.filter((m) => (m.modelType || 'chat') === 'video'),
    }));
    return buildModelHierarchy({
      providers: filteredProviders,
      groups: rawCatalogMeta.groups,
      scenePolicies: rawCatalogMeta.scenePolicies,
      sceneId: 'video-studio',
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

  const handleImageUpload = (
    file: File | undefined,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setter(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!baseURL.trim()) {
      setErrorMsg('请填写模型服务 Base URL 地址');
      return;
    }
    if (!prompt.trim() && !firstFrameDataUrl) {
      setErrorMsg('请输入提示词，或上传首帧参考图');
      return;
    }
    if (mode !== 't2va' && !firstFrameDataUrl) {
      setErrorMsg('首帧 / 首尾帧模式下请先上传首帧图片');
      return;
    }

    const selectedOpt = modelOptions.find((m) => m.key === selectedModelKey);
    setSubmitting(true);
    try {
      const res = await fetch('/opencode-api/video-studio/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId: selectedOpt?.providerId || 'custom',
          providerName: selectedOpt?.providerName || '自定义端点',
          baseURL: baseURL.trim(),
          apiKey: apiKey.trim(),
          modelId: modelId.trim(),
          modelName: selectedOpt?.modelName || modelId.trim() || '视频生成模型',
          endpointPath: endpointPath.trim() || '/videos/sync',
          submitFormat,
          mode: mode === 'fl2va_end' ? 'fl2va' : mode,
          prompt: prompt.trim(),
          negativePrompt: negativePrompt.trim(),
          steps,
          duration,
          flowShift,
          audioFlowShift,
          loraScale,
          loraPath: loraPath.trim(),
          loraName: loraName.trim(),
          seed,
          size: size.trim(),
          firstFrameDataUrl: mode !== 't2va' ? firstFrameDataUrl : '',
          lastFrameDataUrl: mode === 'fl2va_end' ? lastFrameDataUrl : '',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || '提交视频生成任务失败');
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
    await fetch(`/opencode-api/video-studio/jobs/${encodeURIComponent(jobId)}`, {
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
            <Video size={18} />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900 leading-tight">
              视频生成测试台
            </h1>
            <p className="text-xs text-slate-500">
              直连本地 / 云端视频生成模型，支持参数调试、实时计时、生成历史与 MP4 在线播放
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {runningJobs.length > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C9C5FF] border border-[#C9C5FF] text-[#080F35] text-xs font-semibold">
              <LoaderCircle size={13} className="animate-spin" />
              <span>{runningJobs.length} 个视频生成中</span>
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

      {/* 主工作区：左侧参数面板 + 右侧播放器与历史列表 */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[410px_1fr] overflow-hidden">
        {/* 左侧：模型选择与参数输入 */}
        <aside className="border-r border-slate-200/80 bg-white overflow-y-auto p-5">
          <form onSubmit={handleSubmitGenerate} className="space-y-4">
            {/* 1. 模型与端点选择 */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <Settings2 size={14} className="text-[#0131CD]" />
                  <span>视频生成模型</span>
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
                hierarchy={videoModelHierarchy}
                providerId={selectedPair.providerId}
                modelId={selectedPair.modelId}
                onChange={(pid, mid) => handleSelectModel(makeModelKey(pid, mid))}
                extraOptions={[{ value: 'custom', label: '自定义端点直连 (手动配置 URL)' }]}
                selectedExtraValue={selectedModelKey === 'custom' ? 'custom' : undefined}
                onSelectExtra={() => handleSelectModel('custom')}
                placeholder="选择模型或自定义端点"
                emptyText="暂无符合条件的视频模型"
              />

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Base URL</label>
                  <input
                    type="text"
                    value={baseURL}
                    onChange={(e) => setBaseURL(e.target.value)}
                    placeholder="http://118.123.202.171:8010/v1"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">接口路径</label>
                  <input
                    type="text"
                    value={endpointPath}
                    onChange={(e) => setEndpointPath(e.target.value)}
                    placeholder="/videos/sync"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Model ID</label>
                  <input
                    type="text"
                    value={modelId}
                    onChange={(e) => setModelId(e.target.value)}
                    placeholder="/data1/models/MiniMax-H3/FL2VA"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">提交格式</label>
                  <select
                    value={submitFormat}
                    onChange={(e) => setSubmitFormat(e.target.value as 'multipart' | 'json')}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="multipart">multipart/form-data</option>
                    <option value="json">application/json</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 2. 生成模式 */}
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                生成模式
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 text-xs">
                {[
                  { id: 't2va', label: '文生视频' },
                  { id: 'fl2va', label: '首帧生成' },
                  { id: 'fl2va_end', label: '首尾帧生成' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id as 't2va' | 'fl2va' | 'fl2va_end')}
                    className={`py-1.5 px-2 rounded-lg font-medium cursor-pointer transition-all ${
                      mode === item.id
                        ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. 首帧 / 尾帧参考图上传 */}
            {mode !== 't2va' && (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-600">
                    首帧参考图
                  </label>
                  <input
                    ref={firstFrameInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload(e.target.files?.[0], setFirstFrameDataUrl)}
                  />
                  {firstFrameDataUrl ? (
                    <div className="relative rounded-xl overflow-hidden border border-slate-200 h-24 bg-slate-100">
                      <img
                        src={firstFrameDataUrl}
                        alt="首帧"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setFirstFrameDataUrl('')}
                        className="absolute top-1 right-1 p-1 rounded-full bg-slate-900/70 text-white cursor-pointer"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => firstFrameInputRef.current?.click()}
                      className="w-full h-24 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 flex flex-col items-center justify-center gap-1 text-[11px] text-slate-500 cursor-pointer"
                    >
                      <ImagePlus size={16} />
                      <span>上传首帧图片</span>
                    </button>
                  )}
                </div>

                {mode === 'fl2va_end' && (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-slate-600">
                      尾帧参考图
                    </label>
                    <input
                      ref={lastFrameInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e.target.files?.[0], setLastFrameDataUrl)}
                    />
                    {lastFrameDataUrl ? (
                      <div className="relative rounded-xl overflow-hidden border border-slate-200 h-24 bg-slate-100">
                        <img
                          src={lastFrameDataUrl}
                          alt="尾帧"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setLastFrameDataUrl('')}
                          className="absolute top-1 right-1 p-1 rounded-full bg-slate-900/70 text-white cursor-pointer"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => lastFrameInputRef.current?.click()}
                        className="w-full h-24 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 flex flex-col items-center justify-center gap-1 text-[11px] text-slate-500 cursor-pointer"
                      >
                        <ImagePlus size={16} />
                        <span>上传尾帧图片</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 4. 提示词输入 */}
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                视频描述提示词 (Prompt)
              </label>
              <textarea
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="例如：一只橘猫站在雨夜霓虹街头撑伞漫步，电影感镜头缓缓推进，伴随细雨声与轻柔环境音效..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-slate-400 resize-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                负向提示词 (Negative Prompt，可选)
              </label>
              <input
                type="text"
                value={negativePrompt}
                onChange={(e) => setNegativePrompt(e.target.value)}
                placeholder="例如：模糊、畸变、水印、低画质"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-slate-400"
              />
            </div>

            {/* 5. 推理参数 */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
              <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <Sliders size={13.5} className="text-[#0131CD]" />
                <span>推理参数</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    num_inference_steps
                  </label>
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
                  <label className="block text-[11px] text-slate-500 mb-1">flow_shift</label>
                  <input
                    type="number"
                    step="0.5"
                    value={flowShift}
                    onChange={(e) => setFlowShift(Number(e.target.value))}
                    className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    audio_flow_shift
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={audioFlowShift}
                    onChange={(e) => setAudioFlowShift(Number(e.target.value))}
                    className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">时长 (4-15秒)</label>
                  <input
                    type="number"
                    min="4"
                    max="15"
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">分辨率 Size</label>
                  <input
                    type="text"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="1344x768"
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

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">lora.scale</label>
                  <input
                    type="number"
                    step="0.1"
                    value={loraScale}
                    onChange={(e) => setLoraScale(Number(e.target.value))}
                    className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">LoRA 名称 (可选)</label>
                  <input
                    type="text"
                    value={loraName}
                    onChange={(e) => setLoraName(e.target.value)}
                    placeholder="例如 turbo"
                    className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">LoRA 路径 (可选)</label>
                  <input
                    type="text"
                    value={loraPath}
                    onChange={(e) => setLoraPath(e.target.value)}
                    placeholder="/data1/..."
                    className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
              </div>
            </div>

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
                  <span>开始生成视频</span>
                </>
              )}
            </button>
          </form>
        </aside>

        {/* 右侧：视频播放器 + 实时计时进度 + 生成历史列表 */}
        <section className="flex flex-col min-h-0 overflow-y-auto p-5 gap-4">
          {/* 上方：结果播放区 / 实时计时区 */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shrink-0">
            {!activeJob ? (
              <div className="h-72 rounded-xl bg-slate-50 border border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 text-center px-6">
                <Film size={32} className="text-slate-300 mb-2" />
                <div className="text-sm font-medium text-slate-600">
                  选择右侧参数并点击「开始生成视频」
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  生成过程中的计时、进度状态以及最终 MP4 有声视频结果将在此处播放展示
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
                  {activeJob.prompt || '图生视频任务执行中...'}
                </p>
              </div>
            ) : activeJob.status === 'failed' ? (
              <div className="h-72 rounded-xl bg-[#E8EFFF]/70 border border-[#080F35] flex flex-col items-center justify-center p-6 text-center gap-2">
                <AlertCircle size={28} className="text-[#080F35]" />
                <div className="text-sm font-semibold text-[#080F35]">视频生成失败</div>
                <p className="text-xs text-[#080F35] max-w-lg break-all">{activeJob.error}</p>
                <div className="text-[11px] text-[#080F35] mt-1">
                  耗时：{formatElapsed(activeJob.durationMs)}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl overflow-hidden bg-black flex items-center justify-center max-h-[420px]">
                  <video
                    key={activeJob.videoUrl}
                    src={activeJob.videoUrl}
                    controls
                    autoPlay
                    loop
                    className="w-full max-h-[420px] object-contain"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {activeJob.prompt || '无文本提示词'}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#B9FC01] text-[#080F35] font-medium">
                        <Clock size={11} />
                        耗时 {formatElapsed(activeJob.durationMs)}
                      </span>
                      <span>{activeJob.modelName}</span>
                      <span>· {activeJob.mode}</span>
                      <span>· {activeJob.params.steps} 步</span>
                      <span>· {formatBytes(activeJob.fileSize)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={activeJob.videoUrl}
                      download={activeJob.fileName || 'video.mp4'}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium"
                    >
                      <Download size={13} />
                      <span>下载 MP4</span>
                    </a>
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

          {/* 下方：生成历史列表 */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 flex-1 min-h-[240px] flex flex-col">
            <div className="flex items-center justify-between mb-3 shrink-0">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Sparkles size={15} className="text-[#0131CD]" />
                <span>生成记录列表</span>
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
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8EFFF] text-[#0131CD] text-[11px] font-medium">
                              <LoaderCircle size={11} className="animate-spin" />
                              生成中
                            </span>
                          )}
                          <span className="text-xs font-semibold text-slate-800 truncate max-w-[360px]">
                            {job.prompt || '（图生视频）'}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-[11px] text-slate-500 flex-wrap">
                          <span className="inline-flex items-center gap-1 tabular-nums font-medium text-slate-700">
                            <Clock size={11} />
                            {formatElapsed(elapsed)}
                          </span>
                          <span>{job.modelName}</span>
                          <span>· {job.mode}</span>
                          <span>· {formatDateTime(job.createdAt)}</span>
                          {job.fileSize > 0 && <span>· {formatBytes(job.fileSize)}</span>}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => void handleDeleteJob(job.id, e)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#080F35] hover:bg-[#E8EFFF] cursor-pointer"
                          title="删除记录"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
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
