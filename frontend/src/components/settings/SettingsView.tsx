import React,{useEffect,useState} from 'react';
import {ArrowLeft,Search,Settings,Globe,Smile,UserCircle,Shield,LifeBuoy,LoaderCircle,ExternalLink,Check,ChevronDown,Activity,KeyRound,Brain,Layers,BarChart3,ScrollText,SlidersHorizontal} from 'lucide-react';
import type {UserProfile} from '../../hooks/useAuth';
import {DashboardSection} from './DashboardSection';
import {ModelSettingsSection, type ModelSubPage} from './ModelSettingsSection';
import {BusinessMemorySection} from './BusinessMemorySection';
import './settings.css';
import engineLabels from '../../data/searxngEngineLabels.json';
import engineCategories from '../../data/searxngEngineCategories.json';

const engineGroups: [string,string[]][]=[
  ['通用网页',['web','general']],
  ['新闻、博客与社交',['news','blogs','social media']],
  ['图片与图标',['images','icons']],
  ['视频、音乐与影视',['videos','music','lyrics','movies','radio']],
  ['学术与图书',['science','scientific publications','books']],
  ['开发与软件',['it','repos','packages','software wikis','apps']],
  ['百科、词典与翻译',['wikimedia','dictionaries','define','translate','q&a']],
  ['地图、天气与实用查询',['map','weather','currency','shopping','cargo','files']],
];

function groupEngines(engines:string[]){
  const groups=new Map<string,string[]>([...engineGroups.map(([label]):[string,string[]]=>[label,[]]),['其他',[]]]);
  const categories=engineCategories as Record<string,string[]>;
  for(const engine of engines){
    const tags=categories[engine] ?? [];
    // Treat broad upstream tags as fallback to keep specialist engines in their own group.
    const specific=tags.filter(tag=>tag!=='general'&&tag!=='other');
    const label=engineGroups.find(([,keys])=>keys.some(key=>(specific.length?specific:tags).includes(key)))?.[0] ?? '其他';
    groups.get(label)?.push(engine);
  }
  return [...groups].filter(([,items])=>items.length);
}

const engineLabel=(id:string)=>id+'（'+(id==='google'?'谷歌':id==='google cse'?'谷歌自定义搜索':(engineLabels as Record<string,string>)[id] ?? '搜索来源')+'）';
function describeSearchError(error:unknown){
  const reason=Array.isArray(error)?String(error[1]??error[0]):String(error);
  if(reason==='parsing error')return '上游响应格式无法解析';
  if(reason==='timeout')return '上游请求超时';
  if(reason==='access denied')return '上游拒绝访问';
  if(reason==='too many requests')return '上游限流';
  return reason;
}

