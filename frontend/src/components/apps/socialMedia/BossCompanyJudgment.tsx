import engineLabels from '../../../data/searxngEngineLabels.json';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  ExternalLink,
  Globe,
  LoaderCircle,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';

export type CompanyStatus = 'pending' | 'approved' | 'favorited' | 'ignored';

export interface CompanyWebSource {
  engine?: string;
  title: string;
  url: string;
  snippet?: string;
  query?: string;
}

export interface SavedCompanyResearch {
  aiAnalysis?: string;
  model?: string;
  webSources?: CompanyWebSource[];
  notes?: string;
  savedAt?: string;
}

export interface BossCompanyItem {
  id: string;
  name: string;
  fullName: string;
  companyUrl?: string;
  cities?: string[];
  companyInfo?: string[];
  companyAddresses?: string[];
  benefits?: string[];
  registration?: Record<string, string>;
  companyProfile?: {
    introduction?: string;
    products?: string[];
    benefits?: string[];
    workingHours?: string[];
    talentDevelopment?: string[];
    recruitment?: { total?: number; categories?: { name: string; count: number }[] };
  };
  status: CompanyStatus;
  savedResearch?: SavedCompanyResearch | null;
  firstSeenAt?: string;
  updatedAt?: string;
}

export type BossModelCatalog = {
  providers: { id: string; name: string; models: { id: string; name: string }[] }[];
  selected: { providerID: string; modelID: string } | null;
};

export interface CompanyJumpTarget {
  name: string;
  fullName?: string;
  companyUrl?: string;
  nonce: number;
}

interface BossCompanyJudgmentProps {
  active: boolean;
  bossRequest: (action: string, payload?: unknown, timeoutMs?: number) => Promise<any>;
  models: BossModelCatalog | null;
  modelError: string;
  onRefreshModels: () => void;
  targetCompany?: CompanyJumpTarget | null;
}

const COMPANY_STATUS_LABELS: Record<CompanyStatus, string> = {
  pending: '待研判',
  approved: '意向关注',
  favorited: '核心关注',
  ignored: '不感兴趣',
};

type FilterTab = 'all' | CompanyStatus | 'saved';

