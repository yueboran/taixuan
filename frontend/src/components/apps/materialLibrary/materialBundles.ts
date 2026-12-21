/**
 * 万宝阁 · 资源包（跨页面资产聚合打包）数据模型与跨页面数据源拉取服务
 * 支持将万宝阁资源、AI导航工具、太玄手记文档、万象归枢 GitHub 收藏以及自定义条目打包管理。
 */

import { readGithubFavorites } from '../../../utils/githubCache';
import {
  fetchKnowledgeBasesFromDisk,
  fetchVaultFromDisk,
} from '../../../services/taixuanStorageService';
import {
  DEFAULT_KNOWLEDGE_BASES,
  KB_LIST_STORAGE_KEY,
  type KnowledgeBase,
  type KnowledgeDocEntry,
} from '../../../hooks/useKnowledgeBase';
import { AI_TOOLS_DATA } from '../../../data/aiToolsData';

export type BundleSourceType = 'material' | 'ai-tool' | 'note' | 'github' | 'custom';

export interface BundleResourceRef {
  id: string;
  sourceType: BundleSourceType;
  sourceLabel: string;
  assetType: string;
  title: string;
  summary: string;
  url?: string;
  tags: string[];
  meta?: string;
  addedAt: string;
}

export interface ResourceBundle {
  id: string;
  name: string;
  description: string;
  category?: string;
  accentColor: string;
  tags: string[];
  items: BundleResourceRef[];
  createdAt: string;
  updatedAt: string;
}

export const BUNDLES_STORAGE_KEY = 'taixuan-material-bundles-v1';
export const BUNDLE_CATEGORIES_STORAGE_KEY = 'taixuan-material-bundle-categories-v1';
export const DEFAULT_BUNDLE_CATEGORIES: string[] = ['书籍', '图片', '文档', '开发代码', '综合实战'];

export function loadBundleCategoriesFromStorage(): string[] {
  try {
    const raw = localStorage.getItem(BUNDLE_CATEGORIES_STORAGE_KEY);
    if (!raw) return [...DEFAULT_BUNDLE_CATEGORIES];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return Array.from(new Set(parsed.map((v) => String(v || '').trim()).filter(Boolean)));
    }
  } catch {
    // 忽略损坏缓存
  }
  return [...DEFAULT_BUNDLE_CATEGORIES];
}

export function saveBundleCategoriesToStorage(categories: string[]) {
  try {
    localStorage.setItem(BUNDLE_CATEGORIES_STORAGE_KEY, JSON.stringify(categories));
  } catch {
    // 忽略存储空间限制
  }
}

// 默认示例资源包，便于开箱即用体验
export const INITIAL_BUNDLES: ResourceBundle[] = [
  {
    id: 'bundle-ai-fullstack',
    name: 'AI 智能体研发实战包',
    description: '汇聚常用大模型框架、核心架构书籍与高星开源项目，支持跨页面自由扩充。',
    category: '综合实战',
    accentColor: '#0131CD',
    tags: ['AI Agent', '全栈开发'],
    items: [
      {
        id: 'material:res-dev-1',
        sourceType: 'material',
        sourceLabel: '万宝阁',
        assetType: 'Skill',
        title: 'LangChain / LangGraph - 智能体核心编排框架',
        summary: '构建有状态、多角色协同的大语言模型与 AI 智能体应用事实标准。',
        url: 'https://github.com/langchain-ai/langgraph',
        tags: ['Python', 'AI Agent'],
        meta: 'Stars 78.4k',
        addedAt: '2026-12-14',
      },
      {
        id: 'material:res-book-1',
        sourceType: 'material',
        sourceLabel: '万宝阁',
        assetType: '书籍',
        title: '《凤凰架构：构建可靠的大型分布式系统》',
        summary: '全景解构现代分布式软件架构演进，全书开源免费在线阅读。',
        url: 'https://icyfenix.cn/',
        tags: ['系统架构', '分布式'],
        meta: '周志明 · 9.3 分',
        addedAt: '2026-12-14',
      },
    ],
    createdAt: '2026-12-14',
    updatedAt: '2026-12-14',
  },
];

