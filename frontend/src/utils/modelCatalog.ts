/**
 * 应用内模型场景控制与三级分类（一级分类 -> 二级分类 -> 模型）工具模块
 */

export interface ModelSceneDef {
  id: ModelSceneId;
  name: string;
  desc: string;
}

export type ModelSceneId =
  | 'chat'
  | 'html-studio'
  | 'html-button'
  | 'image-studio'
  | 'video-studio'
  | 'auto-review'
  | 'boss-company-analysis'
  | 'boss-analysis';

/** 应用内所有需要调用模型的地方 */
export const MODEL_SCENES: ModelSceneDef[] = [
  {
    id: 'boss-analysis',
    name: 'BOSS 职位分析',
    desc: '收藏与 AI 分析页的 OpenCode 模型',
  },
  {
    id: 'boss-company-analysis',
    name: 'BOSS 公司研判',
    desc: '公司研判页的 OpenCode 模型',
  },
  {
    id: 'chat',
    name: '智能对话 / 研报助手',
    desc: '全局智能对话侧栏、知识库与研报问数对话',
  },
  {
    id: 'html-studio',
    name: 'AI 可视化生成工作台',
    desc: '太玄手记等工作台内的 PPT 与可视化网页生成',
  },
  {
    id: 'html-button',
    name: '文档一键生成演示文稿',
    desc: '详情页顶部「AI 生成」弹窗工作流',
  },
  {
    id: 'image-studio',
    name: 'AI 图像工坊',
    desc: '图像生成与图像编辑任务面板',
  },
  {
    id: 'video-studio',
    name: 'AI 视频工坊',
    desc: '视频与音频生成任务面板',
  },
  {
    id: 'auto-review',
    name: '自媒体 AI 自动审批',
    desc: '自媒体内容自动审批与研判简报模型',
  },
];

export interface ModelGroupItem {
  id: string;
  name: string;
}

export interface ScenePolicy {
  enabled: boolean;
  allowedModels: string[];
  defaultModel?: string;
}

export type ScenePolicyMap = Record<string, ScenePolicy>;

export interface CatalogModelItem {
  id: string;
  name: string;
  variants?: string[];
  modelType?: string;
}

export interface CatalogProviderItem {
  id: string;
  name: string;
  groupId?: string;
  groupName?: string;
  default?: string;
  models: CatalogModelItem[];
}

export interface ModelHierarchyProvider {
  id: string;
  name: string;
  defaultModelId?: string;
  models: CatalogModelItem[];
}

export interface ModelHierarchyGroup {
  key: string;
  label: string;
  providers: ModelHierarchyProvider[];
}

/** 生成统一的模型唯一键：providerId::modelId */
export function makeModelKey(providerId: string, modelId: string): string {
  return `${providerId}::${modelId}`;
}

/**
 * 将提供商列表按「一级分类（文件夹） -> 二级分类（提供商） -> 模型」整理，
 * 并按场景白名单策略过滤允许出现的模型。
 */
export function buildModelHierarchy(params: {
  providers?: CatalogProviderItem[];
  groups?: ModelGroupItem[];
  scenePolicies?: ScenePolicyMap;
  sceneId?: ModelSceneId;
}): ModelHierarchyGroup[] {
  const { providers = [], groups = [], scenePolicies, sceneId } = params;
  const policy = sceneId && scenePolicies ? scenePolicies[sceneId] : undefined;
  const restrictByPolicy = Boolean(policy?.enabled);
  const allowedSet = restrictByPolicy ? new Set(policy?.allowedModels || []) : null;

  const groupOrderMap = new Map<string, number>();
  const groupNameMap = new Map<string, string>();
  groups.forEach((g, idx) => {
    groupOrderMap.set(g.id, idx);
    groupNameMap.set(g.id, g.name);
  });

  const buckets = new Map<
    string,
    { key: string; label: string; order: number; providers: ModelHierarchyProvider[] }
  >();

  for (const provider of providers) {
    const filteredModels = (provider.models || []).filter((m) => {
      if (!allowedSet) return true;
      return allowedSet.has(makeModelKey(provider.id, m.id));
    });
    if (filteredModels.length === 0) continue;

    const resolvedGroupName =
      provider.groupName || (provider.groupId ? groupNameMap.get(provider.groupId) : '') || '';
    const hasGroup = Boolean(provider.groupId && resolvedGroupName);
    const key = hasGroup ? provider.groupId! : '__ungrouped__';
    const label = hasGroup ? resolvedGroupName : '未归档';
    const order = hasGroup
      ? groupOrderMap.get(provider.groupId!) ?? Number.MAX_SAFE_INTEGER - 1
      : Number.MAX_SAFE_INTEGER;

    const providerEntry: ModelHierarchyProvider = {
      id: provider.id,
      name: provider.name || provider.id,
      defaultModelId: provider.default,
      models: filteredModels,
    };

    const existing = buckets.get(key);
    if (existing) {
      existing.providers.push(providerEntry);
    } else {
      buckets.set(key, { key, label, order, providers: [providerEntry] });
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label, 'zh-CN'))
    .map(({ key, label, providers: bucketProviders }) => ({
      key,
      label,
      providers: bucketProviders,
    }));
}

/** 在三级结构中查找指定模型，返回完整展示路径 */
export function findModelPath(
  hierarchy: ModelHierarchyGroup[],
  providerId: string,
  modelId: string
): { groupLabel: string; providerName: string; modelName: string; model?: CatalogModelItem } | null {
  for (const group of hierarchy) {
    for (const provider of group.providers) {
      if (provider.id !== providerId) continue;
      const model = provider.models.find((m) => m.id === modelId);
      if (model) {
        return {
          groupLabel: group.label,
          providerName: provider.name,
          modelName: model.name || model.id,
          model,
        };
      }
    }
  }
  return null;
}

/** 获取三级结构中的第一个默认可用模型 */
export function pickDefaultHierarchyModel(
  hierarchy: ModelHierarchyGroup[],
  preferredProviderId?: string
): { providerId: string; modelId: string } | null {
  if (preferredProviderId) {
    for (const group of hierarchy) {
      const target = group.providers.find((p) => p.id === preferredProviderId);
      if (target && target.models.length > 0) {
        const defaultM = target.models.find((m) => m.id === target.defaultModelId) || target.models[0];
        return { providerId: target.id, modelId: defaultM.id };
      }
    }
  }
  const firstGroup = hierarchy[0];
  const firstProvider = firstGroup?.providers[0];
  if (!firstProvider || firstProvider.models.length === 0) return null;
  const defaultM =
    firstProvider.models.find((m) => m.id === firstProvider.defaultModelId) || firstProvider.models[0];
  return { providerId: firstProvider.id, modelId: defaultM.id };
}
