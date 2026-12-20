import React, {useEffect, useRef, useState} from 'react';
import {Search, SlidersHorizontal, RefreshCw} from 'lucide-react';
import type {GithubRepoItem} from './GithubWorkspace';

export const emptyGithubSearch = {
  keyword: '', scope: '', language: '', owner: '', minStars: '', maxStars: '',
  createdAfter: '', pushedAfter: '', archived: '', fork: '', perPage: '30',
};
export type GithubSearchFilters = typeof emptyGithubSearch;
export type GithubSearchSort = 'relevance' | 'stars';

export function useGithubSearch(token: string) {
  const [filters, setFilters] = useState({...emptyGithubSearch});
  const [submitted, setSubmitted] = useState<GithubSearchFilters | null>(null);
  const [sort, setSort] = useState<GithubSearchSort>('relevance');
  const [result, setResult] = useState({items: [] as GithubRepoItem[], total: 0, page: 1, perPage: 30, totalPages: 0, query: '', incomplete: false});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestRef = useRef<AbortController | null>(null);
  const lastRequest = useRef<{filters: GithubSearchFilters; sort: GithubSearchSort; page: number} | null>(null);
  useEffect(() => () => requestRef.current?.abort(), []);

  async function run(nextFilters = filters, nextSort = sort, page = 1) {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    const timer = window.setTimeout(() => controller.abort('timeout'), 25000);
    lastRequest.current = {filters: nextFilters, sort: nextSort, page};
    setSubmitted({...nextFilters}); setSort(nextSort); setLoading(true); setError('');
    setResult(previous => ({...previous, items: [], total: 0, page, totalPages: 0}));
    try {
      const response = await fetch('/social-app/api/github/search', {
        method: 'POST', headers: {'Content-Type': 'application/json', 'x-social-request': '1'},
        body: JSON.stringify({...nextFilters, sort: nextSort, page, token}), signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.items)) throw new Error(data.error || 'GitHub 搜索返回异常，请重试');
      if (requestRef.current === controller) setResult(data);
    } catch (cause) {
      if (requestRef.current === controller) setError(controller.signal.aborted ? '搜索超时，请检查网络后重试' : cause instanceof Error ? cause.message : '搜索失败，请重试');
    } finally {
      window.clearTimeout(timer);
      if (requestRef.current === controller) setLoading(false);
    }
  }
  function reset() {
    requestRef.current?.abort(); requestRef.current = null; lastRequest.current = null;
    setFilters({...emptyGithubSearch}); setSubmitted(null); setSort('relevance'); setLoading(false); setError('');
    setResult({items: [], total: 0, page: 1, perPage: 30, totalPages: 0, query: '', incomplete: false});
  }
  return {filters, setFilters, submitted, sort, result, loading, error, run, reset,
    retry: () => {const last = lastRequest.current; if (last) void run(last.filters, last.sort, last.page);},
    changeSort: (value: GithubSearchSort) => {setSort(value); if (submitted) void run(submitted, value, 1);},
    changePage: (page: number) => {if (submitted) void run(submitted, sort, page);},
  };
}