/** 从 localStorage 读取资源包列表 */
export function loadBundlesFromStorage(): ResourceBundle[] {
  try {
    const raw = localStorage.getItem(BUNDLES_STORAGE_KEY);
    if (!raw) return INITIAL_BUNDLES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_BUNDLES;
  } catch {
    return INITIAL_BUNDLES;
  }
}

/** 将资源包列表持久化到 localStorage */
export function saveBundlesToStorage(bundles: ResourceBundle[]) {
  try {
    localStorage.setItem(BUNDLES_STORAGE_KEY, JSON.stringify(bundles));
  } catch {
    // 忽略配额限制或隐私模式异常
  }
}

/** 将富文本/Markdown 内容清洗为纯文本摘要 */
function stripRichText(raw: string): string {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*`~\[\]()!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 110);
}

/** 根据万宝阁条目推断实际资产分类标签 */
function inferMaterialAssetType(category: string, tags: string[], title: string): string {
  if (category === 'book') return '书籍';
  if (category === 'image') return '图片';
  const joined = `${title} ${tags.join(' ')}`.toLowerCase();
  if (joined.includes('3d')) return '3D模型';
  if (joined.includes('video') || joined.includes('视频')) return '视频';
  if (joined.includes('prompt') || joined.includes('提示词')) return '提示词';
  if (joined.includes('agent') || joined.includes('skill')) return 'Skill';
  return category === 'dev' ? '开发资源' : '网站';
}

export interface MaterialLikeItem {
  id: string;
  category: string;
  title: string;
  desc: string;
  url?: string;
  author?: string;
  stars?: string;
  tags: string[];
}

/** 聚合太玄手记所有知识库文档 */
async function loadTaixuanNoteCandidates(): Promise<BundleResourceRef[]> {
  const kbMap = new Map<string, KnowledgeBase>();
  DEFAULT_KNOWLEDGE_BASES.forEach((kb) => kbMap.set(kb.id, kb));

  try {
    const rawKbs = localStorage.getItem(KB_LIST_STORAGE_KEY);
    if (rawKbs) {
      const parsed = JSON.parse(rawKbs);
      if (Array.isArray(parsed)) {
        parsed.forEach((kb: KnowledgeBase) => {
          if (kb?.id) kbMap.set(kb.id, kb);
        });
      }
    }
  } catch {
    // 忽略本地缓存解析失败
  }

  const diskKbs = await fetchKnowledgeBasesFromDisk();
  if (Array.isArray(diskKbs)) {
    diskKbs.forEach((kb) => {
      if (kb?.id) kbMap.set(kb.id, kb);
    });
  }

  const allKbs = Array.from(kbMap.values());
  const docResults: BundleResourceRef[] = [];
  const seenDocIds = new Set<string>();

  await Promise.all(
    allKbs.map(async (kb) => {
      const docMap = new Map<string, KnowledgeDocEntry>();

      // 先读取本地缓存
      try {
        const localRaw = localStorage.getItem(`starmap_kb_docs_${kb.id}`);
        if (localRaw) {
          const parsedDocs = JSON.parse(localRaw);
          if (Array.isArray(parsedDocs)) {
            parsedDocs.forEach((d: KnowledgeDocEntry) => {
              if (d?.id) docMap.set(d.id, d);
            });
          }
        }
      } catch {
        // 忽略
      }

      // 再合并磁盘最新数据
      const diskVault = await fetchVaultFromDisk(kb.id);
      if (diskVault && Array.isArray(diskVault.docs)) {
        diskVault.docs.forEach((d) => {
          if (!d?.id) return;
          const prev = docMap.get(d.id);
          if (!prev || (d.updatedAt || 0) >= (prev.updatedAt || 0)) {
            docMap.set(d.id, d);
          }
        });
      }

      docMap.forEach((doc) => {
        if (doc.isDeleted || seenDocIds.has(doc.id)) return;
        seenDocIds.add(doc.id);
        docResults.push({
          id: `note:${doc.id}`,
          sourceType: 'note',
          sourceLabel: '太玄手记',
          assetType: '文档',
          title: doc.title?.trim() || '未命名手记文档',
          summary: stripRichText(doc.content) || `所属知识库：${kb.name}`,
          url: '#knowledge',
          tags: Array.isArray(doc.tags) ? doc.tags : [],
          meta: `${kb.name} · ${doc.date || ''}`.replace(/\s·\s$/, ''),
          addedAt: new Date().toISOString().slice(0, 10),
        });
      });
    })
  );

  return docResults;
}

/** 聚合万象归枢 GitHub 收藏项目 */
async function loadGithubFavoriteCandidates(): Promise<BundleResourceRef[]> {
  const repoMap = new Map<string, any>();

  // 1. 从后端 API 读取实时收藏
  try {
    const items = await readGithubFavorites();
    items.forEach((item: any) => {
      const repoName = item?.name || item?.repo;
      if (repoName) repoMap.set(String(repoName).toLowerCase(), item);
    });
  } catch {
    // 服务未启动时降级读取本地历史收藏缓存
  }

  // 2. 合并本地缓存兜底
  try {
    const legacyRaw = localStorage.getItem('bailieluobu_github_favorites_v1');
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw);
      const list = Array.isArray(parsed) ? parsed : Object.values(parsed || {});
      list.forEach((item: any) => {
        const repoName = item?.name || item?.repo;
        if (repoName && !repoMap.has(String(repoName).toLowerCase())) {
          repoMap.set(String(repoName).toLowerCase(), item);
        }
      });
    }
  } catch {
    // 忽略
  }

  const results: BundleResourceRef[] = [];
  repoMap.forEach((item) => {
    const repoName = String(item.name || item.repo || '未知仓库');
    const starsText = typeof item.stars === 'number' ? `Stars ${item.stars.toLocaleString()}` : undefined;
    results.push({
      id: `github:${repoName}`,
      sourceType: 'github',
      sourceLabel: 'GitHub收藏',
      assetType: '开源项目',
      title: repoName,
      summary: item.description || item.translatedDescription || '来自万象归枢 GitHub 收藏仓库',
      url: item.url || `https://github.com/${repoName}`,
      tags: Array.isArray(item.topics) && item.topics.length > 0 ? item.topics.slice(0, 4) : item.language ? [item.language] : ['GitHub'],
      meta: [item.language, starsText].filter(Boolean).join(' · '),
      addedAt: new Date().toISOString().slice(0, 10),
    });
  });

  return results;
}