/** 公司研判独立工作台：基于抓取提取的纯公司数据（无职位信息），支持 AI 分析 + 联网搜索与按需勾选保存 */
export function BossCompanyJudgment({
  active,
  bossRequest,
  models,
  modelError,
  onRefreshModels,
  targetCompany,
}: BossCompanyJudgmentProps) {
  const [companies, setCompanies] = useState<BossCompanyItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [detailTab, setDetailTab] = useState<'profile' | 'research'>('profile');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');

  // 模型与联网研判控制
  const [modelKey, setModelKey] = useState('');
  const selectedModelKey = models?.providers?.some(provider =>
    provider.models?.some(model => `${provider.id}::${model.id}` === modelKey)
  ) ? modelKey : '';
  const [enableWebSearch, setEnableWebSearch] = useState(true);
  const [customFocus, setCustomFocus] = useState('');
  const [analyzingId, setAnalyzingId] = useState('');
  const [searchEngines,setSearchEngines]=useState<string[]>([]);
  const [searchMode,setSearchMode]=useState<'single'|'multi'>('multi');
  const [singleEngine,setSingleEngine]=useState('');
  const [singleLimit,setSingleLimit]=useState(10);
  const [configuredEngines,setConfiguredEngines]=useState<string[]>([]);
  const [searchLimit,setSearchLimit]=useState(10);
  const [searchConfigError,setSearchConfigError]=useState('');
  useEffect(()=>{
    if(!active)return;
    let cancelled=false;
    void (async()=>{
      try{
        setSearchConfigError('');
        const response=await fetch('/opencode-api/search-settings');
        if(!response.ok)throw Error('无法读取联网搜索设置');
        const config=await response.json();
        if(cancelled)return;
        setSearchLimit(config.resultLimit ?? 10);
        setSingleLimit(config.resultLimit ?? 10);
        const engines=[...new Set<string>(config.engines ?? [])];
        setConfiguredEngines(engines);
        setSearchEngines(engines.slice(0,16));
        setSingleEngine(engines[0] ?? '');
        setSearchMode(engines.length===1?'single':'multi');
      }catch(error){
        if(!cancelled)setSearchConfigError(error instanceof Error?error.message:'读取搜索设置失败');
      }
    })();
    return ()=>{cancelled=true;};
  },[active]);
  const activeEngines=searchMode==='single'?[singleEngine].filter(Boolean):searchEngines;
  const activeLimit=searchMode==='single'?singleLimit:searchLimit;
  const canSearch=activeEngines.length>=(searchMode==='single'?1:2) && Number.isInteger(activeLimit) && activeLimit>=1 && activeLimit<=100;
  const [searchingId, setSearchingId] = useState('');

  // 每个公司独立的「待决策草稿」（用户可决定是否保存以及保存哪些内容）
  const [drafts, setDrafts] = useState<
    Record<
      string,
      {
        analysis: string;
        model: string;
        webSources: CompanyWebSource[];
        searchWarning: string;
        notes: string;
        saveAnalysis: boolean;
        saveNotes: boolean;
        selectedUrls: Record<string, boolean>;
        nextStatus: '' | CompanyStatus;
      }
    >
  >({});
  const [savingId, setSavingId] = useState('');

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await bossRequest('companies');
      const list = Array.isArray(data?.companies) ? (data.companies as BossCompanyItem[]) : [];
      setCompanies(list);
      setSelectedId((prev) => (list.some((c) => c.id === prev) ? prev : list[0]?.id || ''));
    } catch (e) {
      setError(e instanceof Error ? e.message : '公司库加载失败');
    } finally {
      setLoading(false);
    }
  }, [bossRequest]);

  useEffect(() => {
    if (active) {
      void loadCompanies();
    }
  }, [active, loadCompanies]);

  // 响应从「信息抓取」或「收藏与 AI 分析」点击公司名称按钮跳转过来的定位请求
  useEffect(() => {
    if (!active || !targetCompany) return;
    const matchCompany = (list: BossCompanyItem[]) =>
      list.find(
        (c) =>
          (targetCompany.companyUrl && c.companyUrl && c.companyUrl === targetCompany.companyUrl) ||
          (targetCompany.fullName && c.fullName === targetCompany.fullName) ||
          (targetCompany.name && (c.name === targetCompany.name || c.fullName === targetCompany.name))
      );

    const matched = matchCompany(companies);
    if (matched) {
      setFilterTab('all');
      setQuery('');
      setSelectedId(matched.id);
      return;
    }

    if (!loading && !syncing && (targetCompany.name || targetCompany.companyUrl)) {
      let cancelled = false;
      void bossRequest('companies/sync', {})
        .then((res) => {
          if (cancelled) return;
          const list = Array.isArray(res?.companies) ? (res.companies as BossCompanyItem[]) : [];
          if (list.length) {
            setCompanies(list);
            const found = matchCompany(list);
            if (found) {
              setFilterTab('all');
              setQuery('');
              setSelectedId(found.id);
            }
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }
  }, [active, targetCompany, companies, loading, syncing, bossRequest]);

  const handleSyncFromJobs = async () => {
    setSyncing(true);
    setError('');
    setNotice('');
    try {
      const res = await bossRequest('companies/sync', {});
      const list = Array.isArray(res?.companies) ? (res.companies as BossCompanyItem[]) : [];
      setCompanies(list);
      setSelectedId((prev) => (list.some((c) => c.id === prev) ? prev : list[0]?.id || ''));
      setNotice(`已从采集记录提取公司：共 ${list.length} 家（新增 ${res?.added ?? 0} 家，更新 ${res?.updated ?? 0} 家）。`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '同步提取失败');
    } finally {
      setSyncing(false);
    }
  };

  const visibleCompanies = useMemo(() => {
    const q = query.trim().toLowerCase();
    return companies.filter((c) => {
      if (filterTab === 'saved' && !c.savedResearch) return false;
      if (filterTab !== 'all' && filterTab !== 'saved' && c.status !== filterTab) return false;
      if (!q) return true;
      const haystack = [
        c.name,
        c.fullName,
        ...(c.cities || []),
        ...(c.companyInfo || []),
        c.registration?.['经营范围'] || '',
        c.companyProfile?.introduction || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [companies, filterTab, query]);

  const selected = useMemo(
    () => visibleCompanies.find((c) => c.id === selectedId) ?? visibleCompanies[0] ?? null,
    [visibleCompanies, selectedId]
  );

  const currentDraft = selected ? drafts[selected.id] : undefined;

  const updateDraft = (
    companyId: string,
    patch: Partial<(typeof drafts)[string]>
  ) => {
    setDrafts((prev) => {
      const existing = prev[companyId] || {
        analysis: '',
        model: '',
        webSources: [],
        searchWarning: '',
        notes: '',
        saveAnalysis: true,
        saveNotes: true,
        selectedUrls: {},
        nextStatus: '',
      };
      return { ...prev, [companyId]: { ...existing, ...patch } };
    });
  };

  const handleReviewStatus = async (companyId: string, status: CompanyStatus) => {
    setError('');
    try {
      const updated = (await bossRequest('companies/review', { id: companyId, status })) as BossCompanyItem;
      setCompanies((prev) => prev.map((c) => (c.id === companyId ? updated : c)));
    } catch (e) {
      setError(e instanceof Error ? e.message : '状态更新失败');
    }
  };

  const handleRemoveCompany = async (companyId: string) => {
    if (!window.confirm('确认从公司库中移除该公司档案吗？')) return;
    setError('');
    try {
      const res = await bossRequest('companies/remove', { id: companyId });
      const list = Array.isArray(res?.companies) ? (res.companies as BossCompanyItem[]) : [];
      setCompanies(list);
      setSelectedId((prev) => (prev === companyId ? list[0]?.id || '' : prev));
    } catch (e) {
      setError(e instanceof Error ? e.message : '移除失败');
    }
  };

  const handleWebSearchOnly = async (company: BossCompanyItem) => {
    setSearchingId(company.id);
    setError('');
    setNotice('');
    try {
      const searchQuery = customFocus.trim()
        ? `${company.fullName || company.name} ${customFocus.trim()}`
        : '';
      const res = await bossRequest(
        'companies/search-web',
        { id: company.id, query: searchQuery, engines:activeEngines, limit:activeLimit },
        360000
      );
      const sources = Array.isArray(res?.webSources) ? (res.webSources as CompanyWebSource[]) : [];
      const selectedUrls = Object.fromEntries(sources.map((s) => [s.url, true]));
      updateDraft(company.id, {
        webSources: sources,
        searchWarning: res?.warning || '',
        selectedUrls,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : '联网搜索失败');
    } finally {
      setSearchingId('');
    }
  };

  const handleAnalyzeCompany = async (company: BossCompanyItem) => {
    setAnalyzingId(company.id);
    setError('');
    setNotice('');
    try {
      const res = await bossRequest(
        'companies/analyze',
        {
          id: company.id,
          ...(selectedModelKey ? { modelKey: selectedModelKey } : {}),
          enableWebSearch,
          engines:activeEngines,
          limit:activeLimit,
          customFocus: customFocus.trim(),
        },
        660000
      );
      const sources = Array.isArray(res?.webSources) ? (res.webSources as CompanyWebSource[]) : [];
      const selectedUrls = Object.fromEntries(sources.map((s) => [s.url, true]));
      updateDraft(company.id, {
        analysis: res?.analysis || '',
        model: res?.model || '',
        webSources: sources,
        searchWarning: res?.searchWarning || '',
        saveAnalysis: Boolean(res?.analysis),
        selectedUrls,
        notes: drafts[company.id]?.notes ?? company.savedResearch?.notes ?? '',
        saveNotes: Boolean(drafts[company.id]?.notes ?? company.savedResearch?.notes),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'AI 公司研判失败');
    } finally {
      setAnalyzingId('');
    }
  };

  const handleSaveSelectedResearch = async (company: BossCompanyItem) => {
    const draft = drafts[company.id];
    if (!draft) return;
    setSavingId(company.id);
    setError('');
    setNotice('');
    try {
      const checkedSources = draft.webSources.filter((s) => draft.selectedUrls[s.url]);
      const payload: Record<string, unknown> = {
        id: company.id,
        status: draft.nextStatus || company.status,
      };
      if (draft.saveAnalysis && draft.analysis.trim()) {
        payload.aiAnalysis = draft.analysis.trim();
        payload.model = draft.model;
      }
      if (checkedSources.length > 0) {
        payload.webSources = checkedSources;
      }
      if (draft.saveNotes && draft.notes.trim()) {
        payload.notes = draft.notes.trim();
      }
      if (!payload.aiAnalysis && !payload.webSources && !payload.notes) {
        setError('请至少勾选一项要保存的内容（AI 研判结论、联网搜索情报或个人备注）。');
        setSavingId('');
        return;
      }
      const updated = (await bossRequest('companies/save', payload)) as BossCompanyItem;
      setCompanies((prev) => prev.map((c) => (c.id === company.id ? updated : c)));
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[company.id];
        return next;
      });
      setNotice(`已保存「${company.name}」的所选研判内容。`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存研判内容失败');
    } finally {
      setSavingId('');
    }
  };

  const handleClearSavedResearch = async (company: BossCompanyItem) => {
    if (!window.confirm(`确定清空「${company.name}」已保存的研判档案吗？`)) return;
    setError('');
    try {
      const updated = (await bossRequest('companies/save', { id: company.id, clear: true })) as BossCompanyItem;
      setCompanies((prev) => prev.map((c) => (c.id === company.id ? updated : c)));
      setNotice(`已清空「${company.name}」的已保存研判档案。`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '清空失败');
    }
  };

  const discardDraft = (companyId: string) => {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[companyId];
      return next;
    });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(300px,36%)_1fr] lg:items-stretch">
      {/* 左侧：独立公司库列表（纯公司维度，无职位信息） */}
      <div className="flex flex-col space-y-3 rounded-2xl border border-[#C9C5FF] bg-white p-4 shadow-2xs lg:h-[78vh] lg:min-h-[600px]">
        <div className="flex shrink-0 items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8EFFF] text-[#0131CD]">
              <Building2 size={15} />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#080F35]">公司信息库</h2>
              <p className="text-[11px] text-[#080F35]/58">仅提取公司工商与简介档案</p>
            </div>
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncFromJobs()}
            className="inline-flex items-center gap-1 rounded-lg border border-[#C9C5FF] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0131CD] hover:bg-[#E8EFFF] disabled:opacity-50 cursor-pointer"
            title="从已抓取记录中提取并去重同步公司信息"
          >
            <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} />
            <span>{syncing ? '提取中…' : '同步提取'}</span>
          </button>
        </div>

        {/* 搜索框 */}
        <div className="relative shrink-0">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#080F35]/45" />
          <input
            aria-label="搜索公司名称、城市或经营范围"
            placeholder="搜索公司名称、城市或行业…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-lg border border-[#C9C5FF] bg-white py-2 pl-8 pr-3 text-xs text-[#080F35] placeholder:text-[#080F35]/45 focus:border-2 focus:border-[#0131CD] focus:outline-none"
          />
        </div>

        {/* 公司卡片列表 */}
        <ul className="min-h-0 flex-1 space-y-2 overflow-auto pr-0.5">
          {loading && !companies.length ? (
            <li className="py-10 text-center text-xs text-[#080F35]/58">正在加载公司库…</li>
          ) : visibleCompanies.length === 0 ? (
            <li className="rounded-xl border border-dashed border-[#C9C5FF] bg-[#E8EFFF]/40 p-6 text-center text-xs text-[#080F35]/58">
              暂无匹配公司记录，可在「信息抓取」Tab 采集或点击右上角「同步提取」。
            </li>
          ) : (
            visibleCompanies.map((c) => {
              const isSelected = selected?.id === c.id;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedId(c.id)}
                    className={`block w-full rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#0131CD] bg-[#E8EFFF]'
                        : 'border-[#E8EFFF] bg-white hover:border-[#C9C5FF]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <strong className="break-words text-sm font-bold text-[#080F35]">{c.name}</strong>
                      <div className="flex shrink-0 items-center gap-1">
                        {c.savedResearch && (
                          <span className="rounded-full bg-[#B9FC01] px-2 py-0.5 text-[10px] font-semibold text-[#080F35]">
                            已存档
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            c.status === 'favorited'
                              ? 'bg-[#0131CD] text-white'
                              : c.status === 'approved'
                              ? 'bg-[#C9C5FF] text-[#080F35]'
                              : c.status === 'ignored'
                              ? 'bg-[#080F35] text-white'
                              : 'bg-[#E8EFFF] text-[#080F35]/72'
                          }`}
                        >
                          {COMPANY_STATUS_LABELS[c.status]}
                        </span>
                      </div>
                    </div>
                    {c.fullName && c.fullName !== c.name && (
                      <div className="mt-0.5 truncate text-[11px] text-[#080F35]/58">{c.fullName}</div>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#080F35]/65">
                      {(c.cities || []).slice(0, 2).map((city) => (
                        <span key={city} className="rounded bg-[#E8EFFF] px-1.5 py-0.5">
                          {city}
                        </span>
                      ))}
                      {(c.companyInfo || []).slice(0, 2).map((tag) => (
                        <span key={tag} className="rounded border border-[#C9C5FF] bg-white px-1.5 py-0.5">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>

      {/* 右侧：公司研判与网络检索工作台 */}
      <article className="min-w-0 flex flex-col overflow-hidden rounded-2xl border border-[#C9C5FF] bg-white shadow-2xs lg:h-[78vh] lg:min-h-[600px]">
        {selected ? (
          <>
            {/* 公司顶栏 */}
            <header className="shrink-0 border-b border-[#C9C5FF] bg-gradient-to-b from-[#E8EFFF]/70 to-white px-5 py-5 sm:px-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="break-words text-[24px] sm:text-[26px] font-extrabold tracking-tight text-[#080F35] leading-snug">
                      {selected.fullName || selected.name}
                    </h2>
                    {!!selected.companyInfo?.length && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {selected.companyInfo.map((info) => (
                          <span key={info} className="rounded-lg border border-[#C9C5FF] bg-[#E8EFFF] px-2.5 py-0.5 text-xs font-bold text-[#0131CD]">
                            {info}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  {selected.fullName && selected.fullName !== selected.name && (
                    <p className="mt-1 text-sm font-semibold text-[#080F35]">
                      简称：{selected.name}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {selected.companyUrl && (
                    <a
                      href={selected.companyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-[#C9C5FF] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0131CD] hover:bg-[#E8EFFF]"
                    >
                      <span>公司主页</span>
                      <ExternalLink size={12} />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleRemoveCompany(selected.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#C9C5FF] bg-white px-3 py-1.5 text-xs font-semibold text-[#080F35] hover:bg-[#080F35] hover:text-white cursor-pointer transition-colors"
                    title="移除该公司档案"
                  >
                    <Trash2 size={12} />
                    <span>移除</span>
                  </button>
                </div>
              </div>

              {/* 双 Tab 切换行：第一个 Tab 放公司描述，第二个 Tab 放 AI 公司研判与网络情报检索 */}
              <div role="tablist" aria-label="公司详情分类" className="mt-4 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  role="tab"
                  id="boss-company-detail-tab-profile"
                  aria-selected={detailTab === 'profile'}
                  onClick={() => setDetailTab('profile')}
                  className={`rounded-xl border px-4 py-2 text-sm font-bold transition-all cursor-pointer ${
                    detailTab === 'profile'
                      ? 'border-[#0131CD] bg-[#0131CD] text-white shadow-xs'
                      : 'border-[#C9C5FF] bg-white text-[#080F35] hover:border-[#0131CD] hover:bg-[#E8EFFF] hover:text-[#0131CD]'
                  }`}
                >
                  公司描述
                </button>
                <button
                  type="button"
                  role="tab"
                  id="boss-company-detail-tab-research"
                  aria-selected={detailTab === 'research'}
                  onClick={() => setDetailTab('research')}
                  className={`rounded-xl border px-4 py-2 text-sm font-bold transition-all cursor-pointer ${
                    detailTab === 'research'
                      ? 'border-[#0131CD] bg-[#0131CD] text-white shadow-xs'
                      : 'border-[#C9C5FF] bg-white text-[#080F35] hover:border-[#0131CD] hover:bg-[#E8EFFF] hover:text-[#0131CD]'
                  }`}
                >
                  AI 公司研判与网络情报检索
                </button>
              </div>
            </header>

            {/* 主体可滚动内容区 */}
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
              {error && (
                <div role="alert" className="rounded-xl border border-[#080F35] bg-[#080F35] px-4 py-2.5 text-xs text-white">
                  {error}
                </div>
              )}
              {notice && (
                <div role="status" className="flex items-center gap-2 rounded-xl border border-[#080F35]/20 bg-[#B9FC01] px-4 py-2.5 text-xs font-medium text-[#080F35]">
                  <Check size={14} />
                  <span>{notice}</span>
                </div>
              )}

              {detailTab === 'profile' ? (
                /* Tab 1: 公司描述（工作时间与企业福利合并、产品介绍纳入公司简介、公司招聘职位独立） */
                <div role="tabpanel" aria-labelledby="boss-company-detail-tab-profile" className="space-y-4">
                  {!!selected.cities?.length && (
                    <div className="flex flex-wrap gap-2">
                      {selected.cities.map((city) => (
                        <span key={city} className="rounded-full bg-[#E8EFFF] px-3.5 py-1 text-[13.5px] font-bold text-[#0131CD]">
                          {city}
                        </span>
                      ))}
                    </div>
                  )}

                  {(!!selected.benefits?.length || !!selected.companyProfile?.workingHours?.length) && (
                    <section className="rounded-2xl border border-[#C9C5FF] bg-white p-5 space-y-3.5">
                      <h3 className="flex items-center gap-2 text-[17px] font-bold text-[#080F35]">
                        <span className="h-4 w-1 rounded-full bg-[#0131CD]" aria-hidden="true" />
                        <span>企业福利与工作时间</span>
                      </h3>
                      {!!selected.companyProfile?.workingHours?.length && (
                        <div className="rounded-xl border border-[#E8EFFF] bg-[#E8EFFF]/45 px-4 py-2.5 text-[15px] font-medium text-[#080F35]">
                          <strong className="mr-2 font-bold text-[#0131CD]">工作时间及安排</strong>
                          <span>{selected.companyProfile.workingHours.join(' · ')}</span>
                        </div>
                      )}
                      {!!selected.benefits?.length && (
                        <div className="flex flex-wrap gap-2">
                          {selected.benefits.map((b) => (
                            <span key={b} className="rounded-lg border border-[#C9C5FF] bg-[#E8EFFF]/65 px-3 py-1 text-[13.5px] font-semibold text-[#080F35]">
                              {b}
                            </span>
                          ))}
                        </div>
                      )}
                    </section>
                  )}

                  {!!selected.companyAddresses?.length && (
                    <section className="rounded-2xl border border-[#C9C5FF] bg-white p-5 space-y-3">
                      <h3 className="flex items-center gap-2 text-[17px] font-bold text-[#080F35]">
                        <span className="h-4 w-1 rounded-full bg-[#0131CD]" aria-hidden="true" />
                        <span>办公地址</span>
                      </h3>
                      <ul className="list-disc space-y-1.5 pl-5 text-[15px] font-medium text-[#080F35]">
                        {selected.companyAddresses.map((addr) => (
                          <li key={addr}>{addr}</li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {(selected.companyProfile?.introduction || !!selected.companyProfile?.products?.length) && (
                    <section className="rounded-2xl border border-[#C9C5FF] bg-white p-5 space-y-4">
                      <h3 className="flex items-center gap-2 text-[17px] font-bold text-[#080F35]">
                        <span className="h-4 w-1 rounded-full bg-[#0131CD]" aria-hidden="true" />
                        <span>公司简介</span>
                      </h3>
                      {selected.companyProfile?.introduction && (
                        <p className="whitespace-pre-wrap break-words text-[15.5px] leading-[1.9] text-[#080F35]">
                          {selected.companyProfile.introduction}
                        </p>
                      )}
                      {!!selected.companyProfile?.products?.length && (
                        <div className={selected.companyProfile?.introduction ? 'border-t border-[#E8EFFF] pt-3.5' : ''}>
                          <div className="mb-2 text-[15px] font-bold text-[#0131CD]">产品介绍</div>
                          <ul className="list-disc space-y-1.5 pl-5 text-[15px] font-medium leading-relaxed text-[#080F35]">
                            {selected.companyProfile.products.map((product) => (
                              <li key={product}>{product}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </section>
                  )}

                  {selected.companyProfile?.recruitment && (() => {
                    const total = selected.companyProfile.recruitment.total || 0;
                    const categories = selected.companyProfile.recruitment.categories || [];
                    return (
                      <section className="rounded-2xl border border-[#C9C5FF] bg-white p-5 space-y-3">
                        <h3 className="flex items-center gap-2 text-[17px] font-bold text-[#080F35]">
                          <span className="h-4 w-1 rounded-full bg-[#0131CD]" aria-hidden="true" />
                          <span>公司招聘职位</span>
                        </h3>
                        <p className="text-[15px] font-medium text-[#080F35]">
                          {total > 0 ? `网站显示 ${total} 个在招职位 · ` : ''}
                          {categories.length ? `已读取 ${categories.length} 个职位类型` : '暂未读到职位类型'}
                        </p>
                        {!!categories.length && (
                          <ul className="flex flex-wrap gap-2">
                            {categories.map(({ name, count }) => (
                              <li key={name} className="rounded-lg border border-[#C9C5FF] bg-[#E8EFFF]/65 px-3 py-1 text-[13.5px] font-semibold text-[#080F35]">
                                {name} {count}
                              </li>
                            ))}
                          </ul>
                        )}
                      </section>
                    );
                  })()}

                  {selected.registration && Object.keys(selected.registration).length > 0 && (
                    <section className="rounded-2xl border border-[#C9C5FF] bg-white p-5 space-y-3">
                      <h3 className="flex items-center gap-2 text-[17px] font-bold text-[#080F35]">
                        <span className="h-4 w-1 rounded-full bg-[#0131CD]" aria-hidden="true" />
                        <span>工商注册信息</span>
                      </h3>
                      <dl className="grid gap-3 sm:grid-cols-2 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/40 p-4">
                        {Object.entries(selected.registration).map(([k, v]) => (
                          <div key={k} className={k === '经营范围' ? 'sm:col-span-2' : ''}>
                            <dt className="text-[13px] font-bold text-[#0131CD]">{k}</dt>
                            <dd className="mt-1 text-[15px] font-semibold text-[#080F35] break-words">{v}</dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  )}
                </div>
              ) : (
                /* Tab 2: AI 公司研判与网络情报检索（两步流程：联网搜索在上，AI 深度研判在下） */
                <div role="tabpanel" aria-labelledby="boss-company-detail-tab-research" className="space-y-5">
                  {/* 第一步：联网搜索更多信息 */}
                  <section className="rounded-2xl border border-[#C9C5FF] bg-[#E8EFFF]/45 p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#0131CD] px-2.5 py-0.5 text-[11px] font-bold text-white">
                          步骤 1
                        </span>
                        <Globe size={16} className="text-[#0131CD]" />
                        <h3 className="text-[15px] font-bold text-[#080F35]">联网搜索更多信息</h3>
                      </div>
                      <button
                        type="button"
                        disabled={analyzingId === selected.id || searchingId === selected.id || !canSearch}
                        onClick={() => void handleWebSearchOnly(selected)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0131CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#080F35] disabled:opacity-50 cursor-pointer transition-colors"
                      >
                        {searchingId === selected.id ? (
                          <LoaderCircle size={14} className="animate-spin" />
                        ) : (
                          <Globe size={14} className="text-[#B9FC01]" />
                        )}
                        <span>{searchingId === selected.id ? '正在检索网络…' : '开始联网搜索'}</span>
                      </button>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#080F35]">
                        搜索补充关键词 / 关注方向（可选）
                      </label>
                      <input
                        type="text"
                        value={customFocus}
                        onChange={(e) => setCustomFocus(e.target.value)}
                        placeholder="例如：融资与现金流、技术口碑、加班风险…"
                        className="w-full rounded-lg border border-[#C9C5FF] bg-white px-3 py-2 text-xs text-[#080F35] placeholder:text-[#080F35]/45 focus:border-2 focus:border-[#0131CD] focus:outline-none"
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="flex items-center gap-2 text-xs font-semibold text-[#080F35]">
                        <span>搜索模式</span>
                        <select value={searchMode} onChange={event=>setSearchMode(event.target.value==='single'?'single':'multi')} className="rounded-lg border border-[#C9C5FF] bg-white px-2.5 py-1.5 text-xs text-[#080F35] focus:border-[#0131CD] focus:outline-none">
                          <option value="single">单搜索引擎</option>
                          <option value="multi">多搜索引擎</option>
                        </select>
                      </label>
                      <label className="flex items-center gap-2 text-xs font-semibold text-[#080F35]">
                        <span>{searchMode==='single'?'返回结果上限':'每个引擎返回上限'}</span>
                        <input type="number" min={1} max={100} step={1} value={Number.isFinite(activeLimit)?activeLimit:''} onChange={event=>(searchMode==='single'?setSingleLimit:setSearchLimit)(event.target.valueAsNumber)} className="w-20 rounded-lg border border-[#C9C5FF] bg-white px-2.5 py-1.5 text-xs text-[#080F35] focus:border-[#0131CD] focus:outline-none"/>
                        <span>条</span>
                      </label>
                    </div>

                    {searchMode==='multi' && <p className="text-xs text-[#080F35]/72">各引擎分别取指定条数，再合并去重。最终条数可超过单个引擎上限。</p>}
                    {searchMode==='single' ? <label className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#080F35]">
                      <span>搜索引擎</span>
                      <select className="max-w-full rounded-lg border border-[#C9C5FF] bg-white px-2.5 py-1.5 text-xs text-[#080F35] focus:border-[#0131CD] focus:outline-none" value={singleEngine} onChange={event=>setSingleEngine(event.target.value)}>
                        <option value="">请选择引擎</option>
                        {configuredEngines.map(engine=>(
                          <option key={engine} value={engine}>{engine}（{(engineLabels as Record<string,string>)[engine] ?? '搜索来源'}）</option>
                        ))}
                      </select>
                    </label> : <details className="rounded-xl border border-[#C9C5FF] bg-white p-2.5 text-[#080F35]">
                      <summary className="cursor-pointer text-xs font-semibold">批量搜索引擎 · 已选 {searchEngines.length} / {Math.min(configuredEngines.length,16)}</summary>
                      <div className="mt-2 flex max-h-36 flex-wrap gap-2 overflow-auto">
                        {configuredEngines.map(engine=>{
                          const checked=searchEngines.includes(engine);
                          return <label key={engine} className="flex items-center gap-1 rounded border border-[#C9C5FF] px-2 py-1 text-xs">
                            <input type="checkbox" checked={checked} disabled={!checked&&searchEngines.length>=16} onChange={()=>setSearchEngines(previous=>checked?previous.filter(value=>value!==engine):[...previous,engine])} className="accent-[#0131CD]"/>
                            {engine}（{(engineLabels as Record<string,string>)[engine] ?? '搜索来源'}）
                          </label>;
                        })}
                      </div>
                    </details>}
                    {!searchConfigError && (configuredEngines.length===0
                      ? <p className="text-xs text-[#080F35]">请先在搜索设置中勾选引擎。</p>
                      : searchMode==='multi' && searchEngines.length<2 && <p className="text-xs text-[#080F35]">请选择至少两个引擎。</p>)}
                    {searchConfigError && <p className="rounded-lg bg-[#080F35] px-3 py-1.5 text-xs text-white">{searchConfigError}</p>}
                  </section>

                  {/* 第二步：AI 深度研判 */}
                  <section className="rounded-2xl border border-[#C9C5FF] bg-white p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#B9FC01] px-2.5 py-0.5 text-[11px] font-bold text-[#080F35]">
                          步骤 2
                        </span>
                        <Sparkles size={16} className="text-[#0131CD]" />
                        <h3 className="text-[15px] font-bold text-[#080F35]">AI 深度研判</h3>
                      </div>
                      <label className="inline-flex items-center gap-2 rounded-full border border-[#C9C5FF] bg-[#E8EFFF]/60 px-3 py-1 text-xs font-medium text-[#080F35] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={enableWebSearch}
                          onChange={(e) => setEnableWebSearch(e.target.checked)}
                          className="accent-[#0131CD]"
                        />
                        <span>研判时附带联网搜索</span>
                      </label>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#080F35]">
                        OpenCode 分析模型
                      </label>
                      <div className="flex gap-1.5">
                        <select
                          value={selectedModelKey}
                          onChange={(e) => setModelKey(e.target.value)}
                          disabled={!models?.selected || analyzingId === selected.id}
                          className="min-w-0 flex-1 rounded-lg border border-[#C9C5FF] bg-white px-2.5 py-2 text-xs text-[#080F35] focus:border-2 focus:border-[#0131CD] focus:outline-none disabled:bg-[#E8EFFF]"
                        >
                          <option value="">
                            {models?.selected
                              ? `默认 · ${models.selected.providerID}/${models.selected.modelID}`
                              : modelError || models
                              ? '没有可选模型'
                              : '正在加载模型…'}
                          </option>
                          {models?.providers?.map((p) => (
                            <optgroup key={p.id} label={p.name}>
                              {p.models?.map((m) => (
                                <option key={m.id} value={`${p.id}::${m.id}`}>
                                  {m.name}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={onRefreshModels}
                          className="shrink-0 rounded-lg border border-[#C9C5FF] bg-white px-3 py-2 text-xs font-semibold text-[#080F35] hover:bg-[#E8EFFF] cursor-pointer"
                        >
                          刷新
                        </button>
                      </div>
                      <p className="mt-1.5 text-xs text-[#080F35]/72">
                        {modelError || '在「场景模型控制 → BOSS 公司研判」配置可选模型和默认模型。'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={analyzingId === selected.id || searchingId === selected.id || !models?.selected || (enableWebSearch && !canSearch)}
                        onClick={() => void handleAnalyzeCompany(selected)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0131CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#080F35] disabled:opacity-50 cursor-pointer transition-colors"
                      >
                        {analyzingId === selected.id ? (
                          <LoaderCircle size={14} className="animate-spin" />
                        ) : (
                          <Sparkles size={14} className="text-[#B9FC01]" />
                        )}
                        <span>
                          {analyzingId === selected.id
                            ? enableWebSearch
                              ? '正在联网搜索并 AI 研判…'
                              : '正在 AI 研判…'
                            : 'AI 深度研判'}
                        </span>
                      </button>
                    </div>
                  </section>

              {/* 2. 待决策预览草稿区：让用户自主决定是否保存，以及保存哪些内容 */}
              {currentDraft && (
                <section className="rounded-2xl border-2 border-[#0131CD] bg-white p-4 sm:p-5 space-y-4 shadow-[0_8px_24px_rgba(1,49,205,0.08)]">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8EFFF] pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#080F35]">
                        研判结果预览 · 请选择是否保存及保存内容
                      </h3>
                      <p className="text-[11px] text-[#080F35]/58">
                        勾选需要沉淀到该公司档案的模块后点击保存；若不满意可直接放弃本次结果。
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => discardDraft(selected.id)}
                      className="rounded-lg border border-[#C9C5FF] bg-white px-2.5 py-1 text-xs text-[#080F35]/72 hover:bg-[#080F35] hover:text-white cursor-pointer transition-colors"
                    >
                      暂不保存（放弃）
                    </button>
                  </div>

                  {currentDraft.searchWarning && (
                    <div className="rounded-xl border border-[#C9C5FF] bg-[#C9C5FF]/35 px-3 py-2 text-xs text-[#080F35]">
                      {currentDraft.searchWarning}
                    </div>
                  )}

                  {/* AI 研判报告勾选与预览 */}
                  {currentDraft.analysis && (
                    <div className="rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/40 p-3.5 space-y-2">
                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="inline-flex items-center gap-2 text-xs font-bold text-[#080F35]">
                          <input
                            type="checkbox"
                            checked={currentDraft.saveAnalysis}
                            onChange={(e) =>
                              updateDraft(selected.id, { saveAnalysis: e.target.checked })
                            }
                            className="accent-[#0131CD]"
                          />
                          <span>保存 AI 研判结论</span>
                        </span>
                        {currentDraft.model && (
                          <span className="rounded-full border border-[#C9C5FF] bg-white px-2 py-0.5 text-[10.5px] text-[#0131CD]">
                            {currentDraft.model}
                          </span>
                        )}
                      </label>
                      <p className="whitespace-pre-wrap break-words text-[13.5px] leading-[1.8] text-[#080F35]/88">
                        {currentDraft.analysis}
                      </p>
                    </div>
                  )}

                  {/* 联网搜索情报单条勾选 */}
                  {currentDraft.webSources.length > 0 && (
                    <div className="rounded-xl border border-[#C9C5FF] bg-white p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#080F35]">
                          联网检索到的外部信息（{currentDraft.webSources.length} 条，可勾选保留）
                        </span>
                        <div className="flex gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft(selected.id, {
                                selectedUrls: Object.fromEntries(
                                  currentDraft.webSources.map((s) => [s.url, true])
                                ),
                              })
                            }
                            className="text-[#0131CD] hover:underline cursor-pointer"
                          >
                            全选
                          </button>
                          <button
                            type="button"
                            onClick={() => updateDraft(selected.id, { selectedUrls: {} })}
                            className="text-[#080F35]/58 hover:underline cursor-pointer"
                          >
                            全不选
                          </button>
                        </div>
                      </div>
                      <ul className="space-y-2 max-h-60 overflow-y-auto pr-1">
                        {currentDraft.webSources.map((src) => {
                          const checked = Boolean(currentDraft.selectedUrls[src.url]);
                          return (
                            <li
                              key={src.url}
                              className={`rounded-lg border p-2.5 transition-colors ${
                                checked
                                  ? 'border-[#C9C5FF] bg-[#E8EFFF]/55'
                                  : 'border-[#E8EFFF] bg-white opacity-65'
                              }`}
                            >
                              <label className="flex items-start gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    updateDraft(selected.id, {
                                      selectedUrls: {
                                        ...currentDraft.selectedUrls,
                                        [src.url]: e.target.checked,
                                      },
                                    })
                                  }
                                  className="mt-0.5 accent-[#0131CD]"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-[#080F35] break-words">
                                      {src.title}
                                    </span>
                                    <a
                                      href={src.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="shrink-0 text-[11px] font-medium text-[#0131CD] hover:underline"
                                    >
                                      来源 ↗
                                    </a>
                                  </div>
                                  {src.engine && <span className="block text-xs text-slate-500">{src.engine}</span>}
                                  {src.snippet && (
                                    <p className="mt-1 text-[11.5px] leading-relaxed text-[#080F35]/72">
                                      {src.snippet}
                                    </p>
                                  )}
                                </div>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {/* 个人研判备注与状态同步 */}
                  <div className="rounded-xl border border-[#C9C5FF] bg-white p-3.5 space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold text-[#080F35] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={currentDraft.saveNotes}
                        onChange={(e) => updateDraft(selected.id, { saveNotes: e.target.checked })}
                        className="accent-[#0131CD]"
                      />
                      <span>保存个人研判备注</span>
                    </label>
                    <textarea
                      rows={2}
                      value={currentDraft.notes}
                      onChange={(e) =>
                        updateDraft(selected.id, {
                          notes: e.target.value,
                          saveNotes: Boolean(e.target.value.trim()),
                        })
                      }
                      placeholder="填写你的研判判断、补充笔记或重点关注事项…"
                      className="w-full rounded-lg border border-[#C9C5FF] bg-white px-3 py-2 text-xs text-[#080F35] placeholder:text-[#080F35]/45 focus:border-2 focus:border-[#0131CD] focus:outline-none"
                    />
                  </div>

                  {/* 保存操作条 */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="flex items-center gap-2 text-xs text-[#080F35]">
                      <span>保存时同步标记状态：</span>
                      <select
                        value={currentDraft.nextStatus}
                        onChange={(e) =>
                          updateDraft(selected.id, {
                            nextStatus: e.target.value as '' | CompanyStatus,
                          })
                        }
                        className="rounded-lg border border-[#C9C5FF] bg-white px-2.5 py-1 text-xs text-[#080F35] focus:border-[#0131CD] focus:outline-none"
                      >
                        <option value="">保持当前（{COMPANY_STATUS_LABELS[selected.status]}）</option>
                        <option value="approved">意向关注</option>
                        <option value="favorited">核心关注</option>
                        <option value="ignored">不感兴趣</option>
                        <option value="pending">待研判</option>
                      </select>
                    </label>

                    <button
                      type="button"
                      disabled={savingId === selected.id}
                      onClick={() => void handleSaveSelectedResearch(selected)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0131CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#080F35] disabled:opacity-50 cursor-pointer transition-colors"
                    >
                      {savingId === selected.id ? (
                        <LoaderCircle size={14} className="animate-spin" />
                      ) : (
                        <Save size={14} className="text-[#B9FC01]" />
                      )}
                      <span>{savingId === selected.id ? '保存中…' : '保存勾选内容到公司库'}</span>
                    </button>
                  </div>
                </section>
              )}

              {/* 3. 已保存的公司研判档案 */}
              {selected.savedResearch && (
                <section className="rounded-2xl border border-[#C9C5FF] bg-white p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8EFFF] pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#B9FC01] px-2.5 py-0.5 text-[11px] font-bold text-[#080F35]">
                        已存档研判
                      </span>
                      {selected.savedResearch.model && (
                        <span className="text-xs text-[#080F35]/58">{selected.savedResearch.model}</span>
                      )}
                      {selected.savedResearch.savedAt && (
                        <span className="text-[11px] text-[#080F35]/45">
                          保存于 {new Date(selected.savedResearch.savedAt).toLocaleString('zh-CN')}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleClearSavedResearch(selected)}
                      className="text-xs text-[#080F35]/58 hover:text-[#080F35] hover:underline cursor-pointer"
                    >
                      清空已保存档案
                    </button>
                  </div>

                  {selected.savedResearch.notes && (
                    <div className="rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/60 p-3">
                      <div className="text-[11px] font-bold text-[#0131CD]">个人研判备注</div>
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[#080F35]">
                        {selected.savedResearch.notes}
                      </p>
                    </div>
                  )}

                  {selected.savedResearch.aiAnalysis && (
                    <div>
                      <div className="text-xs font-bold text-[#080F35]">AI 公司研判结论</div>
                      <p className="mt-1.5 whitespace-pre-wrap break-words text-[14px] leading-[1.8] text-[#080F35]/88">
                        {selected.savedResearch.aiAnalysis}
                      </p>
                    </div>
                  )}

                  {!!selected.savedResearch.webSources?.length && (
                    <div className="pt-1">
                      <div className="mb-1.5 text-xs font-bold text-[#080F35]">
                        已保存外部情报来源 ({selected.savedResearch.webSources.length})
                      </div>
                      <ul className="space-y-1.5">
                        {selected.savedResearch.webSources.map((src, idx) => (
                          <li key={src.url + idx} className="rounded-lg border border-[#E8EFFF] bg-[#E8EFFF]/35 p-2.5">
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0131CD] hover:underline"
                            >
                              <span>{src.title || src.url}</span>
                              <ExternalLink size={11} />
                            </a>
                            {src.snippet && (
                              <p className="mt-1 text-[11.5px] leading-relaxed text-[#080F35]/72">
                                {src.snippet}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              )}

              {/* 4. 旧版内联企业工商档案已移至「公司描述」Tab；闭合 Tab 2 容器 */}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center p-8 text-sm text-[#080F35]/58">
            选择左侧公司查看工商档案、执行联网搜索与 AI 公司研判。
          </div>
        )}
      </article>
    </div>
  );
}
