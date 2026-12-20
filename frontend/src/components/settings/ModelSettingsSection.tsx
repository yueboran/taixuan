import React, { useEffect, useRef, useState } from 'react';
import {
  Cpu,
  KeyRound,
  Plus,
  Trash2,
  Edit2,
  Check,
  AlertCircle,
  Eye,
  EyeOff,
  Zap,
  Server,
  Layers,
  Sparkles,
  LoaderCircle,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  BarChart3,
  ScrollText,
  Power,
  PowerOff,
  Folder,
  FolderPlus,
  SlidersHorizontal
} from 'lucide-react';
import { ModelDashboardPanel } from './ModelDashboardPanel';
import { ModelUsageLogsPanel } from './ModelUsageLogsPanel';
import { ModelSceneControlPanel } from './ModelSceneControlPanel';

export type ModelSubPage = 'channels' | 'scenes' | 'dashboard' | 'logs';
export type ModelType = 'chat' | 'image' | 'video' | 'embedding';

export interface ModelExtraParams {
  endpointPath?: string;
  submitFormat?: 'json' | 'multipart';
  steps?: number;
  cfgScale?: number;
  size?: string;
  flowShift?: number;
  audioFlowShift?: number;
  dimensions?: number;
  subType?: 'embedding' | 'rerank';
}

/**
 * OpenCode Provider 与模型类型定义
 */
interface ModelItem {
  id: string;
  name: string;
  modelType?: ModelType;
  context: number;
  output: number;
  toolCall: boolean;
  reasoning?: boolean;
  enabled?: boolean;
  modalities?: { input: string[]; output: string[] };
  extraParams?: ModelExtraParams;
}

export interface ProviderGroup {
  id: string;
  name: string;
}

interface ProviderItem {
  id: string;
  name: string;
  npm: string;
  baseURL: string;
  apiKey: string;
  groupId?: string;
  enabled?: boolean;
  models: ModelItem[];
}

interface PresetProvider {
  id: string;
  name: string;
  description: string;
  defaultBaseURL: string;
  localBaseURL?: string;
  npm: string;
  presetModels: Array<{ id: string; name: string; context: number; output: number; toolCall: boolean }>;
}

interface ModelSettingsData {
  configPath: string;
  defaultModel: string;
  groups?: ProviderGroup[];
  providers: ProviderItem[];
  presets: PresetProvider[];
  globalKeys: Record<string, { apiKey: string; baseURL?: string }>;
}

// 快速添加模型的表单结构
interface ModelDraft {
  id: string;
  name: string;
  modelType: ModelType;
  context: number;
  output: number;
  toolCall: boolean;
  reasoning: boolean;
  inputModalities: string[];
  extraParams: ModelExtraParams;
}

const EMPTY_MODEL_DRAFT: ModelDraft = {
  id: '',
  name: '',
  modelType: 'chat',
  context: 32768,
  output: 4096,
  toolCall: true,
  reasoning: false,
  inputModalities: ['text'],
  extraParams: {}
};

const MODEL_TYPE_META: Record<
  ModelType,
  { label: string; badgeClass: string; desc: string }
> = {
  chat: {
    label: '文本 / 多模态对话',
    badgeClass: 'bg-[#E8EFFF] text-[#0131CD] border-[#C9C5FF]',
    desc: '标准 /chat/completions 对话、推理与工具调用',
  },
  image: {
    label: '图像生成 / 编辑',
    badgeClass: 'bg-[#C9C5FF] text-[#0131CD] border-[#C9C5FF]',
    desc: '文生图 / 图生图 (/images/generations)',
  },
  video: {
    label: '视频 / 音频生成',
    badgeClass: 'bg-[#C9C5FF] text-[#080F35] border-[#C9C5FF]',
    desc: 'multipart 或异步视频生成 (/videos/sync)',
  },
  embedding: {
    label: '向量嵌入 / 重排',
    badgeClass: 'bg-[#B9FC01] text-[#080F35] border-[#C9C5FF]',
    desc: '知识库向量化与重排 (/embeddings, /rerank)',
  },
};

interface ModelSettingsSectionProps {
  activeSubPage?: ModelSubPage;
  onSubPageChange?: (page: ModelSubPage) => void;
}

