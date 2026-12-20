import catalog from '../../../data/bossFilters.json';
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  ArrowUpRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Play,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  X,
  Inbox,
  ThumbsDown,
  CheckCheck,
  Star,
} from 'lucide-react';
import { BossZhipinBrandIcon, WorkbenchTabIcon } from '../../brand/PlatformLogos';
import { BossDiscovery3DIllustration } from './BossDiscovery3DIllustration';
import { BossCompanyJudgment, type CompanyJumpTarget } from './BossCompanyJudgment';


// 职位数据模型
export interface BossJobItem {
  id: string;
  url: string;
  title: string;
  salary: string;
  company: string;
  city: string;
  experience: string;
  degree: string;
  tags: string[];
  status: 'pending' | 'queued' | 'approved' | 'ignored' | 'favorited';
  visitedAt?: string;
  address?: string;
  benefits?: string[];
  companyInfo?: string[];
  captureTask?: {id:string;startedAt:number;limit:number;mode:string;searchURL:string|null;rules?:Record<string,string>|null};
  companyUrl?: string;
  registration?: Record<string,string>;
  registrationShared?: boolean;
  companyAddresses?: string[];
  companyProfile?: {
    benefits?: string[];
    introduction?: string;
    photoCount?: number;
    photoLabels?: string[];
    photoLinks?: string[];
    talentDevelopment?: string[];
    products?: string[];
    workingHours?: string[];
    recruitment?: {
      total: number;
      observed: number;
      complete: boolean;
      categories: {name: string; count: number}[];
      titles: {name: string; count: number}[];
    };
  };
  deepStatus?: string;
  detailSource?: string;
  jdText: string;
}
type CaptureTask = {status:string;message:string;batch?:number;found?:number;added?:number;updated?:number;skipped?:number;pendingDetail?:number;limit?:number;startedAt?:number;finishedAt?:number};

function CaptureProgress({task}: {task: CaptureTask}) {
  const running=task.status==='running';
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    if(!running)return;
    setNow(Date.now());
    const timer=setInterval(()=>setNow(Date.now()),1000);
    return ()=>clearInterval(timer);
  },[running,task.startedAt]);
  if(!task.startedAt || !task.limit)return null;
  const saved=(task.added ?? 0)+(task.updated ?? 0);
  const seconds=Math.max(0,Math.floor(((task.finishedAt ?? now)-task.startedAt)/1000));
  const hours=Math.floor(seconds/3600);
  const elapsed=(hours ? hours+' 小时 ' : '')+Math.floor(seconds%3600/60)+' 分 '+(seconds%60)+' 秒';
  const percent=Math.min(100,Math.floor(saved/task.limit*100));
  return <div className="space-y-1 text-[11px] text-[#080F35]/72">
    <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 tabular-nums">
      <span>本轮入库 {saved} / {task.limit} · {percent}%</span>
      <span>{running ? '已用时' : '总执行时间'} {elapsed}</span>
    </div>
    <div
      role="progressbar"
      aria-label="职位采集进度"
      aria-valuemin={0}
      aria-valuemax={task.limit}
      aria-valuenow={Math.min(saved, task.limit)}
      className="h-1.5 w-full overflow-hidden rounded-full border border-[#C9C5FF]/70 bg-[#E8EFFF]"
    >
      <div
        className="h-full rounded-full bg-[#0131CD] transition-all duration-300"
        style={{ width: `${percent}%` }}
      />
    </div>
  </div>;
}
function formatBossDescription(text: string) {
  return text.replace(/\r\n?/g, '\n').replace(/\n(?:[^\S\n]*\n){2,}/g, '\n\n').trim();
}

const statusNames = {pending:'待研判',approved:'意向沟通',favorited:'核心关注',ignored:'不感兴趣',queued:'意向沟通'};
async function bossRequest(action:string, payload?:unknown, timeoutMs=15000) {
  const res = await fetch('/social-app/api/boss/'+action,{
    method:payload?'POST':'GET',headers:{'x-social-request':'1','Content-Type':'application/json'},
    body:payload?JSON.stringify(payload):undefined,signal:AbortSignal.timeout(timeoutMs),
  });
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'职位库连接失败');
  return data;
}

const filterLabels = {city:'城市',position:'职位类型',industry:'公司行业',scale:'公司规模',stage:'融资阶段'};
type FilterKey = keyof typeof filterLabels;
const filterKeys = Object.keys(filterLabels) as FilterKey[];
type BossRules = Record<FilterKey | 'keyword', string>;
const defaultRules: BossRules = {city:'',position:'',industry:'',scale:'',stage:'',keyword:''};
type Choice = {code:string; name:string; group?:string; category?:string};

function FilterField({field,value,onChange}:{field:FilterKey;value:string;onChange:(code:string)=>void}) {
  const options:Choice[] = catalog[field];
  const selected = options.find(item=>item.code===value);
  const [group,setGroup] = useState(selected?.group || '');
  const [term,setTerm] = useState('');
  const groups = Array.from(new Set(options.map(item=>item.group).filter(Boolean)));
  const visible = options.filter(item=>(!group || group===item.group) &&
    [item.name,item.category,item.group,item.code].join(' ').toLowerCase().includes(term.trim().toLowerCase()));
  const label=filterLabels[field];
  const style='min-w-0 w-full rounded-lg border border-[#C9C5FF] bg-white px-3 py-2.5 text-sm focus:outline-[#0131CD]';
  return <div className="min-w-0 space-y-2">
    <div className="flex justify-between text-sm font-semibold"><span>{label}</span>
      <span className="text-xs font-normal text-[#0131CD]">{selected?.name || '不限'}</span>
    </div>
    {!!groups.length && <div className="flex gap-2">
      <select aria-label={label+'大类'} className={style} value={group} onChange={e=>{setGroup(e.target.value);setTerm('');onChange('');}}>
        <option value="">全部{field==='city'?'省份':'分类'}</option>
        {groups.map(g=><option key={g} value={g}>{g}</option>)}
      </select>
      <input className={style} aria-label={'搜索'+label} placeholder={'搜索'+label} value={term} onChange={e=>{setTerm(e.target.value);onChange('');}}/>
    </div>}
    <select aria-label={label} className={style} value={value} onChange={e=>onChange(e.target.value)}>
      <option value="">{visible.length ? '不限'+label : '无匹配，请调整搜索词'}</option>
      {visible.map((o,i)=><option key={o.code+'-'+i} value={o.code}>{[!group && o.group,o.category,o.name].filter(Boolean).join(' / ')}</option>)}
    </select>
  </div>;
}