interface SearchConfig {resultLimit?:number;url:string;engines:string[];timeoutMs:number;proxyUrl:string}
interface Draft {resultLimit:string;url:string;engines:string;timeout:string;proxyUrl:string}
interface SearchTest {reachable:boolean;status:string;resultCount:number;engines:string[];errors:unknown[];sources:{title:string;url:string}[];query:string;checks?:{engine:string;query:string;resultCount:number;elapsedMs:number;errors:unknown[]}[]}
interface Props {section:string;currentUser:UserProfile|null;onNavigate:(tab:string)=>void;onBack:()=>void;onGuardChange:(guard:(()=>boolean)|null)=>void}
const SECTIONS=[
  {id:'general',label:'常规',icon:Settings},
  {id:'memory',label:'智能记忆',icon:Brain},
  {id:'dashboard',label:'服务看板',icon:Activity},
  {id:'models',label:'模型与密钥',icon:KeyRound},
  {id:'search',label:'联网搜索',icon:Globe},
  {id:'personalization',label:'个性化',icon:Smile},
  {id:'profile',label:'个人资料',icon:UserCircle},
  {id:'account',label:'账户',icon:Shield},
  {id:'help',label:'帮助',icon:LifeBuoy}
];
const EMPTY:Draft={resultLimit:'10',url:'',engines:'',timeout:'20',proxyUrl:''};
const toDraft=(c:SearchConfig):Draft=>({resultLimit:String(c.resultLimit ?? 10),url:c.url,engines:c.engines.join(', '),timeout:String(c.timeoutMs/1000),proxyUrl:c.proxyUrl});
const toConfig=(d:Draft):SearchConfig=>({resultLimit:Number(d.resultLimit),url:d.url.trim(),engines:d.engines.split(/[,，]/).map(s=>s.trim()).filter(Boolean),timeoutMs:Number(d.timeout)*1000,proxyUrl:d.proxyUrl.trim()});
async function searchAPI<T>(route='',method='GET',body?:unknown):Promise<T>{
  const r=await fetch('/opencode-api/search-settings'+route,{method,headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await r.json();if(!r.ok)throw new Error(data.error ?? '搜索配置请求失败');return data;
}
export function SettingsView({section,currentUser,onNavigate,onBack,onGuardChange}:Props){
  const selected=SECTIONS.find(s=>s.id===section) ?? SECTIONS[0];
  const [modelSubPage,setModelSubPage]=useState<ModelSubPage>('channels');
  const [filter,setFilter]=useState('');
  const [draft,setDraft]=useState<Draft>(EMPTY),[saved,setSaved]=useState<Draft|null>(null);
  const [loading,setLoading]=useState(true),[action,setAction]=useState('');
  const [error,setError]=useState(''),[notice,setNotice]=useState('');
  const [test,setTest]=useState<SearchTest|null>(null);
  const checks=test?.checks;
  const successfulChecks=checks?.filter(check=>check.resultCount>0) ?? [];
  const emptyChecks=checks?.filter(check=>!check.resultCount&&!check.errors.length).length ?? 0;
  const failedChecks=checks?.filter(check=>!check.resultCount&&check.errors.length).length ?? 0;
  const [availableEngines,setAvailableEngines]=useState<string[]>([]);
  const engineSelection=toConfig(draft).engines;
  const [defaultSearch,setDefaultSearch]=useState(()=>localStorage.getItem('starmap_default_web_search')==='true');
  const [language,setLanguage]=useState(()=>localStorage.getItem('starmap_language') ?? 'auto');
  const dirty=saved!==null && JSON.stringify(saved)!==JSON.stringify(draft);
  async function load(){
    setLoading(true);setError('');
    try{const c=toDraft(await searchAPI<SearchConfig>());setDraft(c);setSaved(c);}catch(e){setError((e as Error).message);}finally{setLoading(false);}
  }
  useEffect(()=>{void load();},[]);
  useEffect(()=>{
    if(!dirty)return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
    window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);
  },[dirty]);
  useEffect(()=>{
    onGuardChange(()=>{
      if(action==='saving')return false;
      if(dirty&&!window.confirm('联网搜索设置尚未保存，确定放弃修改吗？'))return false;
      if(dirty&&saved){setDraft(saved);setTest(null);}
      setError('');setNotice('');return true;
    });
    return()=>onGuardChange(null);
  },[dirty,saved,action,onGuardChange]);
  function change(key:keyof Draft,value:string){setDraft(prev=>({...prev,[key]:value}));if(key==='url')setAvailableEngines([]);setTest(null);setError('');setNotice('');}
  async function discoverEngines(){
    setAction('discovering');setError('');
    try {
      const config=toConfig(draft);
      const result=await searchAPI<{engines:string[]}>('/engines','POST',{...config,engines:config.engines.length?config.engines:['bing']});
      setAvailableEngines(result.engines);
      if(!result.engines.length)setNotice('实例没有返回已启用的引擎。');
    }catch(error){setError((error as Error).message);}
    finally{setAction('');}
  }
  async function save(){
    setAction('saving');setError('');setNotice('');
    try{const c=toDraft(await searchAPI<SearchConfig>('','PUT',toConfig(draft)));setSaved(c);setDraft(c);setNotice('设置已保存，并已应用到 OpenCode 的联网搜索。');}
    catch(e){setError((e as Error).message);}finally{setAction('');}
  }
  async function runTest(){
    setAction('testing');setError('');setNotice('');setTest(null);
    try{setTest(await searchAPI<SearchTest>('/test','POST',toConfig(draft)));}
    catch(e){setError((e as Error).message);}finally{setAction('');}
  }
  return <div className="settings-shell">
    <aside className="settings-sidebar">
      <button className="settings-back" onClick={onBack} disabled={action==='saving'}><ArrowLeft size={16}/>返回应用</button>
      <div className="settings-filter"><Search size={15}/><input aria-label="搜索设置" placeholder="搜索设置" value={filter} onChange={e=>setFilter(e.target.value)}/></div>
      <p className="settings-group-label">个人</p>
      <nav aria-label="设置分类">{SECTIONS.filter(s=>s.label.includes(filter.trim())).map(s=><React.Fragment key={s.id}><button className={selected.id===s.id?'active':''} aria-current={selected.id===s.id?'page':undefined} onClick={()=>onNavigate(s.id==='general'?'settings':'settings-'+s.id)}><s.icon size={17}/>{s.label}</button>{s.id==='models'&&selected.id==='models'&&<div className="pl-6 pr-1 py-1 space-y-0.5">{([{id:'channels',label:'渠道与模型配置',icon:Layers},{id:'scenes',label:'场景模型控制',icon:SlidersHorizontal},{id:'dashboard',label:'仪表盘看板',icon:BarChart3},{id:'logs',label:'使用日志记录',icon:ScrollText}] as const).map(sub=><button key={sub.id} type="button" onClick={()=>setModelSubPage(sub.id)} className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${modelSubPage===sub.id?'bg-[#E8EFFF] text-[#0131CD] font-semibold border border-[#C9C5FF]':'text-[#080F35]/72 hover:text-[#0131CD] hover:bg-[#E8EFFF]/70'}`}><sub.icon size={13.5}/><span>{sub.label}</span></button>)}</div>}</React.Fragment>)}</nav>
      {!SECTIONS.some(s=>s.label.includes(filter.trim()))&&<p className="settings-no-results">未找到相关设置</p>}
      <span className="settings-sidebar-caption">太玄</span>
    </aside>
    <main className="settings-content">
      <div className="settings-page">
        {selected.id!=='memory'&&<h1>{selected.label}</h1>}
        {selected.id==='general'&&<>
          <div className="settings-row"><div><label htmlFor="settings-language">语言</label><p>应用界面语言</p></div><div className="settings-select-wrap"><select id="settings-language" value={language} onChange={e=>{setLanguage(e.target.value);localStorage.setItem('starmap_language',e.target.value);document.documentElement.lang='zh-CN';}}><option value="auto">自动检测</option><option value="zh-CN">简体中文</option></select><ChevronDown size={13}/></div></div>
          <p className="settings-hint">当前版本提供简体中文界面。</p>
        </>}
        {selected.id==='memory'&&<BusinessMemorySection />}
        {selected.id==='dashboard'&&<DashboardSection />}
        {selected.id==='models'&&<ModelSettingsSection activeSubPage={modelSubPage} onSubPageChange={setModelSubPage} />}
        {selected.id==='search'&&<>
          <p className="settings-intro">管理对话智能体使用的 SearXNG 搜索服务，搜索结果保留原始来源与获取时间。</p>
          {loading?<div className="settings-loading" role="status"><LoaderCircle size={18} className="settings-spin"/>正在读取搜索设置…</div>:<form onSubmit={e=>{e.preventDefault();void save();}}>
            <div className="settings-card">
              <div className="settings-card-title"><Globe size={18}/><h2>搜索服务</h2><span>SearXNG</span></div>
              <div className="settings-field"><label htmlFor="search-instance">实例地址</label><input id="search-instance" type="url" required value={draft.url} onChange={e=>change('url',e.target.value)} placeholder="http://127.0.0.1:8081/" disabled={!!action}/><p>填写 SearXNG 的访问地址；实例需支持 JSON 搜索响应。</p></div>
              <div className="settings-field"><label htmlFor="search-engines">搜索引擎</label><input id="search-engines" required value={draft.engines} onChange={e=>change('engines',e.target.value)} placeholder="bing, github" disabled={!!action}/><p>逗号分隔。通用引擎按填写顺序优先使用，职位、仓库或论文等专项查询可单独选源。</p></div>
              <button type="button" className="settings-secondary" disabled={!!action||!draft.url} onClick={()=>void discoverEngines()}>{action==='discovering'?'正在读取…':'读取实例引擎'}</button>
              {engineSelection.length>1 && <label className="ml-2 text-xs">首选引擎 <select aria-label="首选引擎" className="rounded border border-blue-100 p-1" disabled={!!action} value={engineSelection[0]} onChange={event=>{
                const first=event.target.value;
                change('engines',[first,...engineSelection.filter(engine=>engine!==first)].join(', '));
              }}>{engineSelection.map(engine=><option key={engine} value={engine}>{engineLabel(engine)}</option>)}</select></label>}
              <div className="mt-3 max-h-96 space-y-2 overflow-auto" aria-label="按用途分类的搜索引擎">
                {groupEngines([...new Set([...engineSelection,...availableEngines])]).map(([label,engines])=>(
                  <details key={label} open={engines.some(engine=>engineSelection.includes(engine))} className="rounded-lg border border-blue-100 px-3 py-2">
                    <summary className="cursor-pointer text-sm font-semibold">{label} · 已选 {engines.filter(engine=>engineSelection.includes(engine)).length} / {engines.length}</summary>
                    <div className="mt-2 flex flex-wrap gap-2">{engines.map(engine=>{
                  const checked=engineSelection.includes(engine);
                  return <label key={engine} className="flex items-center gap-2 rounded border border-blue-100 px-2 py-1 text-xs">
                    <input type="checkbox" checked={checked} disabled={!!action||(!checked&&engineSelection.length>=16)} onChange={()=>change('engines',(checked?engineSelection.filter(item=>item!==engine):[...engineSelection,engine]).join(', '))}/>
                    {engineLabel(engine)}
                  </label>;
                    })}</div>
                  </details>
                ))}
              </div>
              <div className="settings-field"><label htmlFor="company-search-limit">公司研判默认返回条数</label><input id="company-search-limit" className="settings-short-input" type="number" required min={1} max={100} value={draft.resultLimit} onChange={e=>change('resultLimit',e.target.value)} disabled={!!action}/></div>
              <div className="settings-field"><label htmlFor="search-timeout">单次请求超时 <span>秒</span></label><input id="search-timeout" className="settings-short-input" type="number" required min="0.1" max="120" step="0.1" value={draft.timeout} onChange={e=>change('timeout',e.target.value)} disabled={!!action}/><p>适用于每次搜索或网页读取，范围为 0.1–120 秒。</p></div>
            </div>
            <div className="settings-card"><h2>网页读取代理</h2><div className="settings-field"><label htmlFor="search-proxy">HTTP(S) 代理 <span>可选</span></label><input id="search-proxy" type="url" value={draft.proxyUrl} onChange={e=>change('proxyUrl',e.target.value)} placeholder="留空使用直连" disabled={!!action}/><p>用于读取搜索结果的原始网页。SearXNG 上游代理由实例自身管理。</p></div></div>
            <div className="settings-actions"><span>{dirty?'有未保存的更改':'配置已同步'}</span><button type="button" className="settings-secondary" onClick={()=>void runTest()} disabled={!!action||!saved}>{action==='testing'?<LoaderCircle size={15} className="settings-spin"/>:<Search size={15}/>}测试搜索</button><button className="settings-primary" type="submit" disabled={!!action||!dirty}>{action==='saving'&&<LoaderCircle size={15} className="settings-spin"/>}{action==='saving'?'正在保存':'保存设置'}</button></div>
          </form>}
          {error&&<div role="alert" className="settings-message error">{error}{!saved&&<button onClick={()=>void load()}>重新加载</button>}</div>}
          {notice&&<div role="status" className="settings-message success"><Check size={16}/>{notice}</div>}
          {test&&<section className={`settings-test-result ${test.resultCount>0?'has-results':''}`} aria-label="搜索测试结果" aria-live="polite"><h2>{checks ? (successfulChecks.length===checks.length ? '所有测试引擎均返回结果' : successfulChecks.length ? '部分引擎返回结果' : '本轮没有引擎返回结果') : test.resultCount>0?'实际搜索已返回结果':'实例可访问，但本次没有搜索结果'}</h2><p>{test.checks ? "逐个测试并去重后返回" : "查询“"+test.query+"”，返回"} {test.resultCount} 条结果。{test.errors.length>0?'部分引擎异常，请查看下方信息。':''}</p>{checks && <p>有结果 {successfulChecks.length} / {checks.length} · 空结果 {emptyChecks} · 失败 {failedChecks}{successfulChecks.length ? " · 返回结果："+successfulChecks.map(check=>engineLabel(check.engine)).join("、") : ""}</p>}{test.sources.map((s,i)=><a key={s.url+':'+i} href={s.url} target="_blank" rel="noopener noreferrer">{s.title}<ExternalLink size={12}/></a>)}{test.checks && <ul className="my-3 space-y-1 text-sm">{test.checks.map(check=><li key={check.engine}>
            <strong>{engineLabel(check.engine)}</strong> · 查询「{check.query}」 · {check.resultCount} 条 · {(check.elapsedMs/1000).toFixed(1)} 秒{!check.resultCount&&!check.errors.length && " · 上游返回空结果"}
            {!!check.errors.length && <span className="ml-2 text-red-700">{check.errors.map(describeSearchError).join('、')}</span>}
          </li>)}</ul>}{!test.checks&&test.errors.length>0&&<details><summary>引擎状态</summary><pre>{JSON.stringify(test.errors,null,2)}</pre></details>}<p className="settings-test-note">测试使用当前表单参数，不会自动保存设置。</p></section>}
          <p className="settings-hint">保存会更新本机配置，并在应用前备份。正在响应的对话结束后才能应用更改。</p>
        </>}
        {selected.id==='personalization'&&<><p className="settings-intro">按你的习惯设置对话偏好。</p><div className="settings-row"><div><label htmlFor="default-web-search">默认开启联网搜索</label><p>下次进入对话智能体时生效；对话中仍可单独切换。</p></div><input id="default-web-search" className="settings-switch" type="checkbox" checked={defaultSearch} onChange={e=>{setDefaultSearch(e.target.checked);localStorage.setItem('starmap_default_web_search',String(e.target.checked));}}/></div></>}
        {selected.id==='profile'&&<><p className="settings-intro">管理头像与个人资料。</p><div className="settings-row"><div><strong>{currentUser?.username || 'Zenilma Zr'}</strong><p>{currentUser?.email || '本地工作区'}</p></div><button className="settings-secondary" onClick={()=>onNavigate('profile')}>打开个人资料<ExternalLink size={13}/></button></div></>}
        {selected.id==='account'&&<><p className="settings-intro">管理当前登录账户。</p><div className="settings-row"><div><strong>{currentUser?'已登录':'当前未登录'}</strong><p>{currentUser?.email || '登录以管理你的账户资料。'}</p></div><button className="settings-secondary" onClick={()=>onNavigate(currentUser?'profile':'auth')}>{currentUser?'管理账户':'登录'}</button></div></>}
        {selected.id==='help'&&<div className="settings-help"><h2>如何使用联网搜索？</h2><p>在对话智能体输入框开启“联网搜索”，模型会按问题需要检索和读取网页。允许联网不代表每一轮都执行了搜索。</p><h2>如何查看来源？</h2><p>回答中的来源链接和“工具来源”均可点击。来源标明查询、获取时间与证据类型；“搜索摘要”不代表已经读取网页正文。</p><h2>搜索没有结果怎么办？</h2><p>在“联网搜索”设置中测试实例，查看引擎异常信息，并确认 SearXNG 已启动且可以访问上游搜索服务。</p><button className="settings-secondary" onClick={()=>onNavigate('settings-search')}>打开联网搜索设置</button></div>}
      </div>
    </main>
  </div>;
}
