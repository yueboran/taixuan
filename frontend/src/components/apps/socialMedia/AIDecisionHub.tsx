import {BriefResult} from './BriefResult';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  Sparkles,
  RefreshCw,
  CheckCircle2,
  ThumbsDown,
  Star,
  Activity,
  History,
  FileText,
  Clock,
  ExternalLink,
} from 'lucide-react';

export type DecisionBrief = {
  source: string;
  status: string;
  topic?: string;
  summary?: string;
  analysis?: string;
  scoreReview?: string;
  reviewVerdict?: string;
  decision?: string;
  effectiveDecision?: string;
  reason?: string;
  applicationReason?: string;
  confidence?: number;
  providerID?: string;
  modelID?: string;
  at?: string;
  auditId?: string;
  sessionId?: string;
  messageId?: string;
  error?: string;
  truncated?: Record<string, boolean>;
  startedAt?: string;
  finishedAt?: string;
  durationMs?: number;
};

export type BriefTask = {noteId: string; title: string; status: string; startedAt?: string; finishedAt?: string; error?: string};
export const isBriefRunning = (task?: BriefTask) => !!task && ['starting','running','stopping'].includes(task.status);
export function briefElapsed(task: {startedAt?: string; finishedAt?: string}, now=Date.now()) {
  const seconds=Math.max(0,Math.floor(((task.finishedAt?Date.parse(task.finishedAt):now)-Date.parse(task.startedAt||''))/1000))||0;
  return `${Math.floor(seconds/60).toString().padStart(2,'0')}:${(seconds%60).toString().padStart(2,'0')}`;
}

export type Note = {
  id: string;
  url: string;
  title: string;
  preview?: string;
  status: string;
  favorited?: boolean;
  decisionBrief?: DecisionBrief;
  manualTags?: {topics:string[];inputHash:string;at:string};
  likes?: number | null;
  collects?: number | null;
  comments?: number | null;
  publishedAt?: string | null;
  dateRaw?: string;
  match?: {
    rubricVersion?: string;
    acceptedParents?: string[];
    parentUncertain?: {topic:string;choice:string;confidence:number}[];
    inputHash?: string;
    choice?: string;
    uncertain?: {topic: string; confidence: number}[];
    topics?: any[];
    bestTopic?: string;
    confidence?: number;
    reason?: string;
    assessedAt?: string;
  };
  [key: string]: unknown;
};

interface Props {
  note?: Note | null;
  busy: boolean;
  running?: boolean;
  onApprove: () => void;
  onIgnore?: () => void;
  onFavorite?: () => void;
  onBrief?: () => void;
  onStopBrief?: () => void;
  briefTask?: BriefTask;
  instructions?: string;
  setInstructions?: (value: string) => void;
  onSelectNote?: (noteId: string) => void;
}

const verdicts: Record<string, string> = {
  approved: '审批通过',
  rejected: '审批不通过',
  ignored: '审批不通过',
  manual: '待人工复核',
};