export function GithubSearchPanel({search}: {search: ReturnType<typeof useGithubSearch>}) {
  const [expanded, setExpanded] = useState(false);
  const {filters, setFilters} = search;
  const update = (key: keyof GithubSearchFilters, value: string) => setFilters(previous => ({...previous, [key]: value}));
  const fieldClass = 'w-full min-w-0 rounded-lg border border-[#C9C5FF] bg-white px-3 py-2 text-xs text-[#080F35]/72 focus:outline-none focus:ring-2 focus:ring-[#C9C5FF]';
  return (
    <form onSubmit={event => {event.preventDefault(); void search.run();}} className="rounded-2xl border border-[#C9C5FF]/90 bg-white p-4 shadow-xs space-y-3" aria-label="GitHub 仓库搜索">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-1 min-w-[200px] items-center gap-2 rounded-xl border border-[#C9C5FF] px-3 focus-within:ring-2 focus-within:ring-[#C9C5FF]">
          <Search size={17} className="shrink-0 text-[#0131CD]"/>
          <input aria-label="GitHub 搜索关键词" value={filters.keyword} onChange={event => update('keyword', event.target.value)} placeholder="搜索仓库，例如 AI agent、react 或 topic:llm" className="min-w-0 w-full bg-transparent py-3 text-sm outline-none"/>
        </div>
        <button type="button" aria-expanded={expanded} aria-controls="github-search-filters" onClick={() => setExpanded(!expanded)} className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9C5FF] px-3 py-2.5 text-xs font-medium text-[#080F35]/58 hover:bg-[#E8EFFF]"><SlidersHorizontal size={14}/>搜索参数</button>
        <button type="submit" disabled={search.loading} className="inline-flex items-center gap-1.5 rounded-xl bg-[#080F35] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#080F35] disabled:opacity-50">{search.loading ? <RefreshCw size={14} className="animate-spin"/> : <Search size={14}/>} {search.loading ? '搜索中…' : '搜索 GitHub'}</button>
        <button type="button" onClick={search.reset} className="px-2 py-2 text-xs text-[#080F35]/58 hover:text-[#0131CD]">重置</button>
      </div>
      <p className="text-xs text-[#080F35]/45">支持 GitHub 搜索语法，如 language:Python stars:&gt;100；也可展开参数设置。公开仓库无需 Token。</p>
      {expanded && <div id="github-search-filters" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 border-t border-[#E8EFFF] pt-3">
        <label className="space-y-1 text-xs text-[#080F35]/58">搜索范围<select value={filters.scope} onChange={e => update('scope', e.target.value)} className={fieldClass}><option value="">GitHub 默认范围</option><option value="name">仓库名称</option><option value="name,description">名称与简介</option><option value="name,description,readme">名称、简介与 README</option></select></label>
        <label className="space-y-1 text-xs text-[#080F35]/58">编程语言<input value={filters.language} onChange={e => update('language', e.target.value)} placeholder="例如 TypeScript" className={fieldClass}/></label>
        <label className="space-y-1 text-xs text-[#080F35]/58">作者 / 组织<input value={filters.owner} onChange={e => update('owner', e.target.value)} placeholder="例如 microsoft" className={fieldClass}/></label>
        <label className="space-y-1 text-xs text-[#080F35]/58">最低星数<input type="number" min="0" step="1" value={filters.minStars} onChange={e => update('minStars', e.target.value)} placeholder="不限" className={fieldClass}/></label>
        <label className="space-y-1 text-xs text-[#080F35]/58">最高星数<input type="number" min={filters.minStars || '0'} step="1" value={filters.maxStars} onChange={e => update('maxStars', e.target.value)} placeholder="不限" className={fieldClass}/></label>
        <label className="space-y-1 text-xs text-[#080F35]/58">创建日期不早于<input type="date" value={filters.createdAfter} onChange={e => update('createdAfter', e.target.value)} className={fieldClass}/></label>
        <label className="space-y-1 text-xs text-[#080F35]/58">更新日期不早于<input type="date" value={filters.pushedAfter} onChange={e => update('pushedAfter', e.target.value)} className={fieldClass}/></label>
        <label className="space-y-1 text-xs text-[#080F35]/58">归档状态<select value={filters.archived} onChange={e => update('archived', e.target.value)} className={fieldClass}><option value="">不限</option><option value="false">排除已归档</option><option value="true">仅已归档</option></select></label>
        <label className="space-y-1 text-xs text-[#080F35]/58">Fork 仓库<select value={filters.fork} onChange={e => update('fork', e.target.value)} className={fieldClass}><option value="">GitHub 默认</option><option value="true">包含 Fork</option><option value="only">仅 Fork</option></select></label>
        <label className="space-y-1 text-xs text-[#080F35]/58">每页数量<select value={filters.perPage} onChange={e => update('perPage', e.target.value)} className={fieldClass}>{[10, 30, 50, 100].map(size => <option key={size} value={size}>{size} 条</option>)}</select></label>
      </div>}
      {search.error && <div role="alert" className="flex items-center justify-between gap-2 rounded-lg bg-[#E8EFFF] p-3 text-xs text-[#080F35]">{search.error}<button type="button" onClick={search.retry} className="shrink-0 underline">重试搜索</button></div>}
      {search.result.query && !search.loading && !search.error && <div role="status" className="space-y-1 text-xs text-[#080F35]/58"><p className="break-words">当前查询：<code>{search.result.query}</code> · 共 {search.result.total.toLocaleString()} 个仓库</p>{search.result.total > 1000 && <p>GitHub 最多支持查看前 1,000 条结果，请缩小搜索范围以查找更多项目。</p>}{search.result.incomplete && <p className="text-[#080F35]">GitHub 本次返回部分结果，建议缩小搜索范围或重新搜索。</p>}</div>}
    </form>
  );
}