/** 聚合全站可添加到资源包的候选资源（万宝阁 + AI导航 + 太玄手记 + GitHub收藏） */
export async function loadCrossPageCandidates(
  materialResources: MaterialLikeItem[]
): Promise<BundleResourceRef[]> {
  const today = new Date().toISOString().slice(0, 10);

  const materialRefs: BundleResourceRef[] = materialResources.map((r) => ({
    id: `material:${r.id}`,
    sourceType: 'material',
    sourceLabel: '万宝阁',
    assetType: inferMaterialAssetType(r.category, r.tags, r.title),
    title: r.title,
    summary: r.desc,
    url: r.url,
    tags: r.tags,
    meta: [r.author, r.stars ? `Stars ${r.stars}` : ''].filter(Boolean).join(' · '),
    addedAt: today,
  }));

  const aiToolRefs: BundleResourceRef[] = AI_TOOLS_DATA.map((tool) => ({
    id: `ai:${tool.id}`,
    sourceType: 'ai-tool',
    sourceLabel: 'AI导航',
    assetType: tool.category || 'AI工具',
    title: tool.name,
    summary: tool.description,
    url: tool.url,
    tags: tool.tags || [],
    meta: tool.stars ? `热度 ${tool.stars.toLocaleString()}` : undefined,
    addedAt: today,
  }));

  const [noteRefs, githubRefs] = await Promise.all([
    loadTaixuanNoteCandidates(),
    loadGithubFavoriteCandidates(),
  ]);

  return [...noteRefs, ...githubRefs, ...materialRefs, ...aiToolRefs];
}