/** 计算抓取到的真实参数：点赞、收藏、评论、发布时效 4 维雷达图数据 */
function calculateMetricsRadar(note?: Note | null) {
  const cx = 140;
  const cy = 88;
  const maxR = 52;
  const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI]; // 上, 右, 下, 左

  if (!note) {
    const defaultCoords = angles.map((ang) => ({
      x: cx + Math.cos(ang) * 15,
      y: cy + Math.sin(ang) * 15,
      endX: cx + Math.cos(ang) * maxR,
      endY: cy + Math.sin(ang) * maxR,
    }));
    return {
      hasData: false,
      likesText: '—',
      collectsText: '—',
      commentsText: '—',
      timeText: '—',
      polygonPoints: defaultCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' '),
      coords: defaultCoords,
    };
  }

  const rawLikes = Number(note.likes || 0);
  const rawCollects = Number(note.collects || 0);
  const rawComments = Number(note.comments || 0);

  // 1. 点赞归一化 (以 5000 为高热基准，对数平滑映射到 0.2 ~ 1.0)
  const normLikes = rawLikes <= 0 ? 0.2 : Math.min(1, Math.max(0.22, Math.log10(rawLikes + 1) / Math.log10(5000)));

  // 2. 收藏归一化 (以 2000 为基准)
  const normCollects = rawCollects <= 0 ? 0.2 : Math.min(1, Math.max(0.22, Math.log10(rawCollects + 1) / Math.log10(2000)));

  // 3. 评论归一化 (以 500 为基准)
  const normComments = rawComments <= 0 ? 0.2 : Math.min(1, Math.max(0.22, Math.log10(rawComments + 1) / Math.log10(500)));

  // 4. 发布时间时效性 (越新鲜分值越高)
  let normTime = 0;
  let timeLabel = '发布时间未知';
  if (note.publishedAt && Number.isFinite(new Date(note.publishedAt).getTime()) && new Date(note.publishedAt).getTime() <= Date.now()) {
    const days = Math.floor((Date.now() - new Date(note.publishedAt).getTime()) / (1000 * 3600 * 24));
    timeLabel = `已发布 ${days} 天`;
    if (days <= 3) {
      normTime = 0.95;
    } else if (days <= 7) {
      normTime = 0.85;
    } else if (days <= 14) {
      normTime = 0.75;
    } else if (days <= 30) {
      normTime = 0.60;
    } else {
      normTime = Math.max(0.25, 0.50 - (days - 30) * 0.005);
    }
  }

  const norms = [normLikes, normCollects, normTime, normComments];
  const coords = angles.map((ang, i) => ({
    x: cx + Math.cos(ang) * norms[i] * maxR,
    y: cy + Math.sin(ang) * norms[i] * maxR,
    endX: cx + Math.cos(ang) * maxR,
    endY: cy + Math.sin(ang) * maxR,
  }));

  const polygonPoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  const formatNum = (n: number) => {
    if (n >= 10000) return (n / 10000).toFixed(1) + 'w';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'k';
    return String(n);
  };

  return {
    hasData: true,
    likesText: formatNum(rawLikes),
    collectsText: formatNum(rawCollects),
    commentsText: formatNum(rawComments),
    timeText: timeLabel,
    polygonPoints,
    coords,
  };
}