export function ModelSettingsSection({
  activeSubPage: controlledSubPage,
  onSubPageChange,
}: ModelSettingsSectionProps = {}) {
  const [internalSubPage, setInternalSubPage] = useState<ModelSubPage>('channels');
  const activeSubPage = controlledSubPage ?? internalSubPage;
  const setActiveSubPage = (page: ModelSubPage) => {
    if (onSubPageChange) onSubPageChange(page);
    setInternalSubPage(page);
  };

  const [togglingAll, setTogglingAll] = useState(false);
  // 记录 mousedown 是否发生在遮罩层本身，防止在弹窗内拖选文字到外部松开时误关闭弹窗
  const backdropMouseDownRef = useRef(false);
  // 单个模型回显可用性测试状态与结果
  const [testingModelKeys, setTestingModelKeys] = useState<Record<string, boolean>>({});
  const [modelTestResults, setModelTestResults] = useState<
    Record<string, { reachable: boolean; latencyMs: number; echo?: string; message: string }>
  >({});

  const [data, setData] = useState<ModelSettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [testResult, setTestResult] = useState<{ reachable: boolean; message: string; latencyMs: number } | null>(null);

  // 选中的 Provider ID 与供应商文件夹筛选
  const [selectedProviderId, setSelectedProviderId] = useState<string>('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>('all');
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupNameDraft, setGroupNameDraft] = useState('');

  // 密码可见性状态映射
  const [visibleKeys, setVisibleKeys] = useState<Record<string, boolean>>({});

  // 常用模型 Key 草稿状态
  const [globalKeysDraft, setGlobalKeysDraft] = useState<Record<string, { apiKey: string; baseURL?: string }>>({});

  // 新增/编辑模型弹窗
  const [modelModalOpen, setModelModalOpen] = useState(false);
  const [isEditingModel, setIsEditingModel] = useState(false);
  const [modelDraft, setModelDraft] = useState<ModelDraft>(EMPTY_MODEL_DRAFT);
  const [originalModelId, setOriginalModelId] = useState('');

  // 新增 Provider 弹窗
  const [providerModalOpen, setProviderModalOpen] = useState(false);
  const [newProviderDraft, setNewProviderDraft] = useState({
    id: '',
    name: '',
    baseURL: '',
    apiKey: '',
    groupId: '',
    presetSelect: 'Hunyuan'
  });

  // 读取配置数据
  async function loadSettings() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/opencode-api/model-settings');
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || '获取模型配置失败');
      }
      const json: ModelSettingsData = await res.json();
      setData(json);

      // 设置默认选中的 Provider
      if (json.providers.length > 0) {
        setSelectedProviderId((prev) => {
          if (prev && json.providers.some((p) => p.id === prev)) return prev;
          return json.providers[0].id;
        });
      }

      // 初始化全局 key 草稿
      setGlobalKeysDraft(json.globalKeys || {});
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSettings();
  }, []);

  // 切换密码可见性
  function toggleKeyVisibility(id: string) {
    setVisibleKeys((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  // 切换默认模型
  async function handleDefaultModelChange(newModel: string) {
    if (!data) return;
    const updated = { ...data, defaultModel: newModel };
    setData(updated);
    await saveSettings(updated, `默认模型已切换为「${newModel}」`);
  }

  // 保存整体配置
  async function saveSettings(payloadToSave?: ModelSettingsData, successMsg = '模型与密钥设置已成功保存并生效。') {
    const payload = payloadToSave || data;
    if (!payload) return;

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/opencode-api/model-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          defaultModel: payload.defaultModel,
          groups: payload.groups || [],
          providers: payload.providers,
          globalKeys: globalKeysDraft
        })
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || '保存模型设置失败');
      }

      const refreshed: ModelSettingsData = await res.json();
      if (!Array.isArray(refreshed.groups)) {
        // 兼容未重启的开发服务器中间件：保留本次提交的文件夹与归类状态并提示重启
        const groupByPid = new Map(payload.providers.map((p) => [p.id, p.groupId || '']));
        setData({
          ...refreshed,
          groups: payload.groups || [],
          providers: refreshed.providers.map((p) => ({
            ...p,
            groupId: p.groupId || groupByPid.get(p.id) || '',
          })),
        });
        setNotice(`${successMsg}（提示：请重启一次开发服务器以使后端文件夹持久化生效）`);
      } else {
        setData(refreshed);
        setNotice(successMsg);
      }
      setTimeout(() => setNotice(''), 4000);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  // 测试当前 Provider 连通性
  async function testCurrentProvider() {
    if (!currentProvider) return;
    setTesting(true);
    setTestResult(null);
    setError('');
    try {
      const res = await fetch('/opencode-api/model-settings/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseURL: currentProvider.baseURL,
          apiKey: currentProvider.apiKey
        })
      });

      const resJson = await res.json();
      setTestResult(resJson);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setTesting(false);
    }
  }

  // 当前激活选中的 Provider
  const currentProvider = data?.providers.find((p) => p.id === selectedProviderId);

  // 更新当前 Provider 的属性
  function updateCurrentProvider(field: 'name' | 'baseURL' | 'apiKey', value: string) {
    if (!data || !currentProvider) return;
    const updatedProviders = data.providers.map((p) => {
      if (p.id === currentProvider.id) {
        return { ...p, [field]: value };
      }
      return p;
    });
    setData({ ...data, providers: updatedProviders });
    setTestResult(null);
  }

  // 单个模型的一键回显可用性测试
  async function testSingleModel(model: ModelItem) {
    if (!currentProvider) return;
    const testKey = `${currentProvider.id}/${model.id}`;
    setTestingModelKeys((prev) => ({ ...prev, [testKey]: true }));
    try {
      const res = await fetch('/opencode-api/model-settings/test-model', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseURL: currentProvider.baseURL,
          apiKey: currentProvider.apiKey,
          modelId: model.id,
          modelType: model.modelType || 'chat',
          extraParams: model.extraParams || {},
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.reachable === undefined) {
        setModelTestResults((prev) => ({
          ...prev,
          [testKey]: {
            reachable: false,
            latencyMs: json.latencyMs || 0,
            message: json.message || json.error || `HTTP ${res.status}: 请求失败`,
          },
        }));
      } else {
        setModelTestResults((prev) => ({ ...prev, [testKey]: json }));
      }
    } catch (err) {
      setModelTestResults((prev) => ({
        ...prev,
        [testKey]: {
          reachable: false,
          latencyMs: 0,
          message: (err as Error).message || '测试请求失败',
        },
      }));
    } finally {
      setTestingModelKeys((prev) => ({ ...prev, [testKey]: false }));
    }
  }

  // 一键全局启用/禁用所有渠道与模型
  async function handleToggleAllChannels(enabled: boolean) {
    if (!data) return;
    setTogglingAll(true);
    setError('');
    try {
      const res = await fetch('/opencode-api/model-settings/toggle-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || '批量操作失败');
      }
      const refreshed: ModelSettingsData = await res.json();
      setData(refreshed);
      setNotice(enabled ? '已一键启用所有渠道及下属模型。' : '已一键禁用所有渠道及下属模型。');
      setTimeout(() => setNotice(''), 4000);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setTogglingAll(false);
    }
  }

  // 切换单个渠道启用/禁用状态并立即同步保存
  function handleToggleProviderEnabled(providerId: string) {
    if (!data) return;
    const target = data.providers.find((p) => p.id === providerId);
    if (!target) return;
    const nextEnabled = target.enabled === false;
    const updatedProviders = data.providers.map((p) =>
      p.id === providerId ? { ...p, enabled: nextEnabled } : p
    );
    const nextData = { ...data, providers: updatedProviders };
    setData(nextData);
    void saveSettings(
      nextData,
      `渠道「${target.name}」已${nextEnabled ? '启用' : '禁用'}。`
    );
  }

  // 切换单个模型启用/禁用状态并保存
  function handleToggleModelEnabled(modelId: string) {
    if (!data || !currentProvider) return;
    const targetModel = currentProvider.models.find((m) => m.id === modelId);
    if (!targetModel) return;
    const nextEnabled = targetModel.enabled === false;
    const updatedProviders = data.providers.map((p) =>
      p.id === currentProvider.id
        ? {
            ...p,
            models: p.models.map((m) =>
              m.id === modelId ? { ...m, enabled: nextEnabled } : m
            ),
          }
        : p
    );
    const nextData = { ...data, providers: updatedProviders };
    setData(nextData);
    void saveSettings(
      nextData,
      `模型「${targetModel.name}」已${nextEnabled ? '启用' : '禁用'}。`
    );
  }

  // 打开新增模型弹窗
  function openAddModelModal() {
    setModelDraft(EMPTY_MODEL_DRAFT);
    setIsEditingModel(false);
    setOriginalModelId('');
    setModelModalOpen(true);
  }

  // 打开编辑模型弹窗
  function openEditModelModal(model: ModelItem) {
    setModelDraft({
      id: model.id,
      name: model.name,
      modelType: model.modelType || 'chat',
      context: model.context,
      output: model.output,
      toolCall: model.toolCall,
      reasoning: Boolean(model.reasoning),
      inputModalities: model.modalities?.input || ['text'],
      extraParams: model.extraParams || {},
    });
    setIsEditingModel(true);
    setOriginalModelId(model.id);
    setModelModalOpen(true);
  }

  // 保存模型（新增或编辑）
  function handleSaveModel(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !currentProvider) return;
    if (!modelDraft.id.trim()) {
      alert('模型 ID 不能为空');
      return;
    }

    const updatedModels = [...currentProvider.models];
    const nextModelPayload: ModelItem = {
      id: modelDraft.id.trim(),
      name: modelDraft.name.trim() || modelDraft.id.trim(),
      modelType: modelDraft.modelType,
      context: Number(modelDraft.context) || 32768,
      output: Number(modelDraft.output) || 4096,
      toolCall: modelDraft.modelType === 'chat' ? modelDraft.toolCall : false,
      reasoning: modelDraft.modelType === 'chat' ? modelDraft.reasoning : false,
      modalities: {
        input:
          modelDraft.modelType === 'chat'
            ? modelDraft.inputModalities.length > 0
              ? modelDraft.inputModalities
              : ['text']
            : modelDraft.modelType === 'image'
            ? ['text', 'image']
            : modelDraft.modelType === 'video'
            ? ['text', 'image', 'video']
            : ['text'],
        output:
          modelDraft.modelType === 'image'
            ? ['image']
            : modelDraft.modelType === 'video'
            ? ['video', 'audio']
            : ['text'],
      },
      extraParams: modelDraft.extraParams || {},
    };

    if (isEditingModel) {
      // 编辑
      const idx = updatedModels.findIndex((m) => m.id === originalModelId);
      if (idx !== -1) {
        updatedModels[idx] = {
          ...updatedModels[idx],
          ...nextModelPayload,
        };
      }
    } else {
      // 新增前查重
      if (updatedModels.some((m) => m.id === modelDraft.id.trim())) {
        alert('该模型 ID 已存在，请勿重复添加');
        return;
      }
      updatedModels.push({
        ...nextModelPayload,
        enabled: true,
      });
    }

    const updatedProviders = data.providers.map((p) => {
      if (p.id === currentProvider.id) {
        return { ...p, models: updatedModels };
      }
      return p;
    });

    const updatedData = { ...data, providers: updatedProviders };
    setData(updatedData);
    setModelModalOpen(false);
    void saveSettings(
      updatedData,
      isEditingModel
        ? `模型「${modelDraft.name || modelDraft.id}」修改成功`
        : `已在「${currentProvider.name}」中添加模型「${modelDraft.name || modelDraft.id}」`
    );
  }

  // 删除模型
  function handleDeleteModel(modelId: string, modelName: string) {
    if (!data || !currentProvider) return;
    if (!window.confirm(`确定从 Provider「${currentProvider.name}」中移除模型「${modelName}」吗？`)) return;

    const updatedModels = currentProvider.models.filter((m) => m.id !== modelId);
    const updatedProviders = data.providers.map((p) => {
      if (p.id === currentProvider.id) {
        return { ...p, models: updatedModels };
      }
      return p;
    });

    const updatedData = { ...data, providers: updatedProviders };
    setData(updatedData);
    void saveSettings(updatedData, `模型「${modelName}」已移除`);
  }

  // 新增 Provider 确认
  function handleCreateProvider(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    const pid = newProviderDraft.id.trim();
    if (!pid) {
      alert('请输入 Provider ID');
      return;
    }
    if (data.providers.some((p) => p.id === pid)) {
      alert('该 Provider ID 已存在');
      return;
    }

    // 从预设拉取默认配置
    const matchedPreset = data.presets.find((p) => p.id === newProviderDraft.presetSelect);
    const newProvider: ProviderItem = {
      id: pid,
      name: newProviderDraft.name.trim() || pid,
      npm: matchedPreset?.npm || '@ai-sdk/openai-compatible',
      baseURL: newProviderDraft.baseURL.trim() || matchedPreset?.defaultBaseURL || '',
      apiKey: newProviderDraft.apiKey.trim(),
      groupId: newProviderDraft.groupId || '',
      models: matchedPreset ? matchedPreset.presetModels.map((m) => ({ ...m })) : []
    };

    const updatedProviders = [...data.providers, newProvider];
    const updatedData = { ...data, providers: updatedProviders };
    setData(updatedData);
    setSelectedProviderId(pid);
    if (newProvider.groupId) {
      setSelectedGroupFilter(newProvider.groupId);
    }
    setProviderModalOpen(false);
    void saveSettings(updatedData, `成功创建 Provider「${newProvider.name}」，包含 ${newProvider.models.length} 个预置模型`);
  }

  // 新建或重命名供应商文件夹
  function handleSaveGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    const trimmed = groupNameDraft.trim();
    if (!trimmed) {
      alert('请输入文件夹名称');
      return;
    }
    const existingGroups = data.groups || [];
    let nextGroups: ProviderGroup[];
    let targetGroupId = editingGroupId;

    if (editingGroupId) {
      nextGroups = existingGroups.map((g) =>
        g.id === editingGroupId ? { ...g, name: trimmed } : g
      );
    } else {
      targetGroupId = `grp_${Date.now()}`;
      nextGroups = [...existingGroups, { id: targetGroupId, name: trimmed }];
    }

    const updatedData = { ...data, groups: nextGroups };
    setData(updatedData);
    setGroupModalOpen(false);
    setEditingGroupId(null);
    setGroupNameDraft('');
    void saveSettings(
      updatedData,
      editingGroupId ? `文件夹已重命名为「${trimmed}」` : `已新建文件夹「${trimmed}」`
    );
  }

  // 删除供应商文件夹（所属供应商移回未归档）
  function handleDeleteGroup(groupId: string) {
    if (!data) return;
    const target = (data.groups || []).find((g) => g.id === groupId);
    if (!target) return;
    if (!window.confirm(`确定删除文件夹「${target.name}」吗？其中的供应商将自动移入「未归档」。`)) {
      return;
    }
    const nextGroups = (data.groups || []).filter((g) => g.id !== groupId);
    const nextProviders = data.providers.map((p) =>
      p.groupId === groupId ? { ...p, groupId: '' } : p
    );
    const updatedData = { ...data, groups: nextGroups, providers: nextProviders };
    setData(updatedData);
    if (selectedGroupFilter === groupId) setSelectedGroupFilter('all');
    void saveSettings(updatedData, `已删除文件夹「${target.name}」`);
  }

  // 更改当前供应商所属文件夹
  function handleChangeProviderGroup(providerId: string, groupId: string) {
    if (!data) return;
    const nextProviders = data.providers.map((p) =>
      p.id === providerId ? { ...p, groupId } : p
    );
    const updatedData = { ...data, providers: nextProviders };
    setData(updatedData);
    const gName = (data.groups || []).find((g) => g.id === groupId)?.name || '未归档';
    void saveSettings(updatedData, `已将供应商归类到「${gName}」`);
  }

  // 删除当前 Provider
  function handleDeleteCurrentProvider() {
    if (!data || !currentProvider) return;
    if (!window.confirm(`确定删除 Provider「${currentProvider.name}」及其下所有模型吗？`)) return;

    const updatedProviders = data.providers.filter((p) => p.id !== currentProvider.id);
    const updatedData = { ...data, providers: updatedProviders };
    setData(updatedData);
    if (updatedProviders.length > 0) {
      setSelectedProviderId(updatedProviders[0].id);
    }
    void saveSettings(updatedData, `已删除 Provider「${currentProvider.name}」`);
  }

  const groupsList = data?.groups || [];
  const groupNameMap = new Map(groupsList.map((g) => [g.id, g.name]));

  // 汇总所有已启用渠道下的已启用模型用于默认下拉选择（附带所属文件夹）
  const allAvailableModels: Array<{ id: string; label: string; groupId: string; groupName: string }> = [];
  if (data) {
    for (const p of data.providers) {
      if (p.enabled === false) continue;
      const gId = p.groupId && groupNameMap.has(p.groupId) ? p.groupId : '';
      const gName = gId ? (groupNameMap.get(gId) || '') : '';
      for (const m of p.models) {
        if (m.enabled === false) continue;
        allAvailableModels.push({
          id: `${p.id}/${m.id}`,
          label: `${p.name} · ${m.name} (${m.id})`,
          groupId: gId,
          groupName: gName,
        });
      }
    }
  }

  const providersList = data?.providers || [];
  const ungroupedProvidersCount = providersList.filter(
    (p) => !p.groupId || !groupNameMap.has(p.groupId)
  ).length;
  const visibleProviders =
    selectedGroupFilter === 'all'
      ? providersList
      : selectedGroupFilter === 'ungrouped'
      ? providersList.filter((p) => !p.groupId || !groupNameMap.has(p.groupId))
      : providersList.filter((p) => p.groupId === selectedGroupFilter);
  const enabledProvidersCount = providersList.filter((p) => p.enabled !== false).length;
  const enabledModelsCount = providersList.reduce(
    (sum, p) =>
      sum + (p.enabled === false ? 0 : p.models.filter((m) => m.enabled !== false).length),
    0
  );
  const totalModelsCount = providersList.reduce((sum, p) => sum + p.models.length, 0);

  return (
    <div className="model-settings-container">
      {/* 二级列表导航栏：仪表盘 / 渠道与模型配置 / 使用记录 */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200/90 p-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveSubPage('channels')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer transition-all ${
              activeSubPage === 'channels'
                ? 'bg-slate-900 text-white shadow-xs font-semibold'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Layers size={14} />
            <span>渠道与模型配置</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubPage('scenes')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer transition-all ${
              activeSubPage === 'scenes'
                ? 'bg-slate-900 text-white shadow-xs font-semibold'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <SlidersHorizontal size={14} />
            <span>场景模型控制</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubPage('dashboard')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer transition-all ${
              activeSubPage === 'dashboard'
                ? 'bg-slate-900 text-white shadow-xs font-semibold'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <BarChart3 size={14} />
            <span>仪表盘看板</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubPage('logs')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer transition-all ${
              activeSubPage === 'logs'
                ? 'bg-slate-900 text-white shadow-xs font-semibold'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <ScrollText size={14} />
            <span>使用日志记录</span>
          </button>
        </div>

        {activeSubPage === 'channels' && data && (
          <div className="flex items-center gap-2 text-[11px] text-slate-500 px-2">
            <span>
              已启用渠道 <strong className="text-slate-800">{enabledProvidersCount}/{providersList.length}</strong>
            </span>
            <span>·</span>
            <span>
              已启用模型 <strong className="text-slate-800">{enabledModelsCount}/{totalModelsCount}</strong>
            </span>
          </div>
        )}
      </div>

      {activeSubPage === 'dashboard' ? (
        <ModelDashboardPanel />
      ) : activeSubPage === 'logs' ? (
        <ModelUsageLogsPanel />
      ) : activeSubPage === 'scenes' ? (
        <ModelSceneControlPanel />
      ) : (
        <>
      {/* 顶部说明与配置文件路径提示 */}
      <div className="model-settings-top-bar">
        <div>
          <p className="settings-intro">
            集中管理上游 API Key 接入到 OpenCode、自有模型与本地模型分类，并支持快速批量启用/禁用所有渠道与模型。
          </p>
          {data?.configPath && (
            <p className="config-path-badge">
              <Server size={12} />
              <span>配置文件路径：{data.configPath}</span>
            </p>
          )}
        </div>
        <div className="model-settings-header-actions">
          <button
            type="button"
            className="settings-secondary"
            onClick={() => void handleToggleAllChannels(true)}
            disabled={loading || saving || togglingAll || !data}
            title="一键启用所有渠道与全部模型"
          >
            <Power size={14} className="text-[#080F35]" />
            <span>一键启用全部</span>
          </button>
          <button
            type="button"
            className="settings-secondary"
            onClick={() => void handleToggleAllChannels(false)}
            disabled={loading || saving || togglingAll || !data}
            title="一键禁用所有渠道与全部模型（保留配置不丢失）"
          >
            <PowerOff size={14} className="text-[#080F35]" />
            <span>一键禁用全部</span>
          </button>
          <button
            type="button"
            className="settings-secondary"
            onClick={() => void loadSettings()}
            disabled={loading || saving}
          >
            <RefreshCw size={14} className={loading ? 'settings-spin' : ''} />
            <span>重新载入</span>
          </button>
          <button
            type="button"
            className="settings-primary"
            onClick={() => void saveSettings()}
            disabled={saving || loading}
          >
            {saving && <LoaderCircle size={14} className="settings-spin" />}
            <span>{saving ? '正在应用…' : '保存全部更改'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div role="status" className="settings-message success">
          <Check size={16} />
          {notice}
        </div>
      )}

      {error && (
        <div role="alert" className="settings-message error">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="settings-loading" role="status">
          <LoaderCircle size={20} className="settings-spin" />
          正在读取 OpenCode 模型配置与密钥信息…
        </div>
      ) : data ? (
        <>
          {/* 1. OpenCode 活跃默认模型选择横条 */}
          <div className="settings-card default-model-card">
            <div className="default-model-left">
              <div className="card-tag-icon">
                <Sparkles size={18} />
              </div>
              <div>
                <h3>OpenCode 默认运行模型</h3>
                <p>对话与智能代理未指定时，全局默认调用的模型端点</p>
              </div>
            </div>
            <div className="default-model-right">
              <div className="settings-select-wrap default-model-select">
                <select
                  value={data.defaultModel}
                  onChange={(e) => void handleDefaultModelChange(e.target.value)}
                >
                  <option value="">（请选择默认模型）</option>
                  {groupsList.length > 0 ? (
                    <>
                      {groupsList.map((grp) => {
                        const grpModels = allAvailableModels.filter((m) => m.groupId === grp.id);
                        if (grpModels.length === 0) return null;
                        return (
                          <optgroup key={grp.id} label={`📁 ${grp.name}`}>
                            {grpModels.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.label}
                              </option>
                            ))}
                          </optgroup>
                        );
                      })}
                      {allAvailableModels.some((m) => !m.groupId) && (
                        <optgroup label="未归档供应商">
                          {allAvailableModels
                            .filter((m) => !m.groupId)
                            .map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.label}
                              </option>
                            ))}
                        </optgroup>
                      )}
                    </>
                  ) : (
                    allAvailableModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))
                  )}
                  {/* 若当前模型不在列表里，追加展示 */}
                  {data.defaultModel &&
                    !allAvailableModels.some((m) => m.id === data.defaultModel) && (
                      <option value={data.defaultModel}>{data.defaultModel} (当前)</option>
                    )}
                </select>
                <ChevronDown size={14} />
              </div>
            </div>
          </div>

          {/* 2. 核心大板块：OpenCode 模型与 Provider 深度管理工作台 */}
          <div className="settings-card opencode-manage-card">
            <div className="manage-card-header">
              <div className="title-with-badge">
                <Layers size={18} />
                <h2>OpenCode 提供商与模型配置 (Provider & Models)</h2>
                <span className="count-badge">{data.providers.length} 个提供商</span>
              </div>
              <div className="header-actions flex items-center gap-2">
                <button
                  type="button"
                  className="settings-secondary header-btn"
                  onClick={() => {
                    setEditingGroupId(null);
                    setGroupNameDraft('');
                    setGroupModalOpen(true);
                  }}
                >
                  <FolderPlus size={14} />
                  <span>新建文件夹</span>
                </button>
                <button
                  type="button"
                  className="settings-secondary header-btn"
                  onClick={() => {
                    setNewProviderDraft((prev) => ({
                      ...prev,
                      groupId:
                        selectedGroupFilter !== 'all' && selectedGroupFilter !== 'ungrouped'
                          ? selectedGroupFilter
                          : '',
                    }));
                    setProviderModalOpen(true);
                  }}
                >
                  <Plus size={14} />
                  <span>新建 Provider</span>
                </button>
              </div>
            </div>

            {/* 供应商文件夹一级导航栏 */}
            <div className="flex flex-wrap items-center gap-2 pb-3 mb-3 border-b border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedGroupFilter('all')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium cursor-pointer border transition-colors ${
                  selectedGroupFilter === 'all'
                    ? 'bg-slate-900 border-slate-900 text-white font-semibold'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>全部</span>
                <span className="opacity-75">({providersList.length})</span>
              </button>

              {groupsList.map((grp) => {
                const count = providersList.filter((p) => p.groupId === grp.id).length;
                const active = selectedGroupFilter === grp.id;
                return (
                  <div
                    key={grp.id}
                    className={`inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[#0131CD] border-[#0131CD] text-white font-semibold'
                        : 'bg-white border-[#C9C5FF] text-[#080F35]/72 hover:bg-[#E8EFFF]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGroupFilter(grp.id);
                        const list = providersList.filter((p) => p.groupId === grp.id);
                        if (list.length > 0 && !list.some((p) => p.id === selectedProviderId)) {
                          setSelectedProviderId(list[0].id);
                          setTestResult(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Folder size={12.5} className={active ? 'text-[#B9FC01]' : 'text-[#0131CD]'} />
                      <span>{grp.name}</span>
                      <span className="opacity-75">({count})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGroupId(grp.id);
                        setGroupNameDraft(grp.name);
                        setGroupModalOpen(true);
                      }}
                      className={`p-0.5 rounded cursor-pointer ${active ? 'hover:bg-white/20 text-white/80 hover:text-white' : 'hover:bg-[#E8EFFF] text-[#080F35]/45 hover:text-[#0131CD]'}`}
                      title="重命名文件夹"
                    >
                      <Edit2 size={10.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteGroup(grp.id)}
                      className={`p-0.5 rounded cursor-pointer ${active ? 'hover:bg-white/20 text-white/80 hover:text-white' : 'hover:bg-[#E8EFFF] text-[#080F35]/45 hover:text-[#080F35]'}`}
                      title="删除文件夹"
                    >
                      <Trash2 size={10.5} />
                    </button>
                  </div>
                );
              })}

              {groupsList.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGroupFilter('ungrouped');
                    const list = providersList.filter(
                      (p) => !p.groupId || !groupNameMap.has(p.groupId)
                    );
                    if (list.length > 0 && !list.some((p) => p.id === selectedProviderId)) {
                      setSelectedProviderId(list[0].id);
                      setTestResult(null);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium cursor-pointer border transition-colors ${
                    selectedGroupFilter === 'ungrouped'
                      ? 'bg-[#0131CD] border-[#0131CD] text-white font-semibold'
                      : 'bg-white border-[#C9C5FF] text-[#080F35]/72 hover:bg-[#E8EFFF]'
                  }`}
                >
                  <span>未归档</span>
                  <span className="opacity-75">({ungroupedProvidersCount})</span>
                </button>
              )}
            </div>

            {/* Provider 横向切换标签栏 */}
            <div className="provider-tabs-bar">
              {visibleProviders.length === 0 ? (
                <div className="text-xs text-[#080F35]/45 py-2 px-1">
                  当前文件夹下暂无供应商，可点击右上角「新建 Provider」或将已有供应商移入此文件夹。
                </div>
              ) : (
                visibleProviders.map((p) => {
                  const isSelected = p.id === selectedProviderId;
                  const isEnabled = p.enabled !== false;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`provider-tab-btn ${isSelected ? 'active' : ''} ${
                        !isEnabled ? 'opacity-60' : ''
                      }`}
                      onClick={() => {
                        setSelectedProviderId(p.id);
                        setTestResult(null);
                      }}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isEnabled ? 'bg-[#0131CD]' : 'bg-[#C9C5FF]'
                        }`}
                        title={isEnabled ? '渠道已启用' : '渠道已禁用'}
                      />
                      <span>{p.name}</span>
                      <span className="tab-model-count">({p.models.length})</span>
                    </button>
                  );
                })
              )}
            </div>

            {/* 选中 Provider 的详细配置与模型列表 */}
            {currentProvider ? (
              <div className="provider-detail-content">
                {/* 渠道启用/禁用单按钮控制栏 + 所属文件夹选择 */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <button
                    type="button"
                    onClick={() => handleToggleProviderEnabled(currentProvider.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors border ${
                      currentProvider.enabled !== false
                        ? 'bg-[#B9FC01] border-[#080F35]/25 text-[#080F35] hover:bg-[#B9FC01]'
                        : 'bg-slate-100 border-slate-300 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {currentProvider.enabled !== false ? (
                      <Power size={13} />
                    ) : (
                      <PowerOff size={13} />
                    )}
                    <span>
                      {currentProvider.enabled !== false ? '渠道已启用（点击禁用）' : '渠道已禁用（点击启用）'}
                    </span>
                  </button>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500 inline-flex items-center gap-1">
                      <Folder size={13} />
                      所属文件夹：
                    </span>
                    <select
                      value={
                        currentProvider.groupId && groupNameMap.has(currentProvider.groupId)
                          ? currentProvider.groupId
                          : ''
                      }
                      onChange={(e) =>
                        handleChangeProviderGroup(currentProvider.id, e.target.value)
                      }
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 focus:outline-none focus:border-slate-400"
                    >
                      <option value="">未归档</option>
                      {groupsList.map((grp) => (
                        <option key={grp.id} value={grp.id}>
                          📁 {grp.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Provider 基本设置：名称、BaseURL、API Key */}
                <div className="provider-basic-form">
                  <div className="form-grid-3">
                    <div className="settings-field">
                      <label>提供商显示名称</label>
                      <input
                        type="text"
                        value={currentProvider.name}
                        onChange={(e) => updateCurrentProvider('name', e.target.value)}
                        placeholder="例如：腾讯混元、DeepSeek"
                      />
                    </div>
                    <div className="settings-field">
                      <label>Base URL 接口地址</label>
                      <input
                        type="url"
                        value={currentProvider.baseURL}
                        onChange={(e) => updateCurrentProvider('baseURL', e.target.value)}
                        placeholder="http://127.0.0.1:8000/v1 或 https://api.xxx.com/v1"
                      />
                    </div>
                    <div className="settings-field">
                      <label>API Key / 鉴权令牌</label>
                      <div className="key-input-wrap">
                        <input
                          type={visibleKeys[currentProvider.id] ? 'text' : 'password'}
                          value={currentProvider.apiKey}
                          onChange={(e) => updateCurrentProvider('apiKey', e.target.value)}
                          placeholder="sk-..."
                        />
                        <button
                          type="button"
                          className="key-toggle-btn"
                          onClick={() => toggleKeyVisibility(currentProvider.id)}
                          title={visibleKeys[currentProvider.id] ? '隐藏' : '显示'}
                        >
                          {visibleKeys[currentProvider.id] ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 连通性测试与危险操作条 */}
                  <div className="provider-action-bar">
                    <div className="action-bar-left">
                      <button
                        type="button"
                        className="settings-secondary test-btn"
                        onClick={() => void testCurrentProvider()}
                        disabled={testing || !currentProvider.baseURL}
                      >
                        {testing ? (
                          <LoaderCircle size={14} className="settings-spin" />
                        ) : (
                          <Zap size={14} />
                        )}
                        <span>{testing ? '正在测试连接…' : '测试此端点连通性'}</span>
                      </button>

                      {testResult && (
                        <span
                          className={`test-result-pill ${
                            testResult.reachable ? 'success' : 'error'
                          }`}
                        >
                          {testResult.reachable ? (
                            <Check size={12} />
                          ) : (
                            <AlertCircle size={12} />
                          )}
                          <span>
                            {testResult.message} ({testResult.latencyMs}ms)
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="action-bar-right">
                      <button
                        type="button"
                        className="danger-btn-text"
                        onClick={handleDeleteCurrentProvider}
                      >
                        <Trash2 size={13} />
                        <span>删除此 Provider</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* 选中的 Provider 下的模型列表 */}
                <div className="models-sublist-section">
                  <div className="models-sublist-header">
                    <div>
                      <h4>已挂载模型列表 ({currentProvider.models.length})</h4>
                      <p>在此 Provider 下添加、修改模型 ID、上下文窗口与工具调用能力</p>
                    </div>
                    <div className="models-header-buttons">
                      <button
                        type="button"
                        className="settings-primary add-model-btn"
                        onClick={openAddModelModal}
                      >
                        <Plus size={14} />
                        <span>添加新模型</span>
                      </button>
                    </div>
                  </div>

                  {currentProvider.models.length === 0 ? (
                    <div className="models-empty-state">
                      <p>当前 Provider 下暂未配置任何模型，请点击右上角「添加新模型」。</p>
                    </div>
                  ) : (
                    <div className="models-table-wrap">
                      <table className="models-table">
                        <thead>
                          <tr>
                            <th>状态</th>
                            <th>模型类型</th>
                            <th>模型 ID</th>
                            <th>展示名称</th>
                            <th>核心参数</th>
                            <th>可用性回显</th>
                            <th className="action-th">操作</th>
                          </tr>
                        </thead>
                        <tbody>
                          {currentProvider.models.map((model) => {
                            const modelEnabled = model.enabled !== false && currentProvider.enabled !== false;
                            const mType: ModelType = model.modelType || 'chat';
                            const typeMeta = MODEL_TYPE_META[mType];
                            const testKey = `${currentProvider.id}/${model.id}`;
                            const isTestingModel = !!testingModelKeys[testKey];
                            const modelRes = modelTestResults[testKey];
                            return (
                            <tr key={model.id} className={!modelEnabled ? 'opacity-60' : ''}>
                              <td>
                                <button
                                  type="button"
                                  onClick={() => handleToggleModelEnabled(model.id)}
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium cursor-pointer border transition-colors whitespace-nowrap ${
                                    model.enabled !== false
                                      ? 'bg-[#B9FC01] border-[#080F35]/25 text-[#080F35] hover:bg-[#B9FC01]'
                                      : 'bg-slate-100 border-slate-200 text-slate-500 hover:bg-slate-200'
                                  }`}
                                  title={model.enabled !== false ? '点击禁用此模型' : '点击启用此模型'}
                                >
                                  {model.enabled !== false ? '已启用' : '已禁用'}
                                </button>
                              </td>
                              <td>
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-medium border whitespace-nowrap ${typeMeta.badgeClass}`}
                                >
                                  {typeMeta.label}
                                </span>
                              </td>
                              <td className="font-mono model-id-td">
                                <strong>{model.id}</strong>
                                {data.defaultModel === `${currentProvider.id}/${model.id}` && (
                                  <span className="active-model-pill">当前默认</span>
                                )}
                              </td>
                              <td>{model.name}</td>
                              <td className="text-xs text-slate-600 whitespace-nowrap">
                                {mType === 'chat' && (
                                  <span>
                                    {model.context ? `${Math.round(model.context / 1024)}K` : '-'} /{' '}
                                    {model.output ? `${model.output.toLocaleString()}` : '-'}
                                    {model.toolCall ? ' · 工具' : ''}
                                    {model.reasoning ? ' · 思考' : ''}
                                  </span>
                                )}
                                {mType === 'image' && (
                                  <span>
                                    {model.extraParams?.steps ? `${model.extraParams.steps}步` : '默认步数'}
                                    {model.extraParams?.cfgScale !== undefined
                                      ? ` · cfg=${model.extraParams.cfgScale}`
                                      : ''}
                                    {model.extraParams?.size ? ` · ${model.extraParams.size}` : ''}
                                  </span>
                                )}
                                {mType === 'video' && (
                                  <span>
                                    {model.extraParams?.submitFormat === 'multipart' ? 'multipart' : 'JSON'}
                                    {model.extraParams?.steps ? ` · ${model.extraParams.steps}步` : ''}
                                    {model.extraParams?.flowShift !== undefined
                                      ? ` · flow=${model.extraParams.flowShift}`
                                      : ''}
                                  </span>
                                )}
                                {mType === 'embedding' && (
                                  <span>
                                    {model.extraParams?.subType === 'rerank' ? 'Rerank' : 'Embedding'}
                                    {model.extraParams?.dimensions
                                      ? ` · ${model.extraParams.dimensions}维`
                                      : ''}
                                  </span>
                                )}
                              </td>
                              <td>
                                <div className="flex flex-col items-start gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void testSingleModel(model)}
                                    disabled={isTestingModel || !currentProvider.baseURL}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] hover:border-[#0131CD] text-[#080F35] text-[11px] font-medium cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                                    title="向该模型发送测试请求并回显响应"
                                  >
                                    {isTestingModel ? (
                                      <LoaderCircle size={12} className="settings-spin text-[#0131CD] shrink-0" />
                                    ) : (
                                      <Zap size={12} className="text-[#0131CD] shrink-0" />
                                    )}
                                    <span>{isTestingModel ? '测试中...' : '回显测试'}</span>
                                  </button>
                                  {modelRes && (
                                    <span
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] max-w-[140px] ${
                                        modelRes.reachable
                                          ? 'bg-[#B9FC01] text-[#080F35] border border-[#080F35]/20'
                                          : 'bg-[#080F35] text-white border border-[#080F35]'
                                      }`}
                                      title={
                                        modelRes.reachable
                                          ? `${modelRes.message} · 回显内容: ${modelRes.echo || 'OK'}`
                                          : modelRes.message
                                      }
                                    >
                                      {modelRes.reachable ? (
                                        <>
                                          <Check size={11} className="shrink-0" />
                                          <span className="truncate">
                                            {modelRes.latencyMs}ms · {modelRes.echo || 'OK'}
                                          </span>
                                        </>
                                      ) : (
                                        <>
                                          <AlertCircle size={11} className="shrink-0" />
                                          <span className="truncate">{modelRes.message}</span>
                                        </>
                                      )}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="action-td">
                                <button
                                  type="button"
                                  className="table-action-icon-btn"
                                  onClick={() => openEditModelModal(model)}
                                  title="修改模型配置"
                                >
                                  <Edit2 size={14} />
                                </button>
                                <button
                                  type="button"
                                  className="table-action-icon-btn danger"
                                  onClick={() => handleDeleteModel(model.id, model.name)}
                                  title="删除模型"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          );})}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </>
      ) : null}

      {/* 4. 添加/编辑模型弹窗 */}
      {modelModalOpen && (
        <div
          className="settings-modal-backdrop"
          onMouseDown={(e) => {
            backdropMouseDownRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (backdropMouseDownRef.current && e.target === e.currentTarget) {
              setModelModalOpen(false);
            }
            backdropMouseDownRef.current = false;
          }}
        >
          <div
            className="settings-modal-content"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="settings-modal-header">
              <h3>{isEditingModel ? '修改模型参数' : '添加新模型至 OpenCode'}</h3>
              <p>
                当前所属 Provider：<strong>{currentProvider?.name}</strong>
              </p>
            </div>
            <form onSubmit={handleSaveModel}>
              {/* 模型类型选择器 */}
              <div className="settings-field">
                <label>模型类型 (Model Type)</label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  {(Object.keys(MODEL_TYPE_META) as ModelType[]).map((typeKey) => {
                    const meta = MODEL_TYPE_META[typeKey];
                    const active = modelDraft.modelType === typeKey;
                    return (
                      <button
                        key={typeKey}
                        type="button"
                        onClick={() =>
                          setModelDraft((prev) => ({
                            ...prev,
                            modelType: typeKey,
                            extraParams:
                              typeKey === 'video'
                                ? {
                                    endpointPath: prev.extraParams.endpointPath || '/videos/sync',
                                    submitFormat: prev.extraParams.submitFormat || 'multipart',
                                    steps: prev.extraParams.steps ?? 5,
                                    flowShift: prev.extraParams.flowShift ?? 6,
                                    audioFlowShift: prev.extraParams.audioFlowShift ?? 3.0,
                                  }
                                : typeKey === 'image'
                                ? {
                                    endpointPath: prev.extraParams.endpointPath || '/images/generations',
                                    steps: prev.extraParams.steps ?? 8,
                                    cfgScale: prev.extraParams.cfgScale ?? 1.0,
                                    size: prev.extraParams.size || '1024x1024',
                                  }
                                : typeKey === 'embedding'
                                ? {
                                    subType: prev.extraParams.subType || 'embedding',
                                    dimensions: prev.extraParams.dimensions ?? 1024,
                                  }
                                : prev.extraParams,
                          }))
                        }
                        className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                            : 'border-slate-200 bg-slate-50/70 hover:bg-white text-slate-700'
                        }`}
                      >
                        <div className="text-xs font-semibold">{meta.label}</div>
                        <div
                          className={`text-[10px] mt-0.5 leading-snug ${
                            active ? 'text-slate-300' : 'text-slate-400'
                          }`}
                        >
                          {meta.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="settings-field">
                <label>模型标识 (Model ID)</label>
                <input
                  type="text"
                  required
                  placeholder={
                    modelDraft.modelType === 'video'
                      ? '例如：/data1/models/MiniMax-H3/FL2VA'
                      : modelDraft.modelType === 'image'
                      ? '例如：qwen-image-2.1-turbo'
                      : modelDraft.modelType === 'embedding'
                      ? '例如：Qwen3-VL-Embedding-8B'
                      : '例如：minimax-m3.1-flash, deepseek-chat'
                  }
                  value={modelDraft.id}
                  onChange={(e) => setModelDraft({ ...modelDraft, id: e.target.value })}
                />
                <p>请求模型接口时使用的精确标识名。</p>
              </div>

              <div className="settings-field">
                <label>显示名称 (Display Name)</label>
                <input
                  type="text"
                  placeholder="例如：MiniMax-H3 FL2VA (视频)"
                  value={modelDraft.name}
                  onChange={(e) => setModelDraft({ ...modelDraft, name: e.target.value })}
                />
              </div>

              {/* 1. 对话 / 多模态文本模型专属参数 */}
              {modelDraft.modelType === 'chat' && (
                <>
                  <div className="settings-modal-row">
                    <div className="settings-field flex-1">
                      <label>上下文长度 (Context Tokens)</label>
                      <input
                        type="number"
                        min="1024"
                        step="1024"
                        value={modelDraft.context}
                        onChange={(e) =>
                          setModelDraft({ ...modelDraft, context: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div className="settings-field flex-1">
                      <label>最大输出长度 (Output Tokens)</label>
                      <input
                        type="number"
                        min="256"
                        step="256"
                        value={modelDraft.output}
                        onChange={(e) =>
                          setModelDraft({ ...modelDraft, output: Number(e.target.value) })
                        }
                      />
                    </div>
                  </div>

                  <div className="settings-field">
                    <label>支持输入模态 (Input Modalities)</label>
                    <div className="flex items-center gap-3 mt-1">
                      {[
                        { id: 'text', label: '文本' },
                        { id: 'image', label: '图像' },
                        { id: 'audio', label: '音频' },
                      ].map((mod) => {
                        const checked = modelDraft.inputModalities.includes(mod.id);
                        return (
                          <label key={mod.id} className="!inline-flex items-center gap-1.5 text-xs cursor-pointer !mb-0 !font-normal text-slate-700">
                            <input
                              type="checkbox"
                              className="!w-3.5 !h-3.5"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? Array.from(new Set([...modelDraft.inputModalities, mod.id]))
                                  : modelDraft.inputModalities.filter((m) => m !== mod.id);
                                setModelDraft({ ...modelDraft, inputModalities: next });
                              }}
                            />
                            <span>{mod.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 mt-2">
                    <div className="settings-row-checkbox">
                      <label className="checkbox-label">
                        <input
                          type="checkbox"
                          checked={modelDraft.toolCall}
                          onChange={(e) => setModelDraft({ ...modelDraft, toolCall: e.target.checked })}
                        />
                        <span>支持工具调用 (Function / Tool Calling)</span>
                      </label>
                    </div>
                    <div className="settings-row-checkbox">
                      <label className="checkbox-label">
                        <input
                          type="checkbox"
                          checked={modelDraft.reasoning}
                          onChange={(e) => setModelDraft({ ...modelDraft, reasoning: e.target.checked })}
                        />
                        <span>支持深度思考推理 (Reasoning)</span>
                      </label>
                    </div>
                  </div>
                </>
              )}

              {/* 2. 图像生成 / 编辑模型专属参数 */}
              {modelDraft.modelType === 'image' && (
                <div className="space-y-3 mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="settings-field">
                    <label>接口路径 (Endpoint Path)</label>
                    <input
                      type="text"
                      placeholder="/images/generations 或 /chat/completions"
                      value={modelDraft.extraParams.endpointPath || '/images/generations'}
                      onChange={(e) =>
                        setModelDraft({
                          ...modelDraft,
                          extraParams: { ...modelDraft.extraParams, endpointPath: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="settings-field">
                      <label>默认步数 (Steps)</label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={modelDraft.extraParams.steps ?? 8}
                        onChange={(e) =>
                          setModelDraft({
                            ...modelDraft,
                            extraParams: { ...modelDraft.extraParams, steps: Number(e.target.value) },
                          })
                        }
                      />
                    </div>
                    <div className="settings-field">
                      <label>引导系数 (CFG)</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={modelDraft.extraParams.cfgScale ?? 1.0}
                        onChange={(e) =>
                          setModelDraft({
                            ...modelDraft,
                            extraParams: { ...modelDraft.extraParams, cfgScale: Number(e.target.value) },
                          })
                        }
                      />
                    </div>
                    <div className="settings-field">
                      <label>默认尺寸 (Size)</label>
                      <input
                        type="text"
                        placeholder="1024x1024"
                        value={modelDraft.extraParams.size || '1024x1024'}
                        onChange={(e) =>
                          setModelDraft({
                            ...modelDraft,
                            extraParams: { ...modelDraft.extraParams, size: e.target.value },
                          })
                        }
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 3. 视频 / 音频生成模型专属参数 */}
              {modelDraft.modelType === 'video' && (
                <div className="space-y-3 mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="settings-field">
                      <label>接口路径 (Endpoint Path)</label>
                      <input
                        type="text"
                        placeholder="/videos/sync"
                        value={modelDraft.extraParams.endpointPath || '/videos/sync'}
                        onChange={(e) =>
                          setModelDraft({
                            ...modelDraft,
                            extraParams: { ...modelDraft.extraParams, endpointPath: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div className="settings-field">
                      <label>请求提交格式</label>
                      <select
                        value={modelDraft.extraParams.submitFormat || 'multipart'}
                        onChange={(e) =>
                          setModelDraft({
                            ...modelDraft,
                            extraParams: {
                              ...modelDraft.extraParams,
                              submitFormat: e.target.value as 'json' | 'multipart',
                            },
                          })
                        }
                        className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                      >
                        <option value="multipart">multipart/form-data 表单</option>
                        <option value="json">application/json</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="settings-field">
                      <label>推理步数 (Steps)</label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={modelDraft.extraParams.steps ?? 5}
                        onChange={(e) =>
                          setModelDraft({
                            ...modelDraft,
                            extraParams: { ...modelDraft.extraParams, steps: Number(e.target.value) },
                          })
                        }
                      />
                    </div>
                    <div className="settings-field">
                      <label>flow_shift</label>
                      <input
                        type="number"
                        step="0.5"
                        value={modelDraft.extraParams.flowShift ?? 6}
                        onChange={(e) =>
                          setModelDraft({
                            ...modelDraft,
                            extraParams: { ...modelDraft.extraParams, flowShift: Number(e.target.value) },
                          })
                        }
                      />
                    </div>
                    <div className="settings-field">
                      <label>audio_flow_shift</label>
                      <input
                        type="number"
                        step="0.5"
                        value={modelDraft.extraParams.audioFlowShift ?? 3.0}
                        onChange={(e) =>
                          setModelDraft({
                            ...modelDraft,
                            extraParams: {
                              ...modelDraft.extraParams,
                              audioFlowShift: Number(e.target.value),
                            },
                          })
                        }
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 4. 向量嵌入 / 重排模型专属参数 */}
              {modelDraft.modelType === 'embedding' && (
                <div className="space-y-3 mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="settings-field">
                      <label>子类型</label>
                      <select
                        value={modelDraft.extraParams.subType || 'embedding'}
                        onChange={(e) =>
                          setModelDraft({
                            ...modelDraft,
                            extraParams: {
                              ...modelDraft.extraParams,
                              subType: e.target.value as 'embedding' | 'rerank',
                            },
                          })
                        }
                        className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                      >
                        <option value="embedding">Embedding 向量</option>
                        <option value="rerank">Rerank 重排</option>
                      </select>
                    </div>
                    <div className="settings-field">
                      <label>向量维度</label>
                      <input
                        type="number"
                        min="64"
                        step="64"
                        value={modelDraft.extraParams.dimensions ?? 1024}
                        onChange={(e) =>
                          setModelDraft({
                            ...modelDraft,
                            extraParams: {
                              ...modelDraft.extraParams,
                              dimensions: Number(e.target.value),
                            },
                          })
                        }
                      />
                    </div>
                    <div className="settings-field">
                      <label>最大上下文</label>
                      <input
                        type="number"
                        min="512"
                        step="512"
                        value={modelDraft.context}
                        onChange={(e) =>
                          setModelDraft({ ...modelDraft, context: Number(e.target.value) })
                        }
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="settings-field">
                <label>所属文件夹（可选）</label>
                <select
                  value={newProviderDraft.groupId}
                  onChange={(e) =>
                    setNewProviderDraft({ ...newProviderDraft, groupId: e.target.value })
                  }
                >
                  <option value="">未归档</option>
                  {groupsList.map((grp) => (
                    <option key={grp.id} value={grp.id}>
                      📁 {grp.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="settings-modal-actions">
                <button
                  type="button"
                  className="settings-secondary"
                  onClick={() => setModelModalOpen(false)}
                >
                  取消
                </button>
                <button type="submit" className="settings-primary">
                  {isEditingModel ? '保存修改' : '确认添加'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. 新建 Provider 弹窗 */}
      {providerModalOpen && (
        <div
          className="settings-modal-backdrop"
          onMouseDown={(e) => {
            backdropMouseDownRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (backdropMouseDownRef.current && e.target === e.currentTarget) {
              setProviderModalOpen(false);
            }
            backdropMouseDownRef.current = false;
          }}
        >
          <div
            className="settings-modal-content"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="settings-modal-header">
              <h3>新建 OpenCode 模型提供商 (Provider)</h3>
              <p>快速接入腾讯混元服务、Ollama 本地引擎或自建 OpenAI 兼容服务</p>
            </div>
            <form onSubmit={handleCreateProvider}>
              <div className="settings-field">
                <label>从预设模板快速填充</label>
                <select
                  value={newProviderDraft.presetSelect}
                  onChange={(e) => {
                    const sel = e.target.value;
                    const matched = data?.presets.find((p) => p.id === sel);
                    setNewProviderDraft({
                      ...newProviderDraft,
                      presetSelect: sel,
                      id: sel,
                      name: matched?.name || sel,
                      baseURL: matched?.defaultBaseURL || ''
                    });
                  }}
                >
                  {data?.presets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                  <option value="CustomLocal">自定义本地服务 / 局域网端点</option>
                </select>
              </div>

              <div className="settings-modal-row">
                <div className="settings-field flex-1">
                  <label>Provider 唯一标识 (ID)</label>
                  <input
                    type="text"
                    required
                    placeholder="例如：Hunyuan、LocalModel"
                    value={newProviderDraft.id}
                    onChange={(e) =>
                      setNewProviderDraft({ ...newProviderDraft, id: e.target.value })
                    }
                  />
                </div>
                <div className="settings-field flex-1">
                  <label>显示名称</label>
                  <input
                    type="text"
                    placeholder="例如：腾讯混元"
                    value={newProviderDraft.name}
                    onChange={(e) =>
                      setNewProviderDraft({ ...newProviderDraft, name: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="settings-field">
                <label>Base URL 地址</label>
                <input
                  type="url"
                  required
                  placeholder="http://127.0.0.1:8000/v1 或 https://api.xxx.com/v1"
                  value={newProviderDraft.baseURL}
                  onChange={(e) =>
                    setNewProviderDraft({ ...newProviderDraft, baseURL: e.target.value })
                  }
                />
              </div>

              <div className="settings-field">
                <label>API Key / 鉴权令牌（本地若无鉴权可填 test-key）</label>
                <input
                  type="text"
                  placeholder="sk-..."
                  value={newProviderDraft.apiKey}
                  onChange={(e) =>
                    setNewProviderDraft({ ...newProviderDraft, apiKey: e.target.value })
                  }
                />
              </div>

              <div className="settings-field">
                <label>所属文件夹（可选）</label>
                <select
                  value={newProviderDraft.groupId}
                  onChange={(e) =>
                    setNewProviderDraft({ ...newProviderDraft, groupId: e.target.value })
                  }
                >
                  <option value="">未归档</option>
                  {groupsList.map((grp) => (
                    <option key={grp.id} value={grp.id}>
                      📁 {grp.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="settings-modal-actions">
                <button
                  type="button"
                  className="settings-secondary"
                  onClick={() => setProviderModalOpen(false)}
                >
                  取消
                </button>
                <button type="submit" className="settings-primary">
                  创建并注入预置模型
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* 6. 新建 / 重命名供应商文件夹弹窗 */}
      {groupModalOpen && (
        <div
          className="settings-modal-backdrop"
          onMouseDown={(e) => {
            backdropMouseDownRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (backdropMouseDownRef.current && e.target === e.currentTarget) {
              setGroupModalOpen(false);
            }
            backdropMouseDownRef.current = false;
          }}
        >
          <div
            className="settings-modal-content"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="settings-modal-header">
              <h3>{editingGroupId ? '重命名供应商文件夹' : '新建供应商文件夹'}</h3>
              <p>用于将不同机房、云平台或用途的供应商归类存放</p>
            </div>
            <form onSubmit={handleSaveGroup}>
              <div className="settings-field">
                <label>文件夹名称</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="例如：天翼云、成都机房、官方云端"
                  value={groupNameDraft}
                  onChange={(e) => setGroupNameDraft(e.target.value)}
                />
              </div>
              <div className="settings-modal-actions">
                <button
                  type="button"
                  className="settings-secondary"
                  onClick={() => setGroupModalOpen(false)}
                >
                  取消
                </button>
                <button type="submit" className="settings-primary">
                  {editingGroupId ? '保存名称' : '确认创建'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
