import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X, Download, Loader2, RefreshCw, FileCode2, Save, ExternalLink, Settings2 } from 'lucide-react';
import { generationApi, sourceSnapshot, busyJob, type Catalog, type GenerationJob, type SourceType } from './client';
import { CascadeModelSelector } from '../../components/common/CascadeModelSelector';
import { buildModelHierarchy, pickDefaultHierarchyModel } from '../../utils/modelCatalog';

export interface HtmlGeneratorButtonProps { label: string; sourceType: SourceType; sourceId: string; title: string; source: unknown }
const field = 'w-full rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-sm text-slate-800 transition-all focus:outline-none focus:ring-2 focus:ring-[#080F35]/20 focus:border-[#080F35] hover:border-slate-300 disabled:opacity-50';
const stages: Record<string, string> = { starting: '正在创建 OpenCode 会话', model: '模型正在组织内容和图解', rendering: '正在排版 HTML', complete: '生成完成', failed: '生成失败', cancelled: '任务已取消', interrupted: '任务已中断' };

export function AiHtmlGeneratorButton(props: HtmlGeneratorButtonProps) {
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState('');
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [provider, setProvider] = useState('');
  const [model, setModel] = useState('');
  const [variant, setVariant] = useState('');
  const [theme, setTheme] = useState('taixuan-slate');
  const [mode, setMode] = useState('slides');
  const [engine, setEngine] = useState<'native' | 'html'>('native');
  const [nativeUrl, setNativeUrl] = useState('');
  const [openingNative, setOpeningNative] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [pages, setPages] = useState(6);
  const [instructions, setInstructions] = useState('');
  const [job, setJob] = useState<GenerationJob | null>(null);
  const [history, setHistory] = useState<GenerationJob[]>([]);
  const [html, setHtml] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [hydrating, setHydrating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const preview = useRef<HTMLIFrameElement>(null);
  const pendingExport = useRef<{ id: string; resolve: (html: string) => void; reject: (error: Error) => void } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const heading = useId();
  const busy = busyJob(job);
  const selectedProvider = catalog?.providers.find(p => p.id === provider);
  const selectedModel = selectedProvider?.models.find(m => m.id === model);
  const editable = html.includes('data-editor-runtime="frontend-slides-editable"');
  useEffect(() => { setSaved(false); }, [job?.id]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source !== preview.current?.contentWindow || event.data?.type !== 'open-slide-export-result') return;
      const pending = pendingExport.current;
      if (!pending || event.data.requestId !== pending.id) return;
      pendingExport.current = null;
      if (typeof event.data.html === 'string') pending.resolve(event.data.html);
      else pending.reject(new Error('编辑器导出失败，请重试。'));
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);
  function exportCurrent(): Promise<string> {
    if (!editable) return Promise.resolve(html);
    return new Promise((resolve, reject) => {
      const id = crypto.randomUUID(); pendingExport.current = { id, resolve, reject };
      preview.current?.contentWindow?.postMessage({ type: 'open-slide-export-request', requestId: id }, '*');
      window.setTimeout(() => { if (pendingExport.current?.id === id) { pendingExport.current = null; reject(new Error('编辑器尚未就绪，请稍后重试。')); } }, 15000);
    });
  }

  const modelHierarchy = React.useMemo(
    () =>
      buildModelHierarchy({
        providers: catalog?.providers,
        groups: catalog?.groups,
        scenePolicies: catalog?.scenePolicies,
        sceneId: 'html-button',
      }),
    [catalog]
  );

  async function loadCatalog() {
    setLoading(true); setError('');
    try {
      const data = await generationApi<Catalog>('/catalog'); setCatalog(data);
      const hierarchy = buildModelHierarchy({
        providers: data.providers,
        groups: data.groups,
        scenePolicies: data.scenePolicies,
        sceneId: 'html-button',
      });
      const picked = pickDefaultHierarchyModel(hierarchy, 'siliconflow-cn');
      setProvider(picked?.providerId ?? '');
      setModel(picked?.modelId ?? '');
      setVariant('');
      if (!hierarchy.length) setError('当前场景暂无可用模型，请先在「模型与密钥」中配置并启用。');
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    if (!open) return;
    const d = dialog.current; d?.showModal();
    const previous = document.body.style.overflow; document.body.style.overflow = 'hidden';
    void loadCatalog();
    setHydrating(true);
    let disposed = false;
    generationApi<GenerationJob[]>(`/jobs?source_type=${encodeURIComponent(props.sourceType)}&source_id=${encodeURIComponent(props.sourceId)}`)
      .then(rows => { if (!disposed) { setHistory(rows); setJob(rows[0] ?? null); } }).catch(e => { if (!disposed) setError(e.message); }).finally(() => { if (!disposed) setHydrating(false); });
    return () => { disposed = true; document.body.style.overflow = previous; d?.close(); opener.current?.focus(); };
  }, [open, props.sourceId, props.sourceType]);
  useEffect(() => {
    if (!open || !job) return;
    let disposed = false;
    setNativeUrl('');
    if (job.status === 'succeeded' && job.editor === 'native') {
      setOpeningNative(true);
      generationApi<GenerationJob>(`/jobs/${job.id}/editor`, { method: 'POST' }).then(next => {
        if (!disposed) { setNativeUrl(next.editor_url ?? ''); setShowSettings(false); }
      }).catch(e => { if (!disposed) setError(e.message); }).finally(() => { if (!disposed) setOpeningNative(false); });
    } else if (job.status === 'succeeded') {
      generationApi<string>(`/jobs/${job.id}/result`, {}, true).then(result => { if (!disposed) setHtml(result); }).catch(e => { if (!disposed) setError(e.message); });
    }
    if (!busyJob(job)) return () => { disposed = true; };
    const timer = window.setInterval(() => {
      generationApi<GenerationJob>(`/jobs/${job.id}`).then(next => {
        if (!disposed) { setJob(next); setError(''); setHistory(rows => [next, ...rows.filter(r => r.id !== next.id)]); }
      }).catch(e => { if (!disposed) setError(e.message); });
    }, 2000);
    return () => { disposed = true; window.clearInterval(timer); };
  }, [open, job?.id, job?.status, job?.editor]);

  async function openNative() {
    if (!job) return;
    setOpeningNative(true); setError('');
    try {
      const next = await generationApi<GenerationJob>(`/jobs/${job.id}/editor`, { method: 'POST' });
      setJob(next); setNativeUrl(next.editor_url ?? ''); setShowSettings(false);
      setHistory(rows => rows.map(row => row.id === next.id ? next : row));
    } catch (e) { setError((e as Error).message); }
    finally { setOpeningNative(false); }
  }

  async function generate(event: React.FormEvent) {
    event.preventDefault(); setError('');
    if (!model || !provider) { setError('请选择可用模型。'); return; }
    if (snapshot.length > 80000) { setError('当前页面内容超过 80,000 字符，请缩减内容后生成。'); return; }
    setSubmitting(true);
    try {
      const next = await generationApi<GenerationJob>('/jobs', { method: 'POST', body: JSON.stringify({ source_type: props.sourceType, source_id: props.sourceId, title: props.title.slice(0, 160), content: snapshot, provider_id: provider, model_id: model, variant, theme, mode, page_count: pages, instructions, editor: engine }) });
      setJob(next); setHtml(''); setNativeUrl(''); setHistory(rows => [next, ...rows]);
    } catch (e) { setError((e as Error).message); }
    finally { setSubmitting(false); }
  }
  async function cancel() {
    if (!job) return;
    setSubmitting(true);
    try { setJob(await generationApi<GenerationJob>(`/jobs/${job.id}/cancel`, { method: 'POST' })); }
    catch (e) { setError((e as Error).message); }
    finally { setSubmitting(false); }
  }
  async function saveEdits() {
    if (!job) return;
    setSaving(true); setError(''); setSaved(false);
    try {
      const current = await exportCurrent();
      await generationApi(`/jobs/${job.id}/result`, { method: 'PUT', body: JSON.stringify({ html: current }) });
      setSaved(true);
    } catch (e) { setError((e as Error).message); }
    finally { setSaving(false); }
  }
  async function download() {
    setSaving(true); setError('');
    try {
      const current = await exportCurrent();
      const url = URL.createObjectURL(new Blob([current], { type: 'text/html;charset=utf-8' }));
      const link = document.createElement('a'); link.href = url; link.download = `${props.title.replace(/[\\/:*?"<>|]/g, '-').slice(0, 70)}.html`; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { setError((e as Error).message); }
    finally { setSaving(false); }
  }
  return <>
    <button
      ref={opener}
      type="button"
      onClick={() => { setSnapshot(sourceSnapshot(props.source)); setJob(null); setHtml(''); setNativeUrl(''); setError(''); setOpen(true); }}
      className="h-[34px] px-3 text-[14px] rounded-xl border border-[#C9C5FF] bg-gradient-to-r from-[#E8EFFF] to-[#E8EFFF] hover:from-[#E8EFFF] hover:to-[#E8EFFF] text-[#080F35] hover:text-[#080F35] transition-all flex items-center gap-1.5 shadow-2xs hover:shadow-xs font-semibold cursor-pointer active:scale-[0.98]"
      title={props.label}
    >
      <Sparkles size={14} className="text-[#0131CD] shrink-0" />
      <span className="tracking-tight">{props.label}</span>
    </button>
    {open && createPortal(<dialog ref={dialog} aria-labelledby={heading} onCancel={() => setOpen(false)} onClick={event => { if (event.target === event.currentTarget) setOpen(false); }} className="m-auto flex h-[95dvh] max-h-[95dvh] w-[min(1780px,98vw)] flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#E8EFFF] p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/45 backdrop:backdrop-blur-sm">
      <h2 id={heading} className="sr-only">AI 可视化生成</h2>
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-5 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#B9FC01] animate-pulse" />
            <span className="text-xs font-semibold text-slate-800">太玄演示中枢</span>
          </div>
          {!nativeUrl && (openingNative || saved || job) && (
            <p role="status" className="truncate text-xs text-slate-500 border-l border-slate-200 pl-3">
              {openingNative ? '正在启动原生编辑器…' : saved ? '修改已保存' : job ? stages[job.stage] ?? job.status : '准备生成'}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {nativeUrl && (
            <>
              <button
                type="button"
                onClick={() => setShowSettings(value => !value)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${showSettings ? 'border-[#080F35] bg-[#E8EFFF] text-[#080F35]' : 'border-slate-200/80 bg-slate-50 text-slate-700 hover:bg-[#E8EFFF]/70 hover:text-[#080F35] hover:border-[#C9C5FF]'}`}
              >
                <Settings2 size={13.5} />
                <span>生成设置</span>
              </button>
              <a
                href={nativeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-[#E8EFFF]/70 hover:text-[#080F35] hover:border-[#C9C5FF] transition-all"
              >
                <ExternalLink size={13.5} />
                <span>独立窗口</span>
              </a>
            </>
          )}
          {!nativeUrl && html && job?.status === 'succeeded' && (
            <>
              {editable && (
                <button
                  type="button"
                  onClick={saveEdits}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-slate-950 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-all disabled:opacity-40 cursor-pointer"
                >
                  <Save size={13} />
                  <span>保存修改</span>
                </button>
              )}
              <button
                type="button"
                onClick={download}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:border-slate-300 transition-all disabled:opacity-40 cursor-pointer"
              >
                <Download size={13} />
                <span>下载 HTML</span>
              </button>
              <button
                type="button"
                onClick={openNative}
                disabled={openingNative}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:border-slate-300 transition-all disabled:opacity-40 cursor-pointer"
              >
                {openingNative ? '正在打开…' : job.editor === 'native' ? '重试打开原生编辑器' : '按初稿创建原生工程'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="关闭生成窗口"
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-all cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
      </div>
      <div className={nativeUrl && !showSettings ? "flex-1 min-h-0 grid grid-cols-1 overflow-hidden" : "flex-1 min-h-0 grid lg:grid-cols-[320px_minmax(0,1fr)] overflow-hidden"}>
        {(!nativeUrl || showSettings) && <form onSubmit={generate} className="h-full overflow-y-auto space-y-3.5 border-r border-slate-200/80 bg-white p-5 no-scrollbar">
          <div className="flex items-center justify-between text-sm font-semibold text-slate-800 pb-1 border-b border-slate-100">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#080F35]" />
              模型与基本设置
            </span>
            <button
              type="button"
              onClick={loadCatalog}
              disabled={loading || busy || submitting}
              aria-label="刷新模型列表"
              className="rounded-lg p-1.5 text-[#080F35] hover:bg-[#E8EFFF] transition-colors disabled:opacity-40 cursor-pointer"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
          <div className="block text-xs font-medium text-slate-600">
            <span className="block mb-1.5">生成模型（一级分类 / 二级分类 / 模型）</span>
            <CascadeModelSelector
              hierarchy={modelHierarchy}
              providerId={provider}
              modelId={model}
              onChange={(pid, mid) => { setProvider(pid); setModel(mid); setVariant(''); }}
              disabled={loading || busy || submitting}
              placeholder={loading ? '加载中...' : '选择模型'}
              emptyText="暂无可用模型"
            />
          </div>
          {!!selectedModel?.variants.length && <label className="block text-xs font-medium text-slate-600">推理档位<select className={`${field} mt-1.5`} value={variant} onChange={e => setVariant(e.target.value)} disabled={busy || submitting}><option value="">模型默认</option>{selectedModel.variants.map(v => <option key={v}>{v}</option>)}</select></label>}
          <label className="block text-xs font-medium text-slate-600">编辑方式<select aria-label="编辑方式" className={`${field} mt-1.5`} value={engine} onChange={e => { setEngine(e.target.value as "native" | "html"); if (e.target.value === "native") setMode("slides"); }} disabled={busy || submitting}><option value="native">原生编辑器 · 中文完整工作台</option><option value="html">离线 HTML · 轻量编辑</option></select></label>
          <label className="block text-xs font-medium text-slate-600">输出形式<select aria-label="输出形式" className={`${field} mt-1.5`} value={mode} onChange={e => setMode(e.target.value)} disabled={busy || submitting}><option value="slides">演示幻灯片</option><option value="explainer" disabled={engine === "native"}>连续阅读图解</option></select></label>
          <label className="block text-xs font-medium text-slate-600">设计风格<select aria-label="设计风格" className={`${field} mt-1.5`} value={theme} onChange={e => setTheme(e.target.value)} disabled={busy || submitting}><option value="taixuan-slate">太玄天青 · 东方雅致（推荐）</option><option value="cobalt-editorial">钴蓝编辑 · 清晰专业</option><option value="noir-signal">黑金信号 · 强对比</option><option value="paper-narrative">纸上叙事 · 温暖人文</option></select></label>
          <label className="block text-xs font-medium text-slate-600">页数 <span className="float-right font-semibold text-slate-900">{pages} 页</span><input aria-label="页数" type="range" min="3" max="12" value={pages} onChange={e => setPages(Number(e.target.value))} disabled={busy || submitting} className="mt-2.5 w-full accent-slate-900 cursor-pointer" /></label>
          <label className="block text-xs font-medium text-slate-600">补充要求<textarea className={`${field} mt-1.5 resize-y`} rows={2} maxLength={2000} placeholder="例如：突出核心结论，用流程图解释实现路径" value={instructions} onChange={e => setInstructions(e.target.value)} disabled={busy || submitting} /></label>
          <button
            type="submit"
            disabled={!model || busy || loading || hydrating || submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all cursor-pointer disabled:opacity-40 hover:scale-[1.01] active:scale-[0.99]"
          >
            {busy || submitting ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            <span>{busy ? '正在生成演示...' : engine === 'native' ? '✨ 生成可编辑演示' : '✨ 生成 HTML'}</span>
          </button>
          {busy && <button type="button" onClick={cancel} disabled={submitting} className="w-full rounded-xl border border-slate-200 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer">取消任务</button>}
          {!!history.length && <label className="block pt-2 border-t border-slate-100 text-xs text-slate-500">本页生成记录<select aria-label="生成记录" className={`${field} mt-1.5 text-xs py-2`} value={job?.id ?? ''} disabled={busy || submitting} onChange={e => { setHtml(''); setError(''); setJob(history.find(j => j.id === e.target.value) ?? null); }}>{history.map(j => <option key={j.id} value={j.id}>{new Date(j.created_at * 1000).toLocaleString()} · {j.model_id} · {stages[j.stage] ?? j.status}</option>)}</select></label>}
        </form>}
        <div className="flex flex-1 min-h-0 min-w-0 flex-col overflow-hidden bg-white">
          {(error || job?.error) && (
            <div role="alert" className="m-3 shrink-0 rounded-xl border border-[#080F35] bg-[#E8EFFF] px-3 py-2 text-xs text-[#080F35]">
              {error || job?.error}
            </div>
          )}
          {nativeUrl ? (
            <iframe title="Open Slide 中文原生编辑器" src={nativeUrl} allow="fullscreen" className="flex-1 min-h-0 h-full w-full border-0 bg-white" />
          ) : html && job?.status === 'succeeded' ? (
            <iframe ref={preview} title="生成 HTML 预览" srcDoc={html} sandbox="allow-scripts allow-downloads" className="flex-1 min-h-0 h-full w-full border-0 bg-white" />
          ) : (
            <div className="flex flex-1 min-h-0 flex-col items-center justify-center bg-slate-50/70 px-8 text-center">
              <div className="mb-4 rounded-2xl bg-[#E8EFFF] border border-[#C9C5FF]/80 p-5 text-[#080F35] shadow-xs">
                {busy ? <Loader2 size={30} className="animate-spin" /> : <FileCode2 size={30} />}
              </div>
              <h3 className="text-base font-semibold text-slate-800">{busy ? '正在把知识沉淀为视觉叙事' : '将当前笔记生成为精美演示文稿'}</h3>
              <p className="mt-2 max-w-md text-xs leading-5 text-slate-400">{busy ? '可关闭窗口继续使用知识库，任务将在后台持续进行。' : '基于太玄天青板岩视觉规范，自动提炼重点并排版生成高品质演示幻灯片。'}</p>
            </div>
          )}
        </div>
      </div>
    </dialog>, document.body)}
  </>;
}