// 二级 Tab 列表（信息抓取 / 公司研判 / 收藏与 AI 分析）
const subTabs = [
  { id: 'discover', label: '信息抓取', icon: WorkbenchTabIcon },
  { id: 'company', label: '公司研判', icon: Building2 },
  { id: 'analysis', label: '收藏与 AI 分析', icon: Star },
] as const;
type BossModelCatalog = {
  providers:{id:string;name:string;models:{id:string;name:string}[]}[];
  selected:{providerID:string;modelID:string}|null;
};
function BossJobAnalysis({jobs,onReview,active,onJumpCompany}:{jobs:BossJobItem[];onReview:(id:string,status:BossJobItem['status'])=>Promise<void>;active:boolean;onJumpCompany:(job:BossJobItem)=>void}) {
  const [favoritesOnly,setFavoritesOnly]=useState(false);
  const [query,setQuery]=useState('');
  const [selectedId,setSelectedId]=useState('');
  const [pendingId,setPendingId]=useState('');
  const [models,setModels]=useState<BossModelCatalog|null>(null);
  const [modelKey,setModelKey]=useState('');
  const [modelError,setModelError]=useState('');
  const [modelRefresh,refreshModels]=useState(0);
  useEffect(()=>{
    if(!active)return;
    let cancelled=false;
    setModels(null);
    setModelError('');
    void bossRequest('models').then((catalog:BossModelCatalog)=>{
      if(cancelled)return;
      setModels(catalog);
      setModelKey(previous=>catalog.providers.some(provider=>provider.models.some(model=>provider.id+'::'+model.id===previous)) ? previous : '');
    }).catch(error=>{if(!cancelled)setModelError(error.message);});
    return ()=>{cancelled=true;};
  },[active,modelRefresh]);
  const [results,setResults]=useState<Record<string,{analysis?:string;model?:string;error?:string}>>({});
  const [analysisOpen,setAnalysisOpen]=useState(false);
  const visible=jobs.filter(job=>(!favoritesOnly||job.status==='favorited') &&
    [job.title,job.company,job.city].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const selected=visible.find(job=>job.id===selectedId) ?? visible[0];
  const result=selected && results[selected.id];
  // 切换职位时默认收起右侧 AI 分析侧窗，保持主卡片清爽
  useEffect(()=>{setAnalysisOpen(false);},[selected?.id]);
  async function analyze(job:BossJobItem){
    setPendingId(job.id);
    try {
      const result=await bossRequest('analyze',{id:job.id,...(modelKey ? {modelKey} : {})});
      setResults(previous=>({...previous,[job.id]:result}));
      setAnalysisOpen(true);
    } catch(error) {
      setResults(previous=>({...previous,[job.id]:{error:error instanceof Error?error.message:'分析失败'}}));
      setAnalysisOpen(true);
    } finally {setPendingId('');}
  }
  return <div className="grid gap-4 lg:grid-cols-[minmax(280px,35%)_1fr] lg:items-stretch">
    <div className="flex flex-col space-y-3 rounded-2xl border border-[#C9C5FF] bg-white p-4 shadow-2xs lg:h-[76vh] lg:min-h-[580px]">
      <div className="flex shrink-0 flex-wrap gap-2">
        <button type="button" aria-pressed={!favoritesOnly} className="rounded-lg bg-[#E8EFFF] px-3 py-2 text-xs font-semibold text-[#080F35] transition-colors aria-pressed:bg-[#0131CD] aria-pressed:text-white" onClick={()=>setFavoritesOnly(false)}>全部已采集 {jobs.length}</button>
        <button type="button" aria-pressed={favoritesOnly} className="rounded-lg bg-[#E8EFFF] px-3 py-2 text-xs font-semibold text-[#080F35] transition-colors aria-pressed:bg-[#0131CD] aria-pressed:text-white" onClick={()=>setFavoritesOnly(true)}>已收藏 {jobs.filter(job=>job.status==='favorited').length}</button>
      </div>
      <input aria-label="搜索已采集职位" placeholder="搜索职位、公司或城市" value={query} onChange={event=>setQuery(event.target.value)} className="w-full shrink-0 rounded-lg border border-[#C9C5FF] bg-white px-3 py-2 text-sm text-[#080F35] placeholder:text-[#080F35]/45 focus:border-2 focus:border-[#0131CD] focus:outline-none"/>
      <ul className="min-h-0 flex-1 space-y-2 overflow-auto pr-0.5">
        {visible.map(job=><li key={job.id} className={'rounded-xl border transition-colors '+(selected?.id===job.id?'border-[#0131CD] bg-[#E8EFFF]':'border-[#E8EFFF] hover:border-[#C9C5FF]')}>
          <button type="button" aria-pressed={selected?.id===job.id} onClick={()=>setSelectedId(job.id)} className="block w-full px-3 pt-3 pb-1 text-left">
            <strong className="block break-words text-sm text-[#080F35]">{job.title}</strong>
          </button>
          <div className="flex flex-wrap items-center gap-1.5 px-3 pb-2.5 text-xs text-[#080F35]">
            {job.company && (
              <button
                type="button"
                onClick={()=>onJumpCompany(job)}
                title="点击跳转到「公司研判」对应卡片"
                className="inline-flex items-center gap-1 rounded-md border border-[#C9C5FF] bg-white px-2 py-0.5 text-xs font-semibold text-[#0131CD] hover:border-[#0131CD] hover:bg-[#0131CD] hover:text-white transition-colors cursor-pointer"
              >
                <Building2 size={11.5} className="shrink-0" />
                <span>{job.company}</span>
              </button>
            )}
            {[job.city,job.salary].filter(Boolean).length > 0 && (
              <span className="font-medium text-[#080F35]">{[job.city,job.salary].filter(Boolean).join(' · ')}</span>
            )}
          </div>
        </li>)}
      </ul>
      {!visible.length && <p className="text-sm text-[#080F35]/58">暂无匹配职位</p>}
    </div>
    <article className="relative min-w-0 flex flex-col overflow-hidden rounded-2xl border border-[#C9C5FF] bg-white shadow-2xs lg:h-[76vh] lg:min-h-[580px]">
      {selected ? <>
        <header className="shrink-0 border-b border-[#E8EFFF] bg-gradient-to-b from-[#E8EFFF]/60 to-white px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 className="break-words text-[20px] font-bold tracking-tight text-[#080F35]">{selected.title}</h2>
            <a href={selected.url} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#C9C5FF] bg-white px-3 py-1 text-xs font-semibold text-[#0131CD] hover:bg-[#E8EFFF]">查看原职位 ↗</a>
          </div>
          <p className="mt-1.5 text-sm font-medium text-[#080F35]/72">{[selected.company,selected.city,selected.salary,selected.experience,selected.degree].filter(Boolean).join(' · ')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="rounded-lg border border-[#C9C5FF] bg-white px-3 py-1.5 text-xs font-semibold text-[#0131CD] hover:bg-[#E8EFFF]" onClick={()=>void onReview(selected.id,selected.status==='favorited'?'pending':'favorited')}>{selected.status==='favorited'?'取消收藏':'收藏'}</button>
            <button type="button" disabled={!!pendingId||!selected.jdText?.trim()||!models?.selected} className="rounded-lg bg-[#0131CD] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#080F35] disabled:opacity-50" onClick={()=>void analyze(selected)}>{pendingId===selected.id?'正在分析…':result?.analysis?'重新分析':'AI 分析职位'}</button>
          </div>
        </header>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 pr-14 sm:px-6 sm:pr-16">
          {!selected.jdText?.trim() && <p className="text-sm text-[#080F35]/58">该职位尚无描述，补采后可分析。</p>}
          {selected.jdText && <details open className="overflow-hidden rounded-2xl border border-[#C9C5FF] bg-white"><summary className="cursor-pointer select-none border-b border-[#E8EFFF] bg-[#E8EFFF] px-4 py-3 text-[14.5px] font-bold text-[#080F35]">已采集职位描述</summary><p className="whitespace-pre-wrap break-words px-4 py-3.5 text-[14.5px] leading-[1.85] text-[#080F35]/85">{formatBossDescription(selected.jdText)}</p></details>}
        </div>

        {/* 右侧默认收起式 AI 分析悬浮侧边窗口（仿拾卷右侧悬浮工具栏设计） */}
        <aside className="pointer-events-none absolute inset-y-3 right-3 z-20 flex items-end justify-end gap-2.5" aria-label="AI 分析侧边窗口">
          {analysisOpen && (
            <section
              className="pointer-events-auto flex h-full max-h-full w-[min(430px,calc(100vw-6rem))] sm:w-[400px] flex-col overflow-hidden rounded-2xl border border-[#C9C5FF] bg-white shadow-[0_14px_38px_rgba(8,15,53,0.14)]"
              aria-label="AI 分析结果侧边窗口"
            >
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E8EFFF] bg-[#E8EFFF] px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="h-4 w-1 shrink-0 rounded-full bg-[#0131CD]" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-[#080F35]">AI 分析</h3>
                  {result?.model && (
                    <span className="truncate rounded-full border border-[#C9C5FF] bg-white px-2 py-0.5 text-[10.5px] font-medium text-[#0131CD]" title={result.model}>
                      {result.model}
                    </span>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!!pendingId||!selected.jdText?.trim()||!models?.selected}
                    onClick={()=>void analyze(selected)}
                    className="rounded-lg border border-[#C9C5FF] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0131CD] hover:bg-[#0131CD] hover:text-white disabled:opacity-45 cursor-pointer transition-colors"
                  >
                    {pendingId===selected.id ? '分析中…' : result?.analysis ? '重新分析' : '开始分析'}
                  </button>
                  <button
                    type="button"
                    onClick={()=>setAnalysisOpen(false)}
                    title="收起 AI 分析窗口"
                    aria-label="收起 AI 分析窗口"
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#C9C5FF] bg-white text-[#080F35]/72 hover:bg-[#080F35] hover:text-white cursor-pointer transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
              <div className="shrink-0 space-y-2 border-b border-[#E8EFFF] bg-[#E8EFFF]/40 px-4 py-3">
                <div className="flex items-end gap-2">
                  <label className="min-w-0 flex-1 space-y-1 text-xs font-medium text-[#080F35]">
                    <span>OpenCode 分析模型</span>
                    <select value={modelKey} onChange={event=>setModelKey(event.target.value)} disabled={!models?.selected||!!pendingId} className="block w-full rounded-lg border border-[#C9C5FF] bg-white px-2.5 py-1.5 text-xs text-[#080F35] focus:border-2 focus:border-[#0131CD] focus:outline-none disabled:bg-[#E8EFFF] disabled:text-[#080F35]/45">
                      <option value="">{models?.selected ? '默认 · '+models.selected.providerID+'/'+models.selected.modelID : modelError||models ? '没有可选模型' : '正在加载模型…'}</option>
                      {models?.providers.map(provider=><optgroup key={provider.id} label={provider.name}>
                        {provider.models.map(model=><option key={model.id} value={provider.id+'::'+model.id}>{model.name}</option>)}
                      </optgroup>)}
                    </select>
                  </label>
                  <button type="button" className="shrink-0 rounded-lg border border-[#C9C5FF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#080F35] hover:border-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer transition-colors" onClick={()=>refreshModels(value=>value+1)}>刷新模型</button>
                </div>
                {(modelError || (models && !models.selected)) && <p role="alert" className="rounded-lg border border-[#080F35] bg-[#080F35] px-2.5 py-1.5 text-[11px] text-white">{modelError || '请在模型场景控制中为 BOSS 职位分析启用可用模型。'}</p>}
                <p className="text-[11px] leading-snug text-[#080F35]/58">可在设置的「模型场景控制 → BOSS 职位分析」配置默认和可选模型。</p>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
                {pendingId===selected.id ? (
                  <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-2.5 text-xs text-[#080F35]/58">
                    <LoaderCircle size={20} className="animate-spin text-[#0131CD]" />
                    <span>正在使用 OpenCode 深度分析岗位…</span>
                  </div>
                ) : result?.error ? (
                  <div role="alert" className="rounded-xl border border-[#080F35] bg-[#080F35] px-3.5 py-3 text-xs leading-relaxed text-white">
                    {result.error}
                  </div>
                ) : result?.analysis ? (
                  <p className="whitespace-pre-wrap break-words text-[14px] leading-[1.8] text-[#080F35]/88">
                    {result.analysis}
                  </p>
                ) : (
                  <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-3 text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#C9C5FF] bg-[#E8EFFF] text-[#0131CD]">
                      <Sparkles size={20} />
                    </div>
                    <p className="max-w-[240px] text-xs leading-relaxed text-[#080F35]/58">
                      当前职位尚未生成 AI 分析，点击下方按钮或卡片顶部的「AI 分析职位」即可在此侧窗查看结果。
                    </p>
                    <button
                      type="button"
                      disabled={!!pendingId||!selected.jdText?.trim()||!models?.selected}
                      onClick={()=>void analyze(selected)}
                      className="rounded-lg bg-[#0131CD] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#080F35] disabled:opacity-45 cursor-pointer transition-colors"
                    >
                      立即 AI 分析
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 右下角收起/展开悬浮胶囊按钮栈 */}
          <div className="pointer-events-auto flex flex-col items-center gap-2 rounded-full border border-[#C9C5FF] bg-white/95 p-1.5 shadow-[0_6px_20px_rgba(8,15,53,0.12)] backdrop-blur-xs">
            <button
              type="button"
              onClick={()=>setAnalysisOpen(v=>!v)}
              title={analysisOpen ? '收起 AI 分析侧窗' : '打开 AI 分析侧窗'}
              aria-label={analysisOpen ? '收起 AI 分析侧窗' : '打开 AI 分析侧窗'}
              aria-expanded={analysisOpen}
              className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-all cursor-pointer ${
                analysisOpen
                  ? 'border-[#0131CD] bg-[#E8EFFF] text-[#0131CD]'
                  : 'border-[#E8EFFF] bg-white text-[#080F35]/72 hover:border-[#C9C5FF] hover:bg-[#E8EFFF] hover:text-[#0131CD]'
              }`}
            >
              {pendingId===selected.id ? (
                <LoaderCircle size={16} className="animate-spin text-[#0131CD]" />
              ) : (
                <Sparkles size={16} />
              )}
              {result?.analysis && !analysisOpen && (
                <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-[#080F35] bg-[#B9FC01]" title="已有 AI 分析结果" />
              )}
            </button>
            <button
              type="button"
              onClick={()=>setAnalysisOpen(v=>!v)}
              title={analysisOpen ? '收起侧边窗口' : '展开侧边窗口'}
              aria-label={analysisOpen ? '收起侧边窗口' : '展开侧边窗口'}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0131CD] text-white shadow-xs transition-colors hover:bg-[#080F35] cursor-pointer"
            >
              {analysisOpen ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
            </button>
          </div>
        </aside>
      </> : <div className="flex flex-1 items-center justify-center p-8 text-sm text-[#080F35]/58">选择职位查看详情和 AI 分析。</div>}
    </article>
  </div>;
}

type SubTab = (typeof subTabs)[number]['id'];

/** BOSS直聘：小红书风格岗位发现与智能采集工作台 */
export function BossWorkspace({ active = true }: { active?: boolean }) {
  // 二级导航 Tab
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('discover');
  const [jobDetailTab, setJobDetailTab] = useState<'jd' | 'company'>('jd');
  const [jumpCompanyTarget, setJumpCompanyTarget] = useState<CompanyJumpTarget | null>(null);
  const jumpToCompany = useCallback((job: BossJobItem) => {
    setJumpCompanyTarget({
      name: job.company,
      fullName: job.registration?.['企业名称'] || job.company,
      companyUrl: job.companyUrl,
      nonce: Date.now(),
    });
    setActiveSubTab('company');
  }, []);
  const [companyModels, setCompanyModels] = useState<BossModelCatalog | null>(null);
  const [companyModelError, setCompanyModelError] = useState('');
  const [companyModelRefresh, setCompanyModelRefresh] = useState(0);
  useEffect(() => {
    if (!active || activeSubTab !== 'company') return;
    let cancelled = false;
    setCompanyModelError('');
    setCompanyModels(null);
    void bossRequest('models?scene=company')
      .then((catalog: BossModelCatalog) => {
        if (!cancelled) setCompanyModels(catalog);
      })
      .catch((error) => {
        if (!cancelled) setCompanyModelError(error instanceof Error ? error.message : '模型加载失败');
      });
    return () => { cancelled = true; };
  }, [active, activeSubTab, companyModelRefresh]);

  // 授权状态管理
  const [auth, setAuth] = useState<{
    status: string;
    message: string;
    user?: string;
    desktopUrl?: string;
  }>({
    status: 'checking',
    message: '正在检测登录状态',
  });
  const [opening, setOpening] = useState(false);
  const [authNotice, setAuthNotice] = useState<string>('');
  const checkingRef = useRef(false);

  // 职位候选池与筛选状态（参考小红书 WorkflowPanel）
  const [jobs,setJobs]=useState<BossJobItem[]>([]);
  const [selectedJobId,setSelectedJobId]=useState('');
  const [task,setTask]=useState<CaptureTask>({status:'idle',message:'等待采集'});
  const [bounds,setBounds]=useState(()=>{
    const defaults={limit:20,mode:"quick" as "quick"|"deep",skipExisting:false};
    try {
      const {limit,mode,skipExisting}=JSON.parse(localStorage.getItem('boss_capture_bounds') || '{}');
      if(Number.isInteger(limit) && limit>=1 && limit<=150) return {limit:Number(limit),mode:mode==="deep"?"deep" as const:"quick" as const,skipExisting:skipExisting===true};
    }catch { /* Storage may be unavailable. */ }
    return defaults;
  });
  const [limits,setLimits]=useState(bounds);
  const saveBounds=()=>{
    setBounds(limits);
    try {localStorage.setItem('boss_capture_bounds',JSON.stringify(limits));} catch { /* retain in memory */ }
  };
  const running=task.status==='running';
  const revision=useRef(0);
  const syncPool=useCallback(async(action='workflow', payload?:unknown)=>{
    const seq=++revision.current;
    try{
      const data=await bossRequest(action,payload);
      if(seq===revision.current && Array.isArray(data.jobs)) {
        setJobs(data.jobs);
        setTask(data.task);
      }
    }catch(e){if(seq===revision.current)setAuthNotice(e instanceof Error?e.message:'职位库连接失败');}
  },[]);
  useEffect(()=>{
    if(!active)return;
    void syncPool();
    const timer=setInterval(()=>{if(!document.hidden)void syncPool();},running?2500:20000);
    return ()=>clearInterval(timer);
  },[active,running,syncPool]);
  const [filter, setFilter] = useState<string>('all');
  const [query, setQuery] = useState('');

  // 采集规则与弹窗配置
  const [rules, setRules] = useState<BossRules>(() => {
    try {
      const saved = localStorage.getItem('boss_talent_rules_v3');
      if (saved) {
        const old = JSON.parse(saved);
        const next: BossRules = {...defaultRules, keyword:old.mode === 'home' ? '' : old.keyword || ''};
        for (const key of filterKeys) next[key] = catalog[key].find(o=>o.code===old[key] || o.name===old[key])?.code || '';
        return next;
      }
    } catch {}
    return defaultRules;
  });
  const [configModalOpen, setConfigModalOpen] = useState(false);

  // 采集运行状态
  const [draft,setDraft] = useState(rules);
  const [busy,setBusy] = useState(false);
  const [resetKey,setResetKey] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem('boss_talent_rules_v3', JSON.stringify(rules));
    } catch {}
  }, [rules]);

  // 检测独立浏览器会话状态
  const refreshAuth = useCallback(async (isManual = false) => {
    if (checkingRef.current) return;
    checkingRef.current = true;
    try {
      const res = await fetch('/social-app/api/boss/state', {
        headers: { 'x-social-request': '1' },
        signal: AbortSignal.timeout(7000),
      });
      if (res.ok) {
        const data = await res.json();
        setAuth(data);
        if (isManual) {
          setAuthNotice(data.message || '检测完成');
          setTimeout(() => setAuthNotice(''), 3000);
        }
      } else {
        throw new Error('状态接口不可用');
      }
    } catch {
      setAuth({status:'unknown', message:'登录检测失败'});
      if (isManual) {
        setAuthNotice('登录检测失败，请检查浏览器连接后重试');
        setTimeout(() => setAuthNotice(''), 3000);
      }
    } finally {
      checkingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (active) {
      void refreshAuth();
      const timer = setInterval(() => { if (!document.hidden) void refreshAuth(); }, 15000);
      return () => clearInterval(timer);
    }
  }, [active, refreshAuth]);

  // 打开独立沙箱浏览器
  const openBrowser = async () => {
    setOpening(true);
    setAuthNotice('');
    try {
      const res = await fetch('/social-app/api/boss/open', {
        method: 'POST',
        headers: { 'x-social-request': '1' },
      });
      const data = await res.json();
      if (res.ok) {
        setAuthNotice(data.message || 'BOSS直聘独立浏览器已打开并置前');
        await refreshAuth();
      } else {
        setAuthNotice(data.error || '授权浏览器启动失败，请重试');
      }
    } catch {
      setAuthNotice('独立浏览器连接失败，请检查代理服务后重试');
    } finally {
      setOpening(false);
      setTimeout(() => setAuthNotice(''), 4000);
    }
  };

  const selectSubTab = (tab: SubTab) => {
    setActiveSubTab(tab);
  };

  const [selectedTaskId,setSelectedTaskId]=useState<string|null>(null);
  const taskFolders=useMemo(()=>{
    const groups=new Map<string,{id:string;task?:BossJobItem['captureTask'];jobs:BossJobItem[];displayTime:number}>();
    for(const job of jobs){
      const id=job.captureTask?.id || 'legacy';
      const jobTime=job.captureTask?.startedAt ?? (job.visitedAt ? new Date(job.visitedAt).getTime() : 0);
      const existing=groups.get(id);
      if(!existing){
        groups.set(id,{id,task:job.captureTask,jobs:[job],displayTime:Number.isFinite(jobTime)?jobTime:0});
      }else{
        existing.jobs.push(job);
        if(Number.isFinite(jobTime)&&jobTime>existing.displayTime)existing.displayTime=jobTime;
      }
    }
    return [...groups.values()].sort((a,b)=>(b.task?.startedAt ?? b.displayTime)-(a.task?.startedAt ?? a.displayTime));
  },[jobs]);
  const activeFolder=taskFolders.find(folder=>folder.id===selectedTaskId) ?? taskFolders[0];
  const folderJobs=activeFolder?.jobs;
  // 过滤后的岗位流（仅按关键词搜索，已移除待研判状态筛选行）
  const filteredJobs = useMemo(() => {
    return (folderJobs ?? []).filter((job) => {
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        job.title.toLowerCase().includes(q) ||
        (job.company ?? '').toLowerCase().includes(q) ||
        (job.city ?? '').toLowerCase().includes(q) ||
        job.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [folderJobs, query]);

  // 当前所选中的岗位实体
  const selectedJob = useMemo(() => {
    return filteredJobs.find((j) => j.id === selectedJobId) || filteredJobs[0];
  }, [jobs, selectedJobId, filteredJobs]);



  const handleTriggerStart = async (closeModal=false,current=false) => {
    if(busy || running)return;
    const params=closeModal?draft:rules;
    if(closeModal){saveBounds();setRules(params);setConfigModalOpen(false);}
    setBusy(true);
    setAuthNotice('');
    try {await syncPool('start',{rules:params,current,...(closeModal?limits:bounds)});}
    finally {setBusy(false);}
  };
  const handleReview=async(id:string,status:BossJobItem['status'])=>{
    try{await bossRequest('review',{id,status});await syncPool();}
    catch(e){setAuthNotice(e instanceof Error?e.message:'保存失败');}
  };

  if (!active) return null;

  return (
    <div className="boss-workspace space-y-4">
      {/* 1:1 复刻图 2 的二级 Tab 导航顶栏与授权状态 */}
      <div className="xhs-workspace-toolbar">
        <div
          className="xhs-workspace-tabs"
          role="tablist"
          aria-label="BOSS直聘二级工作区"
          onKeyDown={(event) => {
            const index = subTabs.findIndex((t) => t.id === activeSubTab);
            const next =
              event.key === 'ArrowRight'
                ? (index + 1) % subTabs.length
                : event.key === 'ArrowLeft'
                ? (index + subTabs.length - 1) % subTabs.length
                : -1;
            if (next < 0) return;
            event.preventDefault();
            selectSubTab(subTabs[next].id);
            document.getElementById(`boss-workspace-tab-${subTabs[next].id}`)?.focus();
          }}
        >
          {subTabs.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`boss-workspace-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`boss-workspace-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => selectSubTab(tab.id)}
                className={`xhs-subnav-btn ${isSelected ? 'is-active' : ''}`}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 右侧授权状态体系（1:1 图 2 高度对齐） */}
        <div className="xhs-workspace-auth">
          <div className="xhs-auth-divider" aria-hidden="true" />
          <span role="status" className="xhs-auth-label">
            授权状态：
            <strong title={auth.message}
              className={`auth-status-tag ${
                auth.status === 'logged-in'
                  ? 'is-logged-in'
                  : auth.status === 'checking'
                  ? 'is-checking'
                  : auth.status === 'unknown'
                  ? 'is-unknown'
                  : 'is-not-logged-in'
              }`}
            >
              {auth.status === 'logged-in'
                ? (auth.user ? `已登录 (${auth.user})` : '已登录')
                : auth.status === 'checking'
                ? '正在检测…'
                : auth.status === 'unknown'
                ? '暂无法确认'
                : '未登录'}
            </strong>
          </span>

          {/* 授权登录胶囊按钮 */}
          <button
            type="button"
            onClick={openBrowser}
            disabled={opening || running}
            className="xhs-auth-login-pill"
            title="打开 BOSS直聘 隔离沙箱浏览器并完成授权"
          >
            <span>{opening ? '正在打开…' : '授权登录'}</span>
            <ArrowUpRight size={14} className="shrink-0" />
          </button>

          {/* 重新检测胶囊按钮 */}
          <button
            type="button"
            onClick={() => void refreshAuth(true)}
            className="xhs-auth-refresh-pill"
            title="重新检测 BOSS直聘 登录凭证与会话状态"
          >
            <RotateCw size={13} className={`shrink-0 text-[#080F35]/58 ${opening ? 'animate-spin' : ''}`} />
            <span>重新检测</span>
          </button>
        </div>
      </div>

      {/* 授权与采集操作通知反馈 */}
      {authNotice && (
        <div
          role="status"
          className="rounded-xl border border-[#C9C5FF] bg-[#B9FC01] px-4 py-2.5 text-xs font-semibold text-[#080F35] shadow-2xs transition-all flex items-center justify-between"
        >
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#B9FC01] animate-ping" />
            <span>{authNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setAuthNotice('')}
            className="text-[#080F35] hover:text-[#080F35] text-xs font-bold"
          >
            关闭
          </button>
        </div>
      )}

      {/* ====================================================================
          Tab 1: 内容工作台（1:1 参考小红书 WorkflowPanel 布局与采集逻辑）
          ==================================================================== */}
      <section
        id="boss-workspace-panel-discover"
        role="tabpanel"
        aria-labelledby="boss-workspace-tab-discover"
        hidden={activeSubTab !== 'discover'}
        className="space-y-4"
      >
        {/* 顶部主卡片：岗位发现与智能采集（紧凑三栏布局，防穿模） */}
        <div className="rounded-2xl border border-[#C9C5FF]/90 bg-[#E8EFFF] p-1 shadow-sm overflow-hidden">
          <div className="flex flex-col lg:flex-row items-stretch rounded-[14px] bg-white/85 backdrop-blur-xl border border-white/80 overflow-hidden">

            {/* 左栏：标题描述 + 筛选参数胶囊 + 2xl 以上安全流式小插画 */}
            <div className="flex-1 min-w-0 px-4 py-3 lg:px-5 lg:py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1 flex flex-col justify-between gap-2.5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF]/80 flex items-center justify-center text-[#0131CD] shadow-2xs shrink-0">
                    <BossZhipinBrandIcon size={20} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-xl font-black text-[#080F35] tracking-tight leading-tight">
                      岗位发现与智能采集
                    </h2>
                    <p className="mt-0.5 text-[11.5px] text-[#080F35]/58 font-medium truncate">
                      后台采集使用独立桌面。首次登录后请关闭 BOSS 专用窗口，再开始采集。
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {filterKeys.map(key=><button type="button" key={key} onClick={()=>{setLimits(bounds);setDraft(rules);setConfigModalOpen(true);}}
                    className="rounded-full border border-[#C9C5FF] bg-white px-2.5 py-1 text-xs hover:border-[#0131CD] cursor-pointer transition-colors">
                    {filterLabels[key]} · <strong className="text-[#0131CD]">{catalog[key].find(o=>o.code===rules[key])?.name || '不限'}</strong>
                  </button>)}
                  {rules.keyword && <span className="rounded-full bg-[#E8EFFF] px-2.5 py-1 text-xs text-[#080F35]">{rules.keyword}</span>}
                </div>
              </div>

              <BossDiscovery3DIllustration className="hidden 2xl:block w-28 h-20 shrink-0 pointer-events-none select-none opacity-90" />
            </div>

            {/* 中栏：采集参数配置与开始后台采集主按钮 */}
            <div className="w-full lg:w-[230px] xl:w-[250px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#C9C5FF]/60 px-4 py-3 flex flex-col justify-center gap-2 bg-white/60">
              <button
                type="button"
                onClick={() => {setLimits(bounds);setDraft(rules);setConfigModalOpen(true);}}
                className="w-full min-h-[38px] rounded-xl bg-white hover:bg-[#E8EFFF] text-[#080F35] font-bold px-3.5 py-1.5 border border-[#C9C5FF]/90 shadow-2xs transition-all flex items-center justify-between cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <SlidersHorizontal size={15} className="text-[#0131CD] group-hover:rotate-45 transition-transform" />
                  <span className="text-[13px] font-bold text-[#080F35]">采集参数配置</span>
                </div>
                <ChevronRight size={15} className="text-[#080F35]/45 group-hover:text-[#080F35]/72 group-hover:translate-x-0.5 transition-all" />
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => running ? syncPool('stop',{}) : handleTriggerStart(false)}
                className={`w-full min-h-[42px] rounded-xl font-black px-4 py-2 shadow-sm transition-all flex items-center justify-between cursor-pointer active:scale-[0.99] select-none ${
                  busy
                    ? 'bg-[#B9FC01] text-[#080F35] shadow-[#080F35]/25 animate-pulse'
                    : 'bg-[#0131CD] hover:bg-[#080F35] text-white shadow-[#0131CD]/25'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                <div className="flex items-center gap-2">
                  <Play size={15} className="fill-current stroke-current" />
                  <span className="text-sm font-extrabold tracking-wide">
                    {busy ? '正在连接…' : running ? '停止采集' : '开始后台采集'}
                  </span>
                </div>
                <ChevronRight size={16} className="opacity-80" />
              </button>
            </div>

            {/* 右栏：直接采集当前搜索页与采集进度/状态 */}
            <div className="w-full lg:w-[270px] xl:w-[310px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#C9C5FF]/60 px-4 py-3 flex flex-col justify-center gap-1.5 bg-[#E8EFFF]/35">
              <div className="flex items-center justify-between gap-2">
                {!running ? (
                  <button type="button" disabled={busy} onClick={()=>handleTriggerStart(false,true)} className="text-xs text-[#0131CD] font-bold hover:underline cursor-pointer">
                    直接采集当前搜索页
                  </button>
                ) : (
                  <span className="text-xs font-bold text-[#0131CD]">后台采集中</span>
                )}
              </div>
              <p className="text-[11px] leading-snug text-[#080F35]/58">直接采集当前搜索页会在可见窗口切换标签，可能打断前台操作。</p>
              <div role="status" className="space-y-1 text-[11px] leading-snug text-[#080F35]/72">
                <span className={task.status==='error'?'font-bold text-[#080F35] underline decoration-dashed':''}>{task.message}</span>
                <CaptureProgress task={task}/>
                {task.batch ? <p className="tabular-nums">第 {task.batch} 批 · 发现 {task.found} · 新增 {task.added} · 更新 {task.updated} · 详情待补采 {task.pendingDetail ?? 0} · 跳过 {task.skipped}</p>:null}
              </div>
            </div>

          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(300px,35%)_1fr] lg:items-stretch">
          <section className="flex flex-col rounded-2xl border border-[#C9C5FF] bg-white p-4 shadow-2xs lg:h-[76vh] lg:min-h-[580px]">
            <div className="flex shrink-0 items-center justify-between pb-3">
              <h2 className="text-[15px] font-bold text-[#080F35]">候选岗位</h2>
              <span className="rounded-full bg-[#E8EFFF] px-2.5 py-0.5 text-xs font-semibold text-[#0131CD] tabular-nums">{filteredJobs.length} / {folderJobs?.length ?? 0}</span>
            </div>
            {!!taskFolders.length && <nav aria-label="采集任务目录" className="mb-3 max-h-60 shrink-0 space-y-2 overflow-auto pr-0.5">
              {taskFolders.map(folder=>{
                const params=new URLSearchParams(folder.task?.searchURL?.split('?')[1] ?? '');
                const savedRules=folder.task?.rules ?? {};
                const details=filterKeys.map(key=>{
                  const code=savedRules[key] || params.get(key);
                  return code && code!=='100010000' ? filterLabels[key]+'：'+(catalog[key].find(item=>item.code===code)?.name ?? code) : '';
                }).filter(Boolean);
                const keyword=savedRules.keyword || params.get('query');
                if(keyword)details.unshift('关键词：'+keyword);
                const timeLabel=folder.displayTime
                  ? new Date(folder.displayTime).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})
                  : '历史采集';
                const modeLabel=folder.task ? (folder.task.mode==='deep'?'深度采集':'快速采集') : '历史采集';
                const active=folder.id===activeFolder?.id;
                return <div key={folder.id} className={`rounded-xl border transition-colors ${active?'border-2 border-[#0131CD] bg-[#E8EFFF]':'border-[#C9C5FF] bg-white hover:bg-[#E8EFFF]/45'}`}>
                  <button type="button" aria-expanded={active} className="block w-full break-words px-3 py-2.5 text-left cursor-pointer" onClick={()=>{setSelectedTaskId(folder.id);}}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#080F35]">{active?'▾':'▸'} {timeLabel}</span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${active?'bg-[#0131CD] text-white':'bg-[#E8EFFF] text-[#0131CD]'}`}>{folder.jobs.length} 个职位</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-[#080F35]">
                      <span className="rounded border border-[#C9C5FF] bg-white px-1.5 py-0.5 text-[#0131CD] font-semibold">
                        抓取时间：{timeLabel}
                      </span>
                      <span className="rounded border border-[#C9C5FF] bg-white px-1.5 py-0.5">
                        {modeLabel}{folder.task?.limit ? ` · 上限 ${folder.task.limit}` : ''}
                      </span>
                      {details.length > 0 ? details.map(item=>(
                        <span key={item} className="rounded bg-white px-1.5 py-0.5 border border-[#C9C5FF] text-[#080F35]">{item}</span>
                      )) : (
                        <span className="rounded bg-white px-1.5 py-0.5 border border-[#C9C5FF] text-[#080F35]/72">
                          {folder.task ? (folder.task.searchURL ? '抓取参数：不限' : '抓取参数：当前搜索页') : '抓取参数：早期采集'}
                        </span>
                      )}
                    </div>
                  </button>
                </div>;
              })}
            </nav>}
            <div className="mb-3 shrink-0">
              <input aria-label="搜索候选岗位" placeholder="职位、公司、城市、技能" className="min-w-0 w-full rounded-lg border border-[#C9C5FF]/80 bg-[#FAFBFD] p-2 text-xs text-[#080F35] focus:border-[#0131CD] focus:bg-white focus:outline-none" value={query} onChange={e=>setQuery(e.target.value)}/>
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
              {filteredJobs.map(job=>(
                <div key={job.id} className={'rounded-xl border transition-colors '+(selectedJob?.id===job.id?'bg-[#E8EFFF] border-[#0131CD]':'border-[#E8EFFF] hover:border-[#C9C5FF]')}>
                  <button type="button" aria-pressed={selectedJob?.id===job.id} onClick={()=>setSelectedJobId(job.id)} className="block w-full px-3 pt-3 pb-1 text-left">
                    <span className="flex flex-wrap justify-between gap-1">
                      <strong className="break-words text-sm text-[#080F35]">{job.title}</strong>
                      <span className={job.salary?'text-sm font-semibold text-[#0131CD]':'text-xs text-[#080F35]/58'}>{job.salary || '薪资未采集'}</span>
                    </span>
                  </button>
                  <div className="my-1 flex flex-wrap items-center gap-1.5 px-3 text-xs text-[#080F35]">
                    {job.company && (
                      <button
                        type="button"
                        onClick={()=>jumpToCompany(job)}
                        title="点击跳转到「公司研判」对应卡片"
                        className="inline-flex items-center gap-1 rounded-md border border-[#C9C5FF] bg-white px-2 py-0.5 text-xs font-semibold text-[#0131CD] hover:border-[#0131CD] hover:bg-[#0131CD] hover:text-white transition-colors cursor-pointer"
                      >
                        <Building2 size={11.5} className="shrink-0" />
                        <span>{job.company}</span>
                      </button>
                    )}
                    {[job.city,job.experience,job.degree].filter(Boolean).length > 0 && (
                      <span className="font-medium text-[#080F35]">{[job.city,job.experience,job.degree].filter(Boolean).join(' · ')}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1 px-3 pb-2 text-xs">
                    <button type="button" className="rounded px-2 py-1 text-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer" onClick={()=>handleReview(job.id,job.status==='favorited'?'pending':'favorited')}>{job.status==='favorited'?'取消收藏':'收藏'}</button>
                    <button type="button" disabled={running} className="rounded px-2 py-1 text-[#080F35] hover:bg-[#080F35] hover:text-white disabled:opacity-40 cursor-pointer transition-colors" onClick={()=>{
                      if(window.confirm('删除「'+job.title+'」采集记录？')) void syncPool('remove',{id:job.id});
                    }}>删除</button>
                  </div>
                </div>
              ))}
              {!filteredJobs.length && <p className="text-sm text-slate-500 py-6">{jobs.length?'没有匹配的岗位':'暂无真实职位，请先登录并开始采集。'}</p>}
            </div>
          </section>
          {selectedJob ? (
            <article key={selectedJob.id} className="min-w-0 flex flex-col overflow-hidden rounded-2xl border border-[#C9C5FF] bg-white shadow-2xs lg:h-[76vh] lg:min-h-[580px]">
              <header className="shrink-0 border-b border-[#C9C5FF] bg-gradient-to-b from-[#E8EFFF]/70 to-white px-5 py-5 sm:px-7 sm:py-6">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                    <h2 className="min-w-0 break-words text-[24px] sm:text-[28px] font-extrabold tracking-tight text-[#080F35] leading-snug">{selectedJob.title}</h2>
                    {!!selectedJob.companyInfo?.length && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {selectedJob.companyInfo.map((info, idx) => (
                          <span key={idx} className="rounded-lg border border-[#C9C5FF] bg-[#E8EFFF] px-2.5 py-0.5 text-xs font-bold text-[#0131CD]">{info}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <a className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#C9C5FF] bg-white px-4 py-1.5 text-sm font-semibold text-[#0131CD] transition-colors hover:bg-[#E8EFFF]" href={selectedJob.url} target="_blank" rel="noreferrer">查看原职位 ↗</a>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5">
                  <strong className="text-[22px] font-extrabold tracking-tight text-[#0131CD] tabular-nums">{selectedJob.salary || '薪资未采集'}</strong>
                  <p className="text-[15.5px] font-semibold text-[#080F35]">{[selectedJob.company, selectedJob.city, selectedJob.experience, selectedJob.degree].filter(Boolean).join(' · ')}</p>
                </div>
                {/* 双 Tab 切换行：第一个 Tab 放职位描述，第二个 Tab 放公司信息 */}
                <div role="tablist" aria-label="职位详情分类" className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    role="tab"
                    id="boss-job-detail-tab-jd"
                    aria-selected={jobDetailTab === 'jd'}
                    onClick={() => setJobDetailTab('jd')}
                    className={`rounded-xl border px-4 py-2 text-sm font-bold transition-all cursor-pointer ${
                      jobDetailTab === 'jd'
                        ? 'border-[#0131CD] bg-[#0131CD] text-white shadow-xs'
                        : 'border-[#C9C5FF] bg-white text-[#080F35] hover:border-[#0131CD] hover:bg-[#E8EFFF] hover:text-[#0131CD]'
                    }`}
                  >
                    职位描述
                  </button>
                  <button
                    type="button"
                    role="tab"
                    id="boss-job-detail-tab-company"
                    aria-selected={jobDetailTab === 'company'}
                    onClick={() => setJobDetailTab('company')}
                    className={`rounded-xl border px-4 py-2 text-sm font-bold transition-all cursor-pointer ${
                      jobDetailTab === 'company'
                        ? 'border-[#0131CD] bg-[#0131CD] text-white shadow-xs'
                        : 'border-[#C9C5FF] bg-white text-[#080F35] hover:border-[#0131CD] hover:bg-[#E8EFFF] hover:text-[#0131CD]'
                    }`}
                  >
                    公司信息
                  </button>
                </div>
              </header>

              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
                {jobDetailTab === 'jd' ? (
                  <div role="tabpanel" aria-labelledby="boss-job-detail-tab-jd" className="space-y-6">
                    {(selectedJob.address || !!selectedJob.benefits?.length) && (
                      <section className="rounded-2xl border border-[#C9C5FF] bg-[#E8EFFF]/60 px-4 py-3.5 space-y-3">
                        {selectedJob.address && (
                          <div className="flex flex-wrap items-baseline gap-3 text-[15px] leading-relaxed text-[#080F35]">
                            <strong className="shrink-0 text-sm font-bold tracking-wide text-[#0131CD]">工作地址</strong>
                            <span className="break-words font-medium text-[#080F35]">{selectedJob.address}</span>
                          </div>
                        )}
                        {!!selectedJob.benefits?.length && (
                          <div className={`flex flex-wrap items-start gap-3 ${selectedJob.address ? 'border-t border-[#C9C5FF]/70 pt-3' : ''}`}>
                            <strong className="shrink-0 pt-1 text-sm font-bold tracking-wide text-[#0131CD]">职位福利</strong>
                            <ul className="flex flex-wrap gap-2">
                              {selectedJob.benefits.map(benefit => (
                                <li key={benefit} className="rounded-lg border border-[#C9C5FF] bg-white px-3 py-1 text-[13.5px] font-semibold text-[#080F35]">{benefit}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </section>
                    )}

                    {!!selectedJob.tags.length && (
                      <ul aria-label="职位标签" className="flex flex-wrap gap-2">
                        {selectedJob.tags.map((tag, index) => (
                          <li key={index} className="rounded-full border border-[#C9C5FF] bg-[#E8EFFF] px-3.5 py-1 text-[13.5px] font-semibold text-[#0131CD]">{tag}</li>
                        ))}
                      </ul>
                    )}

                    <section className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="flex items-center gap-2 text-[17px] font-bold tracking-tight text-[#080F35]">
                          <span className="h-4 w-1 rounded-full bg-[#0131CD]" aria-hidden="true" />
                          职位描述
                        </h3>
                        <span className="rounded-full border border-[#C9C5FF] bg-[#E8EFFF] px-3 py-0.5 text-xs font-semibold text-[#0131CD]">{selectedJob.detailSource === 'detail' ? '职位详情页' : '搜索页摘要'}</span>
                      </div>
                      <div className="rounded-2xl border border-[#C9C5FF] bg-white px-5 py-4.5">
                        <p className="whitespace-pre-wrap break-words text-[15.5px] sm:text-[16px] leading-[1.9] text-[#080F35]">{formatBossDescription(selectedJob.jdText) || '暂无职位描述，可查看原职位。'}</p>
                      </div>
                    </section>

                    {(selectedJob.visitedAt || selectedJob.deepStatus) && (
                      <footer className="flex flex-wrap gap-x-4 gap-y-1 border-t border-[#E8EFFF] pt-4 text-[13px] font-medium text-[#080F35]">
                        {selectedJob.visitedAt && <time dateTime={selectedJob.visitedAt}>采集于 {new Date(selectedJob.visitedAt).toLocaleString()}</time>}
                        {selectedJob.deepStatus && <span className="text-[#0131CD]">{selectedJob.deepStatus}</span>}
                      </footer>
                    )}
                  </div>
                ) : (
                  <div role="tabpanel" aria-labelledby="boss-job-detail-tab-company" className="space-y-5 break-words text-[15.5px] leading-[1.85] text-[#080F35]">
                    {!(selectedJob.companyProfile || selectedJob.companyUrl || !!selectedJob.companyInfo?.length || !!selectedJob.companyAddresses?.length || !!Object.keys(selectedJob.registration ?? {}).length) && (
                      <div className="rounded-2xl border border-dashed border-[#C9C5FF] bg-[#E8EFFF]/45 p-6 text-center text-[15px] font-medium text-[#080F35]">
                        暂未采集到该职位的公司扩展信息，可通过深度采集补充。
                      </div>
                    )}

                    {(!!selectedJob.benefits?.length || !!selectedJob.companyProfile?.benefits?.length || !!selectedJob.companyProfile?.workingHours?.length) && (() => {
                      const mergedBenefits = Array.from(new Set([...(selectedJob.companyProfile?.benefits ?? []), ...(selectedJob.benefits ?? [])]));
                      return (
                        <section className="rounded-2xl border border-[#C9C5FF] bg-white p-5 space-y-3.5">
                          <h3 className="flex items-center gap-2 text-[17px] font-bold text-[#080F35]">
                            <span className="h-4 w-1 rounded-full bg-[#0131CD]" aria-hidden="true" />
                            <span>企业福利与工作时间</span>
                          </h3>
                          {!!selectedJob.companyProfile?.workingHours?.length && (
                            <div className="rounded-xl border border-[#E8EFFF] bg-[#E8EFFF]/45 px-4 py-2.5 text-[15px] font-medium text-[#080F35]">
                              <strong className="mr-2 font-bold text-[#0131CD]">工作时间及安排</strong>
                              <span>{selectedJob.companyProfile.workingHours.join(' · ')}</span>
                            </div>
                          )}
                          {!!mergedBenefits.length && (
                            <div className="flex flex-wrap gap-2">
                              {mergedBenefits.map((b) => (
                                <span key={b} className="rounded-lg border border-[#C9C5FF] bg-[#E8EFFF]/65 px-3 py-1 text-[13.5px] font-semibold text-[#080F35]">
                                  {b}
                                </span>
                              ))}
                            </div>
                          )}
                        </section>
                      );
                    })()}

                    {!!selectedJob.companyAddresses?.length && (
                      <section className="rounded-2xl border border-[#C9C5FF] bg-white p-5 space-y-3">
                        <h3 className="flex items-center gap-2 text-[17px] font-bold text-[#080F35]">
                          <span className="h-4 w-1 rounded-full bg-[#0131CD]" aria-hidden="true" />
                          <span>办公地址</span>
                        </h3>
                        <ul className="list-disc space-y-1.5 pl-5 text-[15px] font-medium text-[#080F35]">{selectedJob.companyAddresses.map(address => <li key={address}>{address}</li>)}</ul>
                      </section>
                    )}

                    {(selectedJob.companyProfile?.introduction || !!selectedJob.companyProfile?.products?.length) && (
                      <section className="rounded-2xl border border-[#C9C5FF] bg-white p-5 space-y-4">
                        <h3 className="flex items-center gap-2 text-[17px] font-bold text-[#080F35]">
                          <span className="h-4 w-1 rounded-full bg-[#0131CD]" aria-hidden="true" />
                          <span>公司简介</span>
                        </h3>
                        {selectedJob.companyProfile?.introduction && (
                          <p className="whitespace-pre-wrap text-[15.5px] leading-[1.9] text-[#080F35]">{formatBossDescription(selectedJob.companyProfile.introduction)}</p>
                        )}
                        {!!selectedJob.companyProfile?.products?.length && (
                          <div className={selectedJob.companyProfile?.introduction ? 'border-t border-[#E8EFFF] pt-3.5' : ''}>
                            <div className="mb-2 text-[15px] font-bold text-[#0131CD]">产品介绍</div>
                            <ul className="list-disc space-y-1.5 pl-5 text-[15px] font-medium leading-relaxed text-[#080F35]">{selectedJob.companyProfile.products.map(product => <li key={product}>{product}</li>)}</ul>
                          </div>
                        )}
                      </section>
                    )}

                    {selectedJob.companyProfile?.recruitment && (() => {
                      const {total, categories} = selectedJob.companyProfile.recruitment;
                      return (
                        <section className="space-y-3 rounded-2xl border border-[#C9C5FF] bg-white p-5">
                          <h3 className="flex items-center gap-2 text-[17px] font-bold text-[#080F35]">
                            <span className="h-4 w-1 rounded-full bg-[#0131CD]" aria-hidden="true" />
                            公司招聘职位
                          </h3>
                          <p className="text-[15px] font-medium text-[#080F35]">{total > 0 ? "网站显示 "+total+" 个在招职位 · " : ""}{categories.length ? "已读取 "+categories.length+" 个职位类型" : "暂未读到职位类型"}</p>
                          {!!categories.length && <ul className="flex flex-wrap gap-2">{categories.map(({name,count}) => <li key={name} className="rounded-lg border border-[#C9C5FF] bg-[#E8EFFF]/65 px-3.5 py-1.5 text-[13.5px] font-semibold text-[#080F35]">{name} {count}</li>)}</ul>}
                        </section>
                      );
                    })()}

                    {(!!selectedJob.companyProfile?.photoCount || !!selectedJob.companyProfile?.photoLinks?.length) && (
                      <section className="rounded-2xl border border-[#C9C5FF] bg-white p-5">
                        <h3 className="mb-2.5 flex items-center gap-2 text-[17px] font-bold text-[#080F35]">
                          <span className="h-4 w-1 rounded-full bg-[#0131CD]" aria-hidden="true" />
                          公司相册
                        </h3>
                        <p className="text-[14px] font-medium text-[#080F35]">原页检测到 {selectedJob.companyProfile.photoCount ?? 0} 个图片项</p>
                        {!!selectedJob.companyProfile.photoLabels?.length && <p className="mt-1 text-[14px] text-[#080F35]">{selectedJob.companyProfile.photoLabels.join(' · ')}</p>}
                        {!!selectedJob.companyProfile.photoLinks?.length && <ul className="mt-3 flex flex-wrap gap-3">{selectedJob.companyProfile.photoLinks.filter(url => /^https:\/\//.test(url)).map((url, index) => (
                          <li key={url}><a className="inline-flex flex-col gap-1 text-sm font-semibold text-[#0131CD] hover:underline" href={url} target="_blank" rel="noreferrer"><img className="aspect-video w-44 rounded-lg border border-[#C9C5FF] bg-[#E8EFFF] object-cover" src={url} alt={'公司照片 '+(index+1)} loading="lazy" referrerPolicy="no-referrer" onError={event=>{event.currentTarget.hidden=true;}}/>查看照片 {index + 1} ↗</a></li>
                        ))}</ul>}
                      </section>
                    )}

                    {!!selectedJob.companyProfile?.talentDevelopment?.length && (
                      <section className="rounded-2xl border border-[#C9C5FF] bg-white p-5">
                        <h3 className="mb-3 flex items-center gap-2 text-[17px] font-bold text-[#080F35]">
                          <span className="h-4 w-1 rounded-full bg-[#0131CD]" aria-hidden="true" />
                          人才发展
                        </h3>
                        <ul className="flex flex-wrap gap-2">
                          {selectedJob.companyProfile.talentDevelopment.map(tag => (
                            <li key={tag} className="rounded-lg border border-[#C9C5FF] bg-[#E8EFFF]/65 px-3.5 py-1.5 text-[13.5px] font-semibold text-[#080F35]">{tag}</li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {selectedJob.registrationShared && <p className="text-[13.5px] font-medium text-[#0131CD]">缺失的工商字段已用同一公司页面的采集记录补齐。</p>}
                    {selectedJob.companyUrl && !Object.keys(selectedJob.registration ?? {}).length && <p className="text-[14px] font-medium text-[#080F35]">工商信息暂未采集到。</p>}
                    {!!Object.keys(selectedJob.registration ?? {}).length && (
                      <section className="rounded-2xl border border-[#C9C5FF] bg-white p-5">
                        <h3 className="mb-3 flex items-center gap-2 text-[17px] font-bold text-[#080F35]">
                          <span className="h-4 w-1 rounded-full bg-[#0131CD]" aria-hidden="true" />
                          工商注册信息
                        </h3>
                        <dl aria-label="工商信息" className="grid gap-3 sm:grid-cols-2">
                          {Object.entries(selectedJob.registration ?? {}).map(([label, value]) => (
                            <div key={label} className={`min-w-0 rounded-xl border border-[#E8EFFF] bg-[#E8EFFF]/40 px-4 py-3 ${label === '经营范围' ? 'sm:col-span-2' : ''}`}>
                              <dt className="text-[13px] font-bold text-[#0131CD]">{label}</dt>
                              <dd className="mt-1 text-[15px] font-semibold text-[#080F35]">{value}</dd>
                            </div>
                          ))}
                        </dl>
                      </section>
                    )}

                    {selectedJob.companyUrl && (
                      <div>
                        <a className="inline-flex items-center gap-1 rounded-full border border-[#C9C5FF] bg-white px-4 py-2 text-sm font-semibold text-[#0131CD] transition-colors hover:bg-[#E8EFFF]" href={selectedJob.companyUrl} target="_blank" rel="noreferrer">查看公司原页 ↗</a>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </article>
          ) : (
            <div className="hidden lg:flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#C9C5FF] bg-white p-8 text-center text-base font-medium text-[#080F35] lg:h-[76vh] lg:min-h-[580px]">
              请在左侧列表选择一条职位查看详情与公司信息
            </div>
          )}
        </div>
      </section>
      <section id="boss-workspace-panel-company" role="tabpanel" aria-labelledby="boss-workspace-tab-company" hidden={activeSubTab !== 'company'}>
        <BossCompanyJudgment
          active={active && activeSubTab === 'company'}
          bossRequest={bossRequest}
          models={companyModels}
          modelError={companyModelError}
          onRefreshModels={() => setCompanyModelRefresh((v) => v + 1)}
          targetCompany={jumpCompanyTarget}
        />
      </section>
      <section id="boss-workspace-panel-analysis" role="tabpanel" aria-labelledby="boss-workspace-tab-analysis" hidden={activeSubTab !== 'analysis'}>
        <BossJobAnalysis jobs={jobs} onReview={handleReview} active={activeSubTab==='analysis'} onJumpCompany={jumpToCompany} />
      </section>

      {configModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-boss-config-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#080F35]/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfigModalOpen(false);
          }}
        >
          <div className="relative flex flex-col w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-[#C9C5FF] overflow-hidden">
            {/* 弹窗头部 */}
            <div className="flex items-center justify-between border-b border-[#C9C5FF]/80 px-6 py-4 bg-[#E8EFFF]/70">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#B9FC01] text-[#080F35] shadow-2xs">
                  <SlidersHorizontal size={19} />
                </div>
                <div>
                  <h3 id="modal-boss-config-title" className="text-base font-bold text-[#080F35]">
                    岗位发现与智能采集参数配置
                  </h3>
                  <p className="text-xs text-[#080F35]/58 font-medium">
                    按城市、职位和公司条件组合搜索
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfigModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#080F35]/45 hover:bg-[#E8EFFF]/80 hover:text-[#080F35] transition-colors cursor-pointer"
                aria-label="关闭弹窗"
              >
                <X size={18} />
              </button>
            </div>

            {/* 弹窗表单主体：左右双翼协同排布 */}
            <form
              id="modal-boss-discovery-form"
              onSubmit={(e) => {
                e.preventDefault();
                handleTriggerStart(true);
              }}
              className="flex-1 overflow-y-auto p-5 sm:p-6"
            >
              <div key={resetKey} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <label className="text-sm font-semibold sm:col-span-2">搜索职位、公司（可选）
                  <input maxLength={100} className="mt-2 block w-full rounded-lg border border-[#C9C5FF] px-3 py-2 text-sm font-normal" value={draft.keyword} placeholder="留空时仅使用分类条件" onChange={e=>setDraft({...draft,keyword:e.target.value})}/>
                </label>
                <label>总抓取条数（1–150 个）<input className="block w-full rounded-lg border p-2" type="number" min={1} max={150} required value={limits.limit || ""} onChange={e=>setLimits({...limits,limit:Number(e.target.value)})}/></label>
                <div className="space-y-2">
                  <label className="block"><input type="checkbox" checked={limits.mode==="deep"} onChange={e=>setLimits({...limits,mode:e.target.checked?"deep":"quick"})}/> 深度抓取职位与公司详情</label>
                  <label className="block"><input type="checkbox" checked={limits.skipExisting} onChange={e=>setLimits({...limits,skipExisting:e.target.checked})}/> 跳过已采集职位</label>
                  {limits.skipExisting && <p className="text-xs text-slate-600">跳过的职位不占采集额度，待补采的职位仍会重试。</p>}
                </div>
                {filterKeys.map(key=><FilterField key={key} field={key} value={draft[key]} onChange={code=>setDraft(prev=>({...prev,[key]:code}))}/>)}
              </div>
              <p className="mt-5 text-xs text-[#080F35]/60">分类来自 BOSS 直聘 · {catalog.date} 更新。每项可选一个条件，未选时不限。滚动加载下一批。仅保存已核对职位链接的详情。</p>
            </form>

            {/* 弹窗底部操作栏 */}
            <div className="flex items-center justify-between border-t border-[#C9C5FF]/80 px-6 py-4 bg-[#E8EFFF]/50">
              <button
                type="button"
                onClick={() => {setLimits({limit:20,mode:"quick",skipExisting:false});setDraft(defaultRules);setResetKey(n=>n+1);}}
                className="text-xs font-bold text-[#080F35]/58 hover:text-[#080F35]"
              >
                重置为默认设置
              </button>
              <div className="flex items-center gap-2.5">
                <button type="button" disabled={!Number.isInteger(limits.limit)||limits.limit<1||limits.limit>150} className="text-xs text-[#0131CD]" onClick={()=>{saveBounds();setRules(draft);setConfigModalOpen(false);}}>仅保存</button>
                <button
                  type="button"
                  onClick={() => setConfigModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#C9C5FF] bg-white text-xs font-bold text-[#080F35]/72 hover:bg-[#E8EFFF] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  form="modal-boss-discovery-form"
                  disabled={busy}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#0131CD] to-[#0131CD] hover:from-[#0131CD] hover:to-[#080F35] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                >
                  保存并开始采集
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
