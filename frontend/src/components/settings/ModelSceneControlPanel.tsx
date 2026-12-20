import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Cpu,
  Folder,
  LoaderCircle,
  RefreshCw,
  Save,
  Search,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  MODEL_SCENES,
  makeModelKey,
  type CatalogProviderItem,
  type ModelGroupItem,
  type ModelSceneId,
  type ScenePolicyMap,
  type ScenePolicy,
} from '../../utils/modelCatalog';

interface RawProvider {
  id: string;
  name: string;
  groupId?: string;
  enabled?: boolean;
  models: Array<{
    id: string;
    name: string;
    modelType?: string;
    enabled?: boolean;
  }>;
}

interface SettingsPayload {
  groups?: ModelGroupItem[];
  providers: RawProvider[];
  scenePolicies?: ScenePolicyMap;
}

const MODEL_TYPE_TAG: Record<string, string> = {
  chat: '对话',
  image: '图像',
  video: '视频',
  embedding: '向量',
};

/**
 * 场景模型控制面板：
 * 控制应用内每个调用模型的模块/页面允许出现哪些模型，
 * 并以「一级分类 -> 二级分类 -> 模型」三级结构直观管理。
 */
export const ModelSceneControlPanel: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [groups, setGroups] = useState<ModelGroupItem[]>([]);
  const [providers, setProviders] = useState<RawProvider[]>([]);
  const [policies, setPolicies] = useState<ScenePolicyMap>({});
  const [savedSnapshot, setSavedSnapshot] = useState('');
  const [activeSceneId, setActiveSceneId] = useState<ModelSceneId>('chat');
  const [search, setSearch] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/opencode-api/model-settings');
      if (!res.ok) throw new Error('读取模型配置失败');
      const json: SettingsPayload = await res.json();
      setGroups(Array.isArray(json.groups) ? json.groups : []);
      setProviders(Array.isArray(json.providers) ? json.providers : []);
      const loadedPolicies = json.scenePolicies || {};
      setPolicies(loadedPolicies);
      setSavedSnapshot(JSON.stringify(loadedPolicies));
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // 仅展示当前已启用的渠道和已启用的模型，并按一级分类 -> 二级分类 -> 模型整理
  const hierarchy = useMemo(() => {
    const groupOrder = new Map<string, number>();
    const groupNames = new Map<string, string>();
    groups.forEach((g, idx) => {
      groupOrder.set(g.id, idx);
      groupNames.set(g.id, g.name);
    });

    const q = search.trim().toLowerCase();
    const buckets = new Map<
      string,
      { key: string; label: string; order: number; providers: CatalogProviderItem[] }
    >();

    for (const p of providers) {
      if (p.enabled === false) continue;
      const enabledModels = (p.models || []).filter((m) => {
        if (m.enabled === false) return false;
        if (!q) return true;
        const gLabel = p.groupId ? groupNames.get(p.groupId) || '' : '';
        return `${gLabel} ${p.name} ${m.name} ${m.id}`.toLowerCase().includes(q);
      });
      if (enabledModels.length === 0) continue;

      const hasGroup = Boolean(p.groupId && groupNames.get(p.groupId));
      const key = hasGroup ? p.groupId! : '__ungrouped__';
      const label = hasGroup ? groupNames.get(p.groupId!)! : '未归档';
      const order = hasGroup
        ? groupOrder.get(p.groupId!) ?? Number.MAX_SAFE_INTEGER - 1
        : Number.MAX_SAFE_INTEGER;

      const item: CatalogProviderItem = {
        id: p.id,
        name: p.name || p.id,
        groupId: p.groupId,
        groupName: label,
        models: enabledModels.map((m) => ({
          id: m.id,
          name: m.name || m.id,
          modelType: m.modelType || 'chat',
        })),
      };

      const existing = buckets.get(key);
      if (existing) existing.providers.push(item);
      else buckets.set(key, { key, label, order, providers: [item] });
    }

    return Array.from(buckets.values()).sort(
      (a, b) => a.order - b.order || a.label.localeCompare(b.label, 'zh-CN')
    );
  }, [groups, providers, search]);

  const allEnabledModelKeys = useMemo(() => {
    const keys: string[] = [];
    for (const g of hierarchy) {
      for (const p of g.providers) {
        for (const m of p.models) {
          keys.push(makeModelKey(p.id, m.id));
        }
      }
    }
    return keys;
  }, [hierarchy]);

  const activeScene = MODEL_SCENES.find((s) => s.id === activeSceneId) || MODEL_SCENES[0];
  const currentPolicy: ScenePolicy = policies[activeSceneId] || { enabled: false, allowedModels: [] };
  const allowedSet = useMemo(
    () => new Set(currentPolicy.allowedModels || []),
    [currentPolicy.allowedModels]
  );
  const dirty = JSON.stringify(policies) !== savedSnapshot;

  const updateCurrentPolicy = (updater: (prev: ScenePolicy) => ScenePolicy) => {
    setNotice('');
    setPolicies((prev) => {
      const existing = prev[activeSceneId] || { enabled: false, allowedModels: [] };
      return {
        ...prev,
        [activeSceneId]: updater(existing),
      };
    });
  };

  const togglePolicyEnabled = () => {
    updateCurrentPolicy((prev) => {
      const nextEnabled = !prev.enabled;
      // 首次开启且尚无勾选时，默认全选当前可用模型，方便用户做减法
      const nextAllowed =
        nextEnabled && prev.allowedModels.length === 0 ? allEnabledModelKeys : prev.allowedModels;
      return { ...prev, enabled: nextEnabled, allowedModels: nextAllowed };
    });
  };

  const toggleKeysBatch = (keys: string[], shouldSelect: boolean) => {
    updateCurrentPolicy((prev) => {
      // 未启用白名单时（全部可用），先以全量可用模型作为基准集合，避免首次取消单个分类时清空全部勾选
      const baseKeys = prev.enabled ? prev.allowedModels : allEnabledModelKeys;
      const next = new Set(baseKeys);
      for (const k of keys) {
        if (shouldSelect) next.add(k);
        else next.delete(k);
      }
      return { ...prev, enabled: true, allowedModels: Array.from(next) };
    });
  };

  const handleSmartRecommend = () => {
    const targetType =
      activeSceneId === 'image-studio'
        ? 'image'
        : activeSceneId === 'video-studio'
        ? 'video'
        : 'chat';
    const matchedKeys: string[] = [];
    for (const g of hierarchy) {
      for (const p of g.providers) {
        for (const m of p.models) {
          if ((m.modelType || 'chat') === targetType) {
            matchedKeys.push(makeModelKey(p.id, m.id));
          }
        }
      }
    }
    updateCurrentPolicy(prev => ({ ...prev, enabled: true, allowedModels: matchedKeys }));
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/opencode-api/model-settings/scene-policies', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenePolicies: policies }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || '保存失败');
      const nextPolicies = json.scenePolicies || policies;
      setPolicies(nextPolicies);
      setSavedSnapshot(JSON.stringify(nextPolicies));
      setNotice('场景模型控制策略已保存并生效，各模块下次加载/刷新时生效。');
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-[#C9C5FF] p-10 flex items-center justify-center gap-2 text-xs text-[#080F35]/58">
        <LoaderCircle size={16} className="animate-spin text-[#0131CD]" />
        <span>正在加载场景模型控制配置...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 顶部说明与保存栏 */}
      <div className="bg-white rounded-2xl border border-[#C9C5FF] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#0131CD] text-white flex items-center justify-center shrink-0">
            <SlidersHorizontal size={16} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#080F35]">应用内场景模型可见性控制</h2>
            <p className="text-xs text-[#080F35]/58 mt-0.5">
              控制每个调用模型的模块允许出现哪些模型；全应用下拉框统一按「一级分类 → 二级分类 → 模型」层级展示。
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-xs font-medium text-[#080F35] cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>重新载入</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || !dirty}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0131CD] hover:bg-[#080F35] disabled:bg-[#E8EFFF] disabled:text-[#080F35]/45 disabled:border disabled:border-[#C9C5FF] text-white text-xs font-semibold cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            {saving ? <LoaderCircle size={13} className="animate-spin" /> : <Save size={13} />}
            <span>{saving ? '保存中...' : dirty ? '保存控制策略' : '已保存'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="px-4 py-2.5 rounded-xl bg-[#080F35] border border-[#080F35] text-xs text-white">
          {error}
        </div>
      )}
      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-[#B9FC01] border border-[#080F35]/25 text-xs text-[#080F35] flex items-center gap-1.5">
          <Check size={14} />
          <span>{notice}</span>
        </div>
      )}

      {/* 主体左右分栏：左侧场景列表 + 右侧三级分类勾选树 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 左侧：调用场景列表 */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-[#C9C5FF] p-3 space-y-1.5 self-start">
          <div className="px-2 py-1 text-[11px] font-semibold text-[#080F35]/45 uppercase tracking-wider">
            模型调用场景 ({MODEL_SCENES.length})
          </div>
          {MODEL_SCENES.map((scene) => {
            const p = policies[scene.id];
            const active = scene.id === activeSceneId;
            const restricted = Boolean(p?.enabled);
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => setActiveSceneId(scene.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#0131CD] text-white border-[#0131CD] shadow-xs'
                    : 'bg-white hover:bg-[#E8EFFF] text-[#080F35] border-[#E8EFFF]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold truncate">{scene.name}</span>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                      active
                        ? restricted
                          ? 'bg-[#B9FC01] text-[#080F35]'
                          : 'bg-white/20 text-white'
                        : restricted
                        ? 'bg-[#C9C5FF] text-[#080F35]'
                        : 'bg-[#E8EFFF] text-[#080F35]/72'
                    }`}
                  >
                    {restricted ? `白名单 · ${p?.allowedModels?.length || 0}` : '全部可用'}
                  </span>
                </div>
                <p
                  className={`text-[11px] mt-1 line-clamp-1 ${
                    active ? 'text-white/80' : 'text-[#080F35]/58'
                  }`}
                >
                  {scene.desc}
                </p>
              </button>
            );
          })}
        </div>

        {/* 右侧：当前场景的三级分类模型勾选树 */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#C9C5FF] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8EFFF]">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#080F35]">{activeScene.name}</h3>
                <span className="text-[11px] text-[#080F35]/45 font-mono">{activeScene.id}</span>
              </div>
              <p className="text-xs text-[#080F35]/58 mt-0.5">{activeScene.desc}</p>
            </div>

            <button
              type="button"
              onClick={togglePolicyEnabled}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                currentPolicy.enabled
                  ? 'bg-[#B9FC01] text-[#080F35] border-[#080F35]/25 hover:bg-[#B9FC01]'
                  : 'bg-[#E8EFFF] text-[#080F35]/72 border-[#C9C5FF] hover:bg-[#C9C5FF]/40'
              }`}
            >
              <ShieldCheck size={14} />
              <span>{currentPolicy.enabled ? '已启用白名单限制' : '未限制（显示全部模型）'}</span>
            </button>
          </div>

          {(activeScene.id==='boss-analysis' || activeScene.id==='boss-company-analysis') && <label className="block space-y-1 text-sm">
            <span>默认分析模型</span>
            <select className="block w-full rounded-lg border border-blue-200 p-2" value={currentPolicy.defaultModel ?? ''} onChange={event=>{
              const defaultModel=event.target.value;
              updateCurrentPolicy(prev=>({...prev,defaultModel:defaultModel || undefined}));
            }}>
              <option value="">自动选择 OpenCode 可用模型</option>
              {currentPolicy.defaultModel && !allEnabledModelKeys.includes(currentPolicy.defaultModel) &&
                <option value={currentPolicy.defaultModel}>当前配置不可用 · {currentPolicy.defaultModel}</option>}
              {allEnabledModelKeys.map(key=><option key={key} value={key} disabled={currentPolicy.enabled&&!allowedSet.has(key)}>{key.replace('::',' / ')}</option>)}
            </select>
          </label>}

          {/* 工具条：搜索 + 快捷批量操作 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#080F35]/45" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="筛选一级分类、二级分类或模型..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[#C9C5FF] bg-white text-[#080F35] placeholder:text-[#080F35]/45 focus:outline-none focus:border-2 focus:border-[#0131CD]"
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={handleSmartRecommend}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#C9C5FF] bg-[#E8EFFF] hover:bg-[#C9C5FF]/40 text-[#0131CD] text-[11px] font-medium cursor-pointer"
              >
                <Sparkles size={12} />
                <span>按场景类型推荐</span>
              </button>
              <button
                type="button"
                onClick={() => toggleKeysBatch(allEnabledModelKeys, true)}
                className="px-2.5 py-1.5 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35] text-[11px] font-medium cursor-pointer"
              >
                全选
              </button>
              <button
                type="button"
                onClick={() => toggleKeysBatch(allEnabledModelKeys, false)}
                className="px-2.5 py-1.5 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35] text-[11px] font-medium cursor-pointer"
              >
                清空
              </button>
            </div>
          </div>

          {/* 三级树：一级分类 -> 二级分类 -> 模型 */}
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {hierarchy.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#080F35]/45">
                暂无已启用的模型配置
              </div>
            ) : (
              hierarchy.map((group) => {
                const groupKeys = group.providers.flatMap((p) =>
                  p.models.map((m) => makeModelKey(p.id, m.id))
                );
                const selectedInGroup = currentPolicy.enabled
                  ? groupKeys.filter((k) => allowedSet.has(k)).length
                  : groupKeys.length;
                const allGroupSelected = groupKeys.length > 0 && selectedInGroup === groupKeys.length;
                const collapsed = Boolean(collapsedGroups[group.key]);

                return (
                  <div
                    key={group.key}
                    className="rounded-xl border border-[#C9C5FF] overflow-hidden"
                  >
                    {/* 一级分类头部 */}
                    <div className="px-3 py-2 bg-[#E8EFFF] border-b border-[#C9C5FF] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedGroups((prev) => ({ ...prev, [group.key]: !prev[group.key] }))
                        }
                        className="flex items-center gap-2 text-xs font-bold text-[#080F35] cursor-pointer"
                      >
                        {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                        <Folder size={14} className="text-[#0131CD]" />
                        <span>{group.label}</span>
                        <span className="text-[11px] font-normal text-[#080F35]/58">
                          ({selectedInGroup}/{groupKeys.length})
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleKeysBatch(groupKeys, !allGroupSelected)}
                        className="text-[11px] font-medium text-[#0131CD] hover:text-[#080F35] cursor-pointer"
                      >
                        {allGroupSelected ? '取消本分类' : '全选本分类'}
                      </button>
                    </div>

                    {/* 二级分类（Provider）与模型列表 */}
                    {!collapsed && (
                      <div className="divide-y divide-[#E8EFFF]">
                        {group.providers.map((provider) => {
                          const providerKeys = provider.models.map((m) =>
                            makeModelKey(provider.id, m.id)
                          );
                          const selectedInProvider = currentPolicy.enabled
                            ? providerKeys.filter((k) => allowedSet.has(k)).length
                            : providerKeys.length;
                          const allProviderSelected =
                            providerKeys.length > 0 && selectedInProvider === providerKeys.length;

                          return (
                            <div key={provider.id} className="p-3 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#080F35]">
                                  <Server size={13} className="text-[#0131CD]" />
                                  <span>{provider.name}</span>
                                  <span className="text-[11px] font-normal text-[#080F35]/45">
                                    ({selectedInProvider}/{providerKeys.length})
                                  </span>
                                </div>
                                {group.providers.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleKeysBatch(providerKeys, !allProviderSelected)
                                    }
                                    className="text-[11px] text-[#080F35]/58 hover:text-[#0131CD] cursor-pointer"
                                  >
                                    {allProviderSelected ? '取消本渠道' : '全选本渠道'}
                                  </button>
                                )}
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-4">
                                {provider.models.map((m) => {
                                  const key = makeModelKey(provider.id, m.id);
                                  const checked = currentPolicy.enabled ? allowedSet.has(key) : true;
                                  const typeLabel = MODEL_TYPE_TAG[m.modelType || 'chat'] || '对话';
                                  return (
                                    <label
                                      key={key}
                                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                                        checked
                                          ? 'bg-[#E8EFFF] border-[#C9C5FF] text-[#080F35]'
                                          : 'bg-white border-[#E8EFFF] text-[#080F35]/58 hover:bg-[#E8EFFF]/50'
                                      }`}
                                    >
                                      <span className="flex items-center gap-2 min-w-0">
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={() => {
                                            if (!currentPolicy.enabled) {
                                              // 未开启白名单时点击单个复选框：自动转为白名单并取消当前项
                                              toggleKeysBatch(
                                                allEnabledModelKeys.filter((k) => k !== key),
                                                true
                                              );
                                              return;
                                            }
                                            toggleKeysBatch([key], !checked);
                                          }}
                                          className="accent-[#0131CD] shrink-0"
                                        />
                                        <Cpu size={12} className="text-[#0131CD] shrink-0" />
                                        <span className="truncate" title={m.name}>
                                          {m.name}
                                        </span>
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded bg-white border border-[#C9C5FF] text-[10px] text-[#080F35]/72 shrink-0">
                                        {typeLabel}
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