export function AIDecisionHub({
  note,
  busy,
  running,
  onApprove,
  onIgnore,
  onFavorite,
  onBrief,
  onStopBrief,
  briefTask,
  instructions = '',
  setInstructions,
  onSelectNote,
}: Props) {
  const radarGradId = useId().replace(/:/g, '');
  const brief = note?.decisionBrief,
    ready = brief?.source === 'opencode' && brief.status === 'ready';
  const ownTask=briefTask?.noteId===note?.id?briefTask:undefined;
  const briefRunning=isBriefRunning(ownTask);
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{setNow(Date.now());if(!briefRunning)return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[briefRunning,ownTask?.startedAt]);
  const legacyLabelError=brief?.status==='failed'&&/最多支持\s*20\s*个候选标签/.test(brief.error||'');

  // 1. 抓取到的 4 维真实互动参数雷达图计算
  const radar = calculateMetricsRadar(note);

  const isApproved = ['approved', 'queued', 'done'].includes(note?.status || '');
  const isIgnored = note?.status === 'ignored';
  const action =
    'rounded-xl border border-white/20 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C9C5FF] transition-colors cursor-pointer';

  // 两个子页面 Tab 切换：'decision' (决策画像) | 'logs' (审批日志)
  const [hubTab, setHubTab] = useState<'decision' | 'logs'>('decision');

  // 审批历史日志状态 (从 AutoReviewSettings 迁移至此)
  const [logItems, setLogItems] = useState<any[]>([]);
  const [logTotal, setLogTotal] = useState(0);
  const [logOffset, setLogOffset] = useState(0);
  const [onlyCurrentNote, setOnlyCurrentNote] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logError, setLogError] = useState('');
  const logsContainerRef = useRef<HTMLDivElement>(null);

  const loadLogs = useCallback(async () => {
    setLoadingLogs(true);
    setLogError('');
    try {
      const url = `/social-app/api/auto-review/logs?offset=${logOffset}&limit=10${
        onlyCurrentNote && note?.id ? '&noteId=' + encodeURIComponent(note.id) : ''
      }`;
      const res = await fetch(url, {
        headers: { 'x-social-request': '1' },
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) throw new Error(`日志接口请求失败: ${res.status}`);
      const data = await res.json();
      setLogItems(data.items || []);
      setLogTotal(data.total || 0);
    } catch (err: any) {
      setLogError(err.message || '获取审批日志失败');
    } finally {
      setLoadingLogs(false);
    }
  }, [logOffset, onlyCurrentNote, onlyCurrentNote ? note?.id : '']);

  useEffect(() => {
    if (hubTab === 'logs') {
      void loadLogs();
      const timer = setInterval(() => {
        void loadLogs();
      }, 3000);
      return () => clearInterval(timer);
    }
  }, [hubTab, loadLogs]);

  return (
    <aside
      aria-label="AI深度审核决策中枢"
      className="relative flex h-full max-h-full min-h-0 min-w-0 overflow-hidden flex-col rounded-3xl border border-[#0131CD]/20 bg-gradient-to-b from-[#080F35] to-[#080F35] p-4 sm:p-4.5 text-[#E8EFFF] shadow-xl"
    >
      <header className="border-b border-white/15 pb-2.5 shrink-0">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base sm:text-lg font-black tracking-tight text-white">
            <Sparkles size={18} className="text-[#B9FC01]" />
            AI 深度审核决策中枢
          </h3>
          <span className="text-xs text-white/65 font-medium">智能研判与日志审计</span>
        </div>

        {/* AI决策中枢标题下方的两个 Tab 页面切换导航 */}
        <div className="flex items-center gap-2 mt-2.5 pt-2 border-t border-white/15" role="tablist" aria-label="决策中枢视图切换">
          <button
            type="button"
            role="tab"
            aria-selected={hubTab === 'decision'}
            onClick={() => setHubTab('decision')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              hubTab === 'decision'
                ? 'bg-[#0131CD] text-white shadow-sm ring-1 ring-[#C9C5FF]/40'
                : 'text-white/70 hover:text-white hover:bg-white/10'
            }`}
          >
            <Activity size={13} className={hubTab === 'decision' ? 'text-[#B9FC01]' : ''} />
            <span>决策画像</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={hubTab === 'logs'}
            onClick={() => setHubTab('logs')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              hubTab === 'logs'
                ? 'bg-[#0131CD] text-white shadow-sm ring-1 ring-[#C9C5FF]/40'
                : 'text-white/70 hover:text-white hover:bg-white/10'
            }`}
          >
            <History size={13} className={hubTab === 'logs' ? 'text-[#B9FC01]' : ''} />
            <span>审批日志</span>
            {logTotal > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#B9FC01] text-[#080F35] font-bold font-mono">
                {logTotal}
              </span>
            )}
          </button>
        </div>
      </header>

      {hubTab === 'decision' ? (
        <div className="flex-1 min-h-0 flex flex-col overflow-y-auto space-y-2.5 pr-0.5">

      {/* 1. 抓取参数 4 维度科技感雷达图 (点赞 · 收藏 · 评论 · 发布时效) */}
      <section aria-label="4维抓取参数雷达图" className="py-2 border-b border-white/15">
        <div className="flex items-center justify-between mb-1 px-1">
          <span className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
            <Activity size={15} className="text-[#B9FC01]" />
            <span>抓取参数 4 维雷达图</span>
          </span>
          <span className="text-[11px] text-white/65 font-medium">平台真实表现</span>
        </div>

        <div className="relative flex items-center justify-center">
          <svg className="w-full max-w-[260px] h-40" viewBox="0 0 280 176" role="img" aria-label="4维抓取参数雷达图">
            <defs>
              <linearGradient id={radarGradId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#0131CD" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#C9C5FF" stopOpacity="0.35" />
              </linearGradient>
            </defs>

            {/* 4 层菱形同心刻度线 */}
            {[13, 26, 39, 52].map((r, idx) => (
              <polygon
                key={idx}
                points={`140,${88 - r} ${140 + r},88 140,${88 + r} ${140 - r},88`}
                fill="none"
                stroke="rgba(201, 197, 255, 0.32)"
                strokeWidth={idx === 3 ? '1.5' : '1'}
                strokeDasharray={idx < 3 ? '3 3' : 'none'}
              />
            ))}

            {/* 4 条十字轴线 */}
            <line x1="140" y1="36" x2="140" y2="140" stroke="rgba(201, 197, 255, 0.25)" strokeWidth="1" strokeDasharray="2 2" />
            <line x1="88" y1="88" x2="192" y2="88" stroke="rgba(201, 197, 255, 0.25)" strokeWidth="1" strokeDasharray="2 2" />

            {/* 雷达图数据多边形 */}
            <polygon
              points={radar.polygonPoints}
              fill={`url(#${radarGradId})`}
              stroke="#B9FC01"
              strokeWidth="2"
            />

            {/* 4 维顶点高光小圆点 */}
            {radar.coords.map((c, i) => (
              <circle
                key={i}
                cx={c.x}
                cy={c.y}
                r="3.2"
                fill="#B9FC01"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
            ))}

            {/* 4 轴标签与真实抓取数值 */}
            <text x="140" y="16" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="bold">
              点赞 {radar.likesText}
            </text>

            <text x="206" y="92" textAnchor="start" fill="#C9C5FF" fontSize="12" fontWeight="bold">
              收藏 {radar.collectsText}
            </text>

            <text x="140" y="166" textAnchor="middle" fill="#C9C5FF" fontSize="12" fontWeight="bold">
              时效 {radar.timeText}
            </text>

            <text x="74" y="92" textAnchor="end" fill="#B9FC01" fontSize="12" fontWeight="bold">
              评论 {radar.commentsText}
            </text>
          </svg>
        </div>
      </section>

      {/* 3. 结构化快速分析简报 */}
      <section
        aria-labelledby="analysis-brief-heading"
        className="rounded-2xl border border-white/15 bg-white/5 p-3 sm:p-3.5 text-xs sm:text-sm leading-relaxed space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h4 id="analysis-brief-heading" className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-white">
            <Sparkles size={15} className="text-[#B9FC01]" />
            快速分析简报
          </h4>
          <button
            type="button"
            onClick={onBrief}
            disabled={busy || running || briefRunning || !note?.preview || !onBrief}
            className="rounded-full bg-[#0131CD] px-3.5 py-1 text-xs font-bold text-white hover:bg-[#0131CD]/90 disabled:opacity-40 transition-colors cursor-pointer shadow-xs shrink-0"
          >
            {briefRunning ? (ownTask?.status==='stopping'?'正在停止…':'正在快速研判…') : ready ? '重新生成简报' : '快速生成简报'}
          </button>
        </div>
        {briefRunning ? (
          <div className="space-y-1.5 rounded-xl border border-[#C9C5FF]/35 bg-white/5 p-2.5">
            <p role="status" className="text-xs sm:text-sm text-white">正在研判：{ownTask?.title || note?.title}</p>
            <div className="flex items-center justify-between gap-2"><span className="font-mono text-xs sm:text-sm text-[#C9C5FF]">已用时 {briefElapsed(ownTask||{},now)}</span>
              <button type="button" onClick={onStopBrief} disabled={!onStopBrief||ownTask?.status==='stopping'} className="rounded-lg border border-white/25 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-50">{ownTask?.status==='stopping'?'正在停止…':'停止研判'}</button>
            </div>
          </div>
        ) : ready ? (
          <BriefResult brief={brief} noteTitle={note?.title} />
        ) : (
          <p
            role={brief?.status === 'failed' ? 'alert' : 'status'}
            className="text-white/70 text-xs sm:text-sm leading-relaxed"
          >
            {ownTask?.status==='cancelled' ? '已停止研判，可重新生成简报。' : legacyLabelError ? '上次简报因旧版标签限制失败，该问题已修复，请重新生成。' : brief?.status === 'failed'
              ? `上次简报生成失败：${brief.error || '请重试'}`
              : brief?.status === 'cancelled' ? '已停止研判，可重新生成简报。'
              : brief?.status === 'conflict' ? brief.reason
              : brief?.status === 'running' ? '上次研判已中断，请重新生成简报。'
              : brief?.status === 'insufficient'
              ? brief.reason
              : note?.preview
              ? '点击右侧“快速生成简报”，即可由大模型进行快速深度分析并给出核准结论。'
              : '未提供已缓存正文，无法生成内容简报；已清理缓存的笔记需重新采集。'}
          </p>
        )}
        {!briefRunning && (ownTask?.finishedAt || brief?.finishedAt) && <p className="text-[11px] text-white/55">{brief?.status==='cancelled'?'停止时已用时':'本次耗时'} {briefElapsed(ownTask?.startedAt?ownTask:brief||{})}</p>}
      </section>

      {setInstructions && (
        <label className="mt-2 block text-xs sm:text-sm font-bold text-white">
          人工审核批注（可选，最多2000字）
          <textarea
            className="mt-1.5 w-full rounded-xl border border-white/20 bg-white/5 p-2.5 text-xs sm:text-sm text-white outline-none focus:border-[#B9FC01] placeholder:text-white/45 resize-none font-normal leading-relaxed"
            rows={2}
            value={instructions}
            maxLength={2000}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="补充人工判断或复核意见"
          />
        </label>
      )}
    </div>
  ) : (
    <section aria-label="审批历史日志" className="flex-1 min-h-0 flex flex-col py-3 space-y-3 overflow-hidden pr-0.5">
      {/* 工具栏：仅当前笔记筛选 + 刷新日志按钮 */}
      <div className="flex flex-wrap justify-between items-center gap-2 px-1">
        <label className="text-xs text-white/75 flex items-center gap-1.5 cursor-pointer select-none">
          <input
            type="checkbox"
            className="rounded border-white/30 bg-white/10 text-[#0131CD] focus:ring-[#C9C5FF]"
            checked={onlyCurrentNote}
            disabled={!note?.id}
            onChange={(e) => {
              setOnlyCurrentNote(e.target.checked);
              setLogOffset(0);
            }}
          />
          <span>仅查看当前笔记</span>
        </label>

        <button
          type="button"
          disabled={loadingLogs}
          onClick={() => void loadLogs()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-all cursor-pointer disabled:opacity-40"
        >
          <RefreshCw size={12} className={loadingLogs ? 'animate-spin' : ''} />
          <span>刷新日志</span>
        </button>
      </div>

      <p className="text-xs text-white/65 px-1">
        共 {logTotal} 条审批记录 · 包含 AI 深度自动审批、人工复核与设置变更，按时间倒序留存。
      </p>

      {logError && (
        <div className="p-3 rounded-xl bg-white/10 border border-white/30 text-xs text-white">
          {logError}
        </div>
      )}

      {/* 日志卡片滚动列表 */}
      <div ref={logsContainerRef} className="space-y-3 flex-1 min-h-0 overflow-y-auto overscroll-contain">
        {logItems.map((log: any) => (
          <article
            key={log.id}
            className="rounded-2xl border border-white/15 bg-white/5 p-3.5 text-xs text-white space-y-2 shadow-sm"
          >
            <div className="flex flex-wrap justify-between items-center gap-2">
              <div className="flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                    log.decision === 'approved'
                      ? 'bg-[#B9FC01] text-[#080F35]'
                      : log.decision === 'ignored'
                      ? 'bg-white/15 text-white border border-white/25'
                      : log.type === 'brief' || log.type === 'manual'
                      ? 'bg-[#0131CD] text-white'
                      : 'bg-[#C9C5FF] text-[#080F35]'
                  }`}
                >
                  {log.type === 'settings'
                    ? '审批参数变更'
                    : log.type === 'manual'
                    ? '人工审批'
                    : log.type === 'brief'
                    ? 'OpenCode 研判简报'
                    : `AI 审批 · ${verdicts[log.decision || ''] || log.decision || '待核验'}`}
                </span>
                {log.confidence !== undefined && log.confidence !== null && (
                  <span className="text-[11px] font-mono text-[#C9C5FF]">
                    置信度 {(log.confidence * 100).toFixed(1)}%
                  </span>
                )}
              </div>
              <time className="text-[11px] text-white/55 font-mono">
                {new Date(log.at || '').toLocaleString('zh-CN')}
              </time>
            </div>

            {log.title && (
              log.noteId ? (
                <button
                  type="button"
                  onClick={() => onSelectNote?.(log.noteId)}
                  className={`text-left font-bold text-[13px] leading-snug break-words transition-all cursor-pointer flex items-center gap-1.5 group ${
                    note?.id === log.noteId
                      ? 'text-[#B9FC01] underline underline-offset-4 decoration-[#B9FC01] font-extrabold'
                      : 'text-[#C9C5FF] hover:text-white hover:underline underline-offset-2'
                  }`}
                  title={`点击溯源并选中此笔记: ${log.title}`}
                >
                  <span>{log.title}</span>
                  <ExternalLink size={12} className="inline-block shrink-0 opacity-70 group-hover:opacity-100 transition-opacity" />
                  {note?.id === log.noteId && (
                    <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded bg-[#0131CD] text-white font-semibold no-underline shrink-0">
                      当前选中
                    </span>
                  )}
                </button>
              ) : (
                <p className="font-bold text-white text-[13px] break-words">
                  {log.title}
                </p>
              )
            )}

            {log.reason && (
              <p className="text-white/80 leading-relaxed break-words bg-white/5 p-2 rounded-lg border border-white/10">
                {log.reason}
              </p>
            )}

            {log.type !== 'settings' && (
              <div className="flex items-center gap-2 text-[11px] text-white/65">
                <span>
                  {verdicts[log.from || ''] || log.from || '待审批'} → {verdicts[log.to || ''] || log.to || '待审批'}
                </span>
                {log.applied === false && <span className="text-[#C9C5FF]">· 未应用 (状态已变化)</span>}
                {log.outcome === 'failed' && <span className="text-[#C9C5FF]">· 模型调用异常</span>}
              </div>
            )}

            {/* 折叠详情：分析依据与完整参数快照 */}
            <details className="mt-1 pt-1 border-t border-white/10 text-[11px]">
              <summary className="cursor-pointer text-[#C9C5FF] hover:text-white select-none">
                查看分析依据与原始快照
              </summary>
              {log.analysis && (
                <p className="mt-2 p-2 rounded-lg bg-white/5 text-white/80 whitespace-pre-wrap break-words">
                  {log.analysis}
                </p>
              )}
              {log.evidence && (
                <blockquote className="my-2 border-l-2 border-[#C9C5FF] pl-2.5 text-white/75 break-words">
                  {log.evidence}
                </blockquote>
              )}
              <pre className="mt-2 max-h-44 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-white/5 p-2.5 text-[10.5px] text-white/80 font-mono border border-white/10">
                {JSON.stringify(
                  {
                    日志编号: log.id,
                    批次号: log.runId,
                    大模型: log.model,
                    规则版本: log.rubricVersion,
                    置信度: log.confidence,
                    研报简报: log.brief,
                    配置: log.settings,
                  },
                  null,
                  2
                )}
              </pre>
            </details>
          </article>
        ))}

        {!loadingLogs && logItems.length === 0 && (
          <div className="p-8 text-center text-white/65 space-y-2">
            <FileText size={24} className="mx-auto text-white/50 mb-1" />
            <p className="text-sm font-medium text-white/80">暂无审批历史日志</p>
            <p className="text-xs text-white/55">在左侧点击“开始审批”执行审批后，记录将实时留存于此。</p>
          </div>
        )}
      </div>

      {/* 分页控制栏 */}
      <div className="flex justify-between items-center pt-2 border-t border-white/15 shrink-0">
        <button
          type="button"
          disabled={logOffset === 0 || loadingLogs}
          onClick={() => setLogOffset((prev) => Math.max(0, prev - 10))}
          className="px-3 py-1 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-white disabled:opacity-30 cursor-pointer"
        >
          上一页
        </button>
        <span className="text-xs text-white/70 font-mono">
          第 {Math.floor(logOffset / 10) + 1} 页 / 共 {Math.max(1, Math.ceil(logTotal / 10))} 页
        </span>
        <button
          type="button"
          disabled={logOffset + 10 >= logTotal || loadingLogs}
          onClick={() => setLogOffset((prev) => prev + 10)}
          className="px-3 py-1 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-white disabled:opacity-30 cursor-pointer"
        >
          下一页
        </button>
      </div>
    </section>
  )}

      {/* 底部统一审批控制栏 */}
      <footer className="mt-2 shrink-0 space-y-2 border-t border-white/15 pt-2.5">
        {hubTab === 'logs' && note && (
          <div className="flex items-center justify-between text-[11px] text-white/70 px-0.5">
            <span className="text-[#C9C5FF] font-semibold shrink-0">当前选中笔记：</span>
            <span className="truncate text-white font-medium ml-1" title={note.title}>{note.title}</span>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={busy || !note || isIgnored}
            onClick={onIgnore}
            className={`${action} flex items-center justify-center gap-1.5 py-2 text-xs sm:text-sm font-bold border-white/25 bg-white/10 text-white hover:bg-white/20`}
          >
            <ThumbsDown size={15} />
            {isIgnored ? '已不通过' : '审批不通过'}
          </button>
          <button
            type="button"
            disabled={busy || !note || isApproved}
            onClick={onApprove}
            className="rounded-xl border border-[#B9FC01] px-3 py-2 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold bg-[#B9FC01] text-[#080F35] hover:bg-[#E8EFFF] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <CheckCircle2 size={15} className="text-[#080F35]" />
            <span>{isApproved ? '已审批通过' : '审批通过'}</span>
          </button>
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px] text-white/65 font-medium">
          <span>审批使用已采集正文，不重复提取。</span>
          {onFavorite && (
            <button
              type="button"
              onClick={onFavorite}
              disabled={busy || !note}
              className="flex items-center gap-1 text-white/75 hover:text-[#B9FC01] disabled:opacity-40 cursor-pointer font-semibold"
            >
              <Star size={13} />
              {note?.favorited || note?.status === 'favorited' ? '已收藏' : '加入收藏'}
            </button>
          )}
        </div>
      </footer>
    </aside>
  );
}
