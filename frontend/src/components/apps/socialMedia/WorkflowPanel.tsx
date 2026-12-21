import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Heart,
  Star,
  MessageCircle,
  Share2,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  ExternalLink,
  SlidersHorizontal,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Inbox,
  ThumbsDown,
  CheckCheck,
  Bookmark,
  X,
  Play,
  BookOpen,
  Maximize2,
  Search,
  Box,
  Tag,
  Clock,
  RefreshCw,
} from 'lucide-react';
import CometDial from '../../common/CometDial';
import { AIDecisionHub, briefElapsed, isBriefRunning, type BriefTask, type DecisionBrief } from './AIDecisionHub';
import { AutoReviewSettings } from './AutoReviewSettings';

/** 对齐太玄天青板岩规范：3D 水晶放大镜与科技文档矢量插画 */
function Discovery3DIllustration() {
  return (
    <div className="hidden md:block absolute right-0 lg:right-4 top-1/2 -translate-y-1/2 w-44 lg:w-56 h-36 pointer-events-none select-none opacity-90 z-0">
      <svg viewBox="0 0 220 150" className="w-full h-full drop-shadow-sm" fill="none">
        <defs>
          <linearGradient id="docGrad1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#C9C5FF" stopOpacity="0.7" />
          </linearGradient>
          <linearGradient id="docGrad2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E8EFFF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#C9C5FF" stopOpacity="0.8" />
          </linearGradient>
          <linearGradient id="glassGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#C9C5FF" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#0131CD" stopOpacity="0.18" />
          </linearGradient>
          <linearGradient id="lensRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#C9C5FF" />
            <stop offset="100%" stopColor="#080F35" />
          </linearGradient>
        </defs>

        {/* 柔和天青微光晕 */}
        <circle cx="115" cy="75" r="50" fill="#C9C5FF" fillOpacity="0.12" filter="blur(16px)" />

        {/* 漂浮的底层文档 */}
        <g transform="rotate(-12 100 70)">
          <rect x="60" y="30" width="75" height="92" rx="14" fill="url(#docGrad1)" stroke="#ffffff" strokeWidth="2.5" />
          <line x1="74" y1="48" x2="110" y2="48" stroke="#C9C5FF" strokeWidth="3" strokeLinecap="round" />
          <line x1="74" y1="60" x2="120" y2="60" stroke="#C9C5FF" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="74" y1="72" x2="105" y2="72" stroke="#C9C5FF" strokeWidth="2.5" strokeLinecap="round" />
        </g>

        {/* 漂浮的上层主文档卡片 */}
        <g transform="rotate(4 120 75)">
          <rect x="80" y="32" width="80" height="96" rx="16" fill="url(#docGrad2)" stroke="#ffffff" strokeWidth="2.5" />
          <circle cx="102" cy="52" r="8" fill="#0131CD" fillOpacity="0.2" />
          <line x1="116" y1="52" x2="145" y2="52" stroke="#0131CD" strokeWidth="3" strokeLinecap="round" />
          <line x1="94" y1="70" x2="148" y2="70" stroke="rgba(8, 15, 53, 0.45)" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.7" />
          <line x1="94" y1="82" x2="138" y2="82" stroke="rgba(8, 15, 53, 0.45)" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.7" />
          <line x1="94" y1="94" x2="125" y2="94" stroke="rgba(8, 15, 53, 0.45)" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.7" />
        </g>

        {/* 3D 水晶质感科技放大镜 */}
        <g transform="translate(18, -4)">
          <circle cx="125" cy="74" r="28" fill="url(#glassGrad)" stroke="url(#lensRing)" strokeWidth="4.5" />
          <path d="M108,61 A21,21 0 0,1 136,53" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.9" />
          <rect x="144" y="93" width="9" height="34" rx="4.5" transform="rotate(-45 144 93)" fill="#080F35" stroke="#080F35" strokeWidth="1.5" />
          <rect x="145" y="94" width="3" height="30" rx="1.5" transform="rotate(-45 144 93)" fill="#C9C5FF" fillOpacity="0.85" />
        </g>

        {/* 灵感悬浮粒子与高光星芒 */}
        <circle cx="48" cy="45" r="3.5" fill="#C9C5FF" fillOpacity="0.8" />
        <circle cx="40" cy="80" r="2.5" fill="#C9C5FF" fillOpacity="0.6" />
        <circle cx="180" cy="58" r="3" fill="#C9C5FF" fillOpacity="0.8" />
        <path d="M185 36 L187 42 L193 44 L187 46 L185 52 L183 46 L177 44 L183 42 Z" fill="#0131CD" fillOpacity="0.8" />
      </svg>
    </div>
  );
}
type TopicScore = { topic: string; confidence?: number };
type Rules = { mode: string; keyword: string; topics: string; publishedAfter: string; minLikes: number; minCollects: number; minComments: number; maxDays: number; limit: number };
type Note = {
  id: string;
  url: string;
  title: string;
  visitedAt?: string;
  preview?: string;
  status: string;
  phase?: string;
  reason?: string;
  likes: number | null;
  collects: number | null;
  comments: number | null;
  dateRaw?: string;
  instructions?: string;
  scope?: { body: boolean; comments: boolean };
  match?: {choice?: string; topics?: TopicScore[]; rubricVersion?: string; bestTopic?: string; score: number | null; reason?: string; preference: string; scope: string; confidence?: number; assessedAt: string};
  result?: { body: string; comments: { author: string; text: string; date: string }[]; commentScope: string };
  images?: string[];
  localImages?: string[];
  imageDownloadError?: string;
  cover?: string;
  author?: string;
  authorAvatar?: string;
  favorited?: boolean;
  ignoredReason?: string;
  decisionBrief?: DecisionBrief;
  manualTags?: {topics:string[];inputHash:string;at:string};
  autoReview?: {id:string;at:string;decision:string;analysis:string;reason:string;score:number|null;confidence:number|null;evidence:string};
};
type Snapshot = { briefTasks?: BriefTask[]; notes: Note[]; rules: Rules; task: { status: string; error?: string; stats?: {visited: number; pending: number; ignored: number}; logs: { at: string; message: string; topicScores?: TopicScore[]; matchScore?: number | null; matchConfidence?: number; confidence?: number }[] } };
const defaults: Rules = { mode: 'home', keyword: '', topics: '', publishedAfter: '', minLikes: 0, minCollects: 0, minComments: 0, maxDays: 0, limit: 5 };
const labels: Record<string, string> = {
  pending: '待审批',
  ignored: '不感兴趣',
  queued: '审批通过',
  approved: '审批通过',
  favorited: '已收藏',
  done: '已完成',
};
const button = 'min-h-11 rounded-xl border border-[#C9C5FF] px-4 py-2 text-base text-[#080F35] hover:bg-[#E8EFFF] disabled:opacity-50 transition-colors';
const input = 'mt-1 min-h-11 min-w-0 w-full rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] px-3.5 py-2 text-base text-[#080F35] focus:border-[#C9C5FF]';
async function request(route: string, data?: unknown) {
  const timeoutMs =
    route === 'auto-review/brief' ? 660000 :
    route === 'score' ? 780000 :
    route === 'start' ? 245000 :
    route === 'workflow' || route === 'auto-review/status' ? 30000 :
    20000;
  const response = await fetch('/social-app/api/' + route, {
    method: data === undefined ? 'GET' : 'POST',
    headers: { 'x-social-request': '1', ...(data === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: data === undefined ? undefined : JSON.stringify(data),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || '操作失败');
  return result;
}
/** 小红书笔记正文富文本渲染（对齐灵动天青话题标签规范） */
function renderFormattedContent(text: string) {
  if (!text) return null;
  const parts = text.split(/(#[^\s#]+)/g);
  return (
    <div className="text-[14px] leading-relaxed text-[#080F35] whitespace-pre-wrap break-words">
      {parts.map((part, index) => {
        if (part.startsWith('#')) {
          return (
            <span
              key={index}
              className="text-[#0131CD] hover:text-[#0131CD] hover:underline cursor-pointer font-medium mr-1.5 inline-block"
            >
              {part}
            </span>
          );
        }
        return <span key={index}>{part}</span>;
      })}
    </div>
  );
}

function ReviewNote({
  note,
  busy,
  review,
  generateBrief,
  stopBrief,
  briefTask,
  onSelectNote,
}: {
  note: Note;
  busy: boolean;
  review: (id: string, status: string, instructions: string, scope: { body: boolean; comments: boolean }) => void;
  generateBrief: () => void;
  stopBrief?: () => void;
  briefTask?: BriefTask;
  onSelectNote?: (noteId: string) => void;
}) {
  const [instructions, setInstructions] = useState(note.instructions || '');
  const scope={body:true,comments:false};
  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);
  const [isContentExpanded, setIsContentExpanded] = useState(false);
  const sourceCard=useRef<HTMLDivElement>(null);
  const decisionCard=useRef<HTMLDivElement>(null);
  useEffect(() => {
    // 切换笔记时重置批注、图片轮播索引、图片加载状态与展开状态，正文回到顶部
    setInstructions(note.instructions || '');
    setActiveImgIndex(0);
    setImageFailed(false);
    setIsContentExpanded(false);
    if (sourceCard.current) {
      sourceCard.current.scrollTop = 0;
    }
    // 确保移除任何历史残留的内联 --workbench-height，高度完全由外层 CSS 规则统一控制，不随内容变动
    const card = sourceCard.current, decision = decisionCard.current;
    const columns = (card || decision)?.closest<HTMLElement>('.workbench-columns');
    if (columns) {
      columns.style.removeProperty('--workbench-height');
    }
  }, [note.id]);

  const images = ['approved','queued','done'].includes(note.status) ? (note.localImages || []) : [];
  const totalImages = images.length;

  // 提取或预置图1同款热门话题标签胶囊
  const defaultTopicTags = [...new Set(note.preview?.match(/#[^\s#]+/g)||[])].slice(0,8);

  return (
    <article className="review-note flex flex-col h-full bg-[#E8EFFF]/50">
      {/* 核心双翼协同排布：左翼情报原文展示 + 右翼图1科技感 AI 深度审核决策中枢 */}
      <div className="review-card-viewport flex-1 min-h-0 overflow-hidden p-3.5 lg:p-4">
        <div className="review-card-grid grid grid-cols-1 xl:grid-cols-12 gap-4 lg:gap-5 items-start">
          
          {/* ====================================================================
              左翼：小红书富媒体原文卡片 (占 7 列，1:1 严格对齐图1高保真设计与排版)
              ==================================================================== */}
          <div ref={sourceCard} className="review-source-card xl:col-span-7 flex flex-col rounded-3xl border border-white/80 bg-white p-4 sm:p-4.5 shadow-sm space-y-3">
            
            {/* 顶部作者栏、关注、外链与更多 (严格对齐图1) */}
            <div className="flex items-center justify-between border-b border-[#E8EFFF]/80 pb-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#C9C5FF] via-[#080F35] to-[#080F35] p-0.5 shrink-0 overflow-hidden shadow-2xs flex items-center justify-center">
                  {note.authorAvatar && ['approved','queued','done'].includes(note.status) && note.authorAvatar.startsWith('/social-app/images/') ? (
                    <img src={note.authorAvatar} alt={note.author || '作者'} className="w-full h-full object-cover rounded-full" />
                  ) : (
                    <span className="text-white text-sm font-black leading-none">
                      {(note.author || '免')[0]}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <span className="block font-bold text-[#080F35] text-sm sm:text-base truncate">
                    {note.author || '免饱啦'}
                  </span>
                  <span className="block text-xs text-[#080F35]/45 font-normal">
                    {note.dateRaw || '10-09 山东 · 小红书创作者'}
                  </span>
                </div>
              </div>

              {/* 右侧关注、外链与更多 */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  className="px-4 py-1 rounded-full text-xs font-bold text-[#080F35] border border-[#080F35] hover:bg-[#E8EFFF] transition-colors cursor-pointer shadow-2xs"
                >
                  关注
                </button>
                <a
                  href={note.url}
                  target="_blank"
                  rel="noreferrer"
                  className="p-1.5 rounded-lg text-[#080F35]/45 hover:text-[#080F35] transition-colors"
                  title="在小红书查看原文"
                >
                  <ExternalLink size={16} />
                </a>
                <button
                  type="button"
                  className="p-1.5 rounded-lg text-[#080F35]/45 hover:text-[#080F35] transition-colors cursor-pointer"
                  title="更多选项"
                >
                  <MoreHorizontal size={18} />
                </button>
              </div>
            </div>

            {/* 笔记标题与太玄灵动天青话题胶囊药丸组 */}
            <div className="space-y-3">
              <h2 className="text-lg sm:text-xl font-black text-[#080F35] leading-snug break-words tracking-tight">
                {note.title}
              </h2>

              {/* 太玄浅天青话题微胶囊药丸组 */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {defaultTopicTags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF] hover:bg-[#E8EFFF] transition-colors cursor-pointer"
                  >
                    {tag}
                  </span>
                ))}
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-[#E8EFFF] text-[#080F35]/58 hover:bg-[#E8EFFF] cursor-pointer">
                  +
                </span>
              </div>
            </div>

            {/* 笔记首图与多图轮播展台 (1:1 对齐图1：右上 1/18 药丸、左右悬浮白圆纽、底部进度小条) */}
            <div className="w-full relative aspect-[16/10] max-h-[240px] sm:max-h-[250px] bg-[#E8EFFF] rounded-2xl overflow-hidden border border-[#C9C5FF]/80 shadow-xs flex items-center justify-center group select-none">
              {/* 多图角标 1 / 18 */}
              <div className="absolute top-3 right-3 z-20 bg-black/60 backdrop-blur-md text-white text-xs font-bold px-3 py-1 rounded-full shadow-xs">
                {totalImages?activeImgIndex+1:0} / {totalImages}
              </div>

              {images.length > 0 && !imageFailed ? (
                <img
                  src={images[activeImgIndex % images.length]}
                  alt={note.title}
                  onError={() => setImageFailed(true)}
                  className="w-full h-full object-cover transition-opacity duration-300"
                />
              ) : (
                <div className="flex flex-col items-center justify-center p-6 text-center space-y-2.5 select-none">
                  <div className="w-14 h-14 rounded-2xl bg-[#0131CD] flex items-center justify-center shadow-sm ring-2 ring-[#C9C5FF]">
                    <svg viewBox="0 0 24 24" className="w-8 h-8" fill="none" aria-hidden="true">
                      <rect x="4.5" y="4.5" width="15" height="15" rx="3.2" stroke="#FFFFFF" strokeWidth="2" />
                      <path d="M8.5 9.5H15.5M8.5 13H13.5" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
                      <circle cx="15.5" cy="14.5" r="1.6" fill="#B9FC01" />
                    </svg>
                  </div>
                  <p className="text-xs font-medium text-[#080F35]/58">
                    {note.status==='ignored'?'不感兴趣':note.status==='pending'?'审批前图片占位':note.imageDownloadError||'暂无已下载图片'}
                  </p>
                </div>
              )}

              {/* 左右悬浮翻页控制器（图1白底圆纽） */}
              <button
                type="button"
                onClick={() => setActiveImgIndex((prev) => (prev > 0 ? prev - 1 : totalImages - 1))}
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/95 hover:bg-white text-[#080F35] shadow-md flex items-center justify-center opacity-80 hover:opacity-100 transition-all cursor-pointer"
                title="上一张" disabled={totalImages<2}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => setActiveImgIndex((prev) => (prev < totalImages - 1 ? prev + 1 : 0))}
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/95 hover:bg-white text-[#080F35] shadow-md flex items-center justify-center opacity-80 hover:opacity-100 transition-all cursor-pointer"
                title="下一张" disabled={totalImages<2}
              >
                <ChevronRight size={18} />
              </button>

              {/* 底部横向进度微小条 */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-black/30 backdrop-blur-xs px-2.5 py-1 rounded-full">
                {Array.from({ length: Math.min(totalImages, 8) }).map((_, idx) => (
                  <span
                    key={idx}
                    onClick={() => setActiveImgIndex(idx)}
                    className={`transition-all rounded-full cursor-pointer ${
                      idx === activeImgIndex % 8 ? 'w-4 h-1.5 bg-white shadow-xs' : 'w-1.5 h-1.5 bg-white/60 hover:bg-white/90'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* 笔记正文与“展开全部 ∨” */}
            <div className="space-y-2">
              <div
                className={`text-sm leading-relaxed text-[#080F35]/72 whitespace-pre-wrap break-words transition-all ${
                  isContentExpanded ? 'max-h-none' : 'max-h-[110px] overflow-hidden'
                }`}
              >
                {renderFormattedContent(
                  note.preview || (note.status==='ignored'?'正文缓存已清理。可查看已留存的审批简报及日志。':'正文未采集到，无法据此审核。')
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsContentExpanded(!isContentExpanded)}
                className="text-xs font-semibold text-[#0131CD] hover:text-[#0131CD] transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span>{isContentExpanded ? '收起 ∧' : '展开全部 ∨'}</span>
              </button>
            </div>

            {/* 发布时间与评论状态元信息 */}
            <div className="flex items-center justify-between text-xs text-[#080F35]/45 pt-1 border-t border-[#E8EFFF]/80">
              <span>发布时间：{note.dateRaw || '未读取到'}</span>
              <span>评论正文未提供，不参与当前研判</span>
            </div>

            {/* 小红书原版互动栏：登录评论框 + 红心点赞 + 金星收藏 + 评论 + 分享 */}
            <div className="border-t border-[#E8EFFF] pt-3 flex items-center justify-between gap-3 text-[#080F35]/72 select-none">
              <div className="flex-1 bg-[#E8EFFF]/90 hover:bg-[#E8EFFF]/70 transition-colors rounded-full px-4 py-2 flex items-center justify-between text-xs sm:text-sm text-[#080F35]/45 cursor-pointer">
                <span>登录后评论…</span>
                <span className="text-base text-[#080F35]/58">☺</span>
              </div>
              <div className="flex items-center gap-3.5 sm:gap-4 text-xs sm:text-sm font-bold text-[#080F35]/72">
                <button type="button" className="flex items-center gap-1.5 hover:text-[#080F35] transition-colors cursor-pointer" title="点赞">
                  <Heart size={18} className="text-[#080F35] fill-[#080F35]" />
                  <span className="tabular-nums">{note.likes ?? '—'}</span>
                </button>
                <button type="button" className="flex items-center gap-1.5 hover:text-[#080F35] transition-colors cursor-pointer" title="收藏">
                  <Star size={18} className="text-[#080F35] fill-[#0131CD]" />
                  <span className="tabular-nums">{note.collects ?? '—'}</span>
                </button>
                <button type="button" className="flex items-center gap-1.5 hover:text-[#0131CD] transition-colors cursor-pointer" title="评论">
                  <MessageCircle size={18} />
                  <span className="tabular-nums">{note.comments ?? '—'}</span>
                </button>
                <button type="button" className="hover:text-[#080F35] transition-colors cursor-pointer" title="分享">
                  <Share2 size={18} />
                </button>
              </div>
            </div>

          </div>

          {/* ====================================================================
              右翼：图1同款【AI 深度审核决策中枢】(占 5 列，深邃夜幕卡片，发光三维雷达图+4大渐变进度条+双决策按钮)
              ==================================================================== */}
          <div ref={decisionCard} className="review-decision-card xl:col-span-5 h-full min-h-0 flex flex-col">
            <AIDecisionHub
              note={note}
              busy={busy}
              onApprove={() => review(note.id, 'approved', instructions, scope)}
              onIgnore={() => review(note.id, 'ignored', instructions.trim() || (note.decisionBrief?.effectiveDecision==='ignored'?note.decisionBrief.reason:'人工审批不通过（未补充原因）'), scope)}
              onFavorite={() => review(note.id, 'favorited', instructions, scope)}
              onBrief={generateBrief}
              onStopBrief={stopBrief}
              briefTask={briefTask}
              instructions={instructions}
              setInstructions={setInstructions}
              onSelectNote={onSelectNote}
            >

            </AIDecisionHub>
          </div>

        </div>
      </div>
    </article>
  );
}


export function WorkflowPanel({ authNode, authStatus, authMessage }: { authNode?: React.ReactNode; authStatus?: string; authMessage?: string } = {}) {
  const [approval, setApproval] = useState<{
    running: boolean;
    stopping?: boolean;
    processed?: number;
    total?: number;
    startedAt?: string;
  }>({ running: false });
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [approvalElapsed, setApprovalElapsed] = useState(0);
  const [totalPendingCount, setTotalPendingCount] = useState(0);
  const approvalTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const approvalStartTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (approval.running) {
      if (!approvalStartTimeRef.current) {
        approvalStartTimeRef.current = approval.startedAt ? new Date(approval.startedAt).getTime() : Date.now();
      }
      approvalTimerRef.current = setInterval(() => {
        if (approvalStartTimeRef.current) {
          setApprovalElapsed(Date.now() - approvalStartTimeRef.current);
        }
      }, 100);
    } else {
      if (approvalTimerRef.current) {
        clearInterval(approvalTimerRef.current);
        approvalTimerRef.current = null;
      }
    }
    return () => {
      if (approvalTimerRef.current) {
        clearInterval(approvalTimerRef.current);
        approvalTimerRef.current = null;
      }
    };
  }, [approval.running, approval.startedAt]);

  const formatApprovalDuration = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    const tenths = Math.floor((ms % 1000) / 100);
    if (m > 0) return `${m}分${s.toString().padStart(2, '0')}秒`;
    return `${s}.${tenths}秒`;
  };

  const refreshApproval = useCallback(async () => {
    const data = await request('auto-review/settings');
    setApproval(data.status);
    if (data.status?.total) setTotalPendingCount(data.status.total);
  }, []);
  useEffect(() => {
    void refreshApproval().catch(() => {});
    const timer = setInterval(() => {
      void refreshApproval().catch(() => {});
    }, 2500);
    return () => clearInterval(timer);
  }, [refreshApproval]);
  const [rules, setRules] = useState<Rules>(defaults), [state, setState] = useState<Snapshot | null>(null);
  const [briefNow, setBriefNow] = useState(Date.now);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [filter, setFilter] = useState('pending');
  const [selectedId, setSelectedId] = useState(''), [query, setQuery] = useState('');
  const [mobileView, setMobileView] = useState<'list' | 'review'>('list');
  const [configModalOpen, setConfigModalOpen] = useState(false), [notice, setNotice] = useState('');
  const reviewHeading = useRef<HTMLHeadingElement>(null), candidateHeading = useRef<HTMLHeadingElement>(null);
  const candidateList = useRef<HTMLUListElement>(null), candidateScroll = useRef(0);
  const [focusReview, setFocusReview] = useState(0);
  const loading = useRef(false), initialized = useRef(false);
  const refresh = useCallback(async () => {
    if (loading.current || document.hidden) return; loading.current = true;
    try {
      const data = await request('workflow');
      setState(data);
      if (!initialized.current) { setRules(data.rules); initialized.current = true; }
      setError(prev => (prev.includes('timed out') || prev.includes('timeout') ? '' : prev));
    }
    catch (e) {
      const msg = e instanceof Error ? e.message : '审批池加载失败';
      if (!msg.includes('timed out') && !msg.includes('timeout')) {
        setError(msg);
      }
    }
    finally { loading.current = false; }
  }, []);
  useEffect(() => { refresh(); const timer = setInterval(refresh, 3000); return () => clearInterval(timer); }, [refresh]);
  const mutate = async (route: string, data: unknown) => {
    setBusy(true);
    setError('');
    try {
      await request(route, data);
      await refresh();
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : '操作失败';
      if (!msg.includes('timed out') && !msg.includes('timeout')) {
        setError(msg);
      }
      return false;
    } finally {
      setBusy(false);
    }
  };
  const updateBriefTask=(task:BriefTask)=>setState(previous=>previous?{...previous,briefTasks:[...(previous.briefTasks||[]).filter(t=>t.noteId!==task.noteId),task]}:previous);
  const startBrief=async(note:Note)=>{
    updateBriefTask({noteId:note.id,title:note.title,status:'starting',startedAt:new Date().toISOString()});
    try{const task=await request('auto-review/brief-start',{id:note.id});updateBriefTask(task);await refresh();}
    catch(e){updateBriefTask({noteId:note.id,title:note.title,status:'failed',finishedAt:new Date().toISOString()});setError(note.title+'：'+(e instanceof Error?e.message:'简报启动失败'));}
  };
  const stopBrief=async(id:string)=>{
    const task=state?.briefTasks?.find(t=>t.noteId===id);if(task)updateBriefTask({...task,status:'stopping'});
    try{const stopped=await request('auto-review/brief-stop',{id});if(task)updateBriefTask({...task,...stopped});await refresh();}
    catch(e){setError(e instanceof Error?e.message:'停止研判失败');await refresh();}
  };
  useEffect(()=>{if(!state?.briefTasks?.some(isBriefRunning))return;setBriefNow(Date.now());const timer=setInterval(()=>setBriefNow(Date.now()),1000);return()=>clearInterval(timer);},[state?.briefTasks]);
  const toggleApproval = async () => {
    setApprovalBusy(true);
    setError('');
    const currentPending = (state?.notes || []).filter((n) => n.status === 'pending').length;
    if (!approval.running) {
      setApprovalElapsed(0);
      approvalStartTimeRef.current = Date.now();
      setTotalPendingCount(currentPending || 20);
    }
    try {
      const status = await request(
        approval.running ? 'auto-review/stop' : 'auto-review/run',
        {}
      );
      setApproval(status);
      if (status.total) setTotalPendingCount(status.total);
      await refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : '审批操作失败';
      if (!msg.includes('timed out') && !msg.includes('timeout')) {
        setError(msg);
      }
    } finally {
      setApprovalBusy(false);
    }
  };
  const running = state?.task.status === 'running';

  const handleTriggerStart = (fromModal = false) => {
    if (authStatus && authStatus !== 'logged-in') {
      setError(authMessage || '小红书尚未确认登录，请打开独立浏览器完成检测后再开始采集');
      return;
    }
    if (fromModal) setConfigModalOpen(false);
    mutate('start', { kind: 'discover', rules });
  };

  // 4类状态统计与综合匹配：待审批、不感兴趣、审批通过、已收藏
  const count = (status: string) => state?.notes.filter(n => n.status === status).length || 0;
  const approvedCount = (count('queued') || 0) + (count('approved') || 0) + (count('done') || 0);
  const favoritedCount = state?.notes.filter(n => n.status === 'favorited' || n.favorited).length || 0;

  const notes = state?.notes.filter(n => {
    const matchesQuery = !query || n.title.toLowerCase().includes(query.toLowerCase());
    if (!matchesQuery) return false;
    if (filter === 'all') return true;
    if (filter === 'pending') return n.status === 'pending';
    if (filter === 'ignored') return n.status === 'ignored';
    if (filter === 'queued') return n.status === 'queued' || n.status === 'approved' || n.status === 'done';
    if (filter === 'favorited') return n.status === 'favorited' || n.favorited;
    return n.status === filter;
  }) || [];

  const selected = notes.find(n => n.id === selectedId) || notes[0];
  const statusLabel = state ? ({ idle: '未启动', running: '执行中', done: '已结束', failed: '失败', stopped: '已停止' } as Record<string, string>)[state.task.status] || state.task.status : '正在加载';
  useEffect(() => {
    if (!focusReview) return;
    reviewHeading.current?.focus({ preventScroll: true });
    if (window.matchMedia('(max-width: 1100px)').matches) reviewHeading.current?.scrollIntoView({ block: 'start' });
  }, [focusReview]);
  const selectNote = (id: string) => { candidateScroll.current = candidateList.current?.scrollTop || 0; setSelectedId(id); setMobileView('review'); setFocusReview(value => value + 1); };
  
  // 从审批日志溯源点击跳转选中卡片
  const handleSelectNoteFromLog = (noteId: string) => {
    const target = state?.notes.find((n) => n.id === noteId);
    if (!target) {
      setNotice('未在候选列表中找到该笔记（可能已被清理或重新采集）');
      return;
    }

    // 检查该笔记是否在当前筛选条件下可见
    const isVisibleInFilter = notes.some((n) => n.id === noteId);
    if (!isVisibleInFilter) {
      if (query.trim()) {
        setQuery('');
      }
      if (target.status === 'ignored') {
        setFilter('ignored');
      } else if (target.status === 'favorited' || target.favorited) {
        setFilter('favorited');
      } else if (target.status === 'approved' || target.status === 'queued' || target.status === 'done') {
        setFilter('queued');
      } else {
        setFilter('pending');
      }
    }

    setSelectedId(noteId);
    setMobileView('review');
    setFocusReview((value) => value + 1);

    // 平滑滚动定位左侧卡片并高亮
    requestAnimationFrame(() => {
      const cardEl = candidateList.current?.querySelector(`[data-note-id="${noteId}"]`);
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  };

  const returnToList = () => { setMobileView('list'); requestAnimationFrame(() => { if (candidateList.current) candidateList.current.scrollTop = candidateScroll.current; candidateHeading.current?.focus({ preventScroll: true }); }); };
  const submitReview = async (id: string, status: string, instructions: string, scope: { body: boolean; comments: boolean }) => {
    if (await mutate('review', { id, status, instructions, scope })) {
      let msg = '审批状态已更新';
      if (status === 'ignored') {
        msg = '已标记为【不感兴趣】，已自动清除正文与图片缓存，URL已保存至过滤库供后续抓取过滤。';
      } else if (status === 'queued' || status === 'approved') {
        msg = '已【审批通过】。';
      } else if (status === 'favorited') {
        msg = '已加入【已收藏】。';
      }
      setNotice(msg);
      setFocusReview(value => value + 1);
    }
  };
  return <section aria-label="内容发现与审核工作区" className={`min-w-0 space-y-3 ${mobileView === 'review' ? 'review-mode' : ''}`}>
    {notice && (
      <div role="status" className="flex items-center justify-between rounded-xl border border-[#080F35]/25/80 bg-[#E8EFFF] px-4 py-2.5 text-sm font-semibold text-[#080F35] shadow-2xs">
        <span>{notice}</span>
        <button type="button" onClick={() => setNotice('')} className="text-xs text-[#080F35] hover:text-[#080F35] cursor-pointer">✕ 关闭</button>
      </div>
    )}

    {/* 内容发现与采集控制中枢：置于上方，对齐太玄天青板岩规范 */}
    <section aria-labelledby="social-workflow-title" className="discovery-configuration relative rounded-[24px] p-2 sm:p-2.5 bg-white border border-[#C9C5FF] shadow-2xs overflow-hidden">
      <div className="flex flex-col lg:flex-row items-stretch gap-2 lg:gap-0 relative">
        
        {/* ====================================================================
            左侧卡片：内容发现与核心参数情报展台 (约占 72%，微冷白底浮岛，内嵌 3D 悬浮插画)
            ==================================================================== */}
        <div className="flex-1 lg:max-w-[72%] xl:max-w-[73%] bg-white rounded-[20px] lg:rounded-r-none p-5 sm:p-6 relative overflow-hidden flex flex-col justify-between">
          {/* 右上角 3D 水晶放大镜与科技文档矢量插画 */}
          <Discovery3DIllustration />

          {/* 顶部标题区（左侧图标采用小红书官方标识，占据方格大部分空间） */}
          <div className="relative z-10 flex items-center gap-3.5 mb-5 sm:mb-6">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#0131CD] border border-[#C9C5FF] flex items-center justify-center shadow-xs shrink-0">
              <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" aria-hidden="true">
                <rect x="4.5" y="4.5" width="15" height="15" rx="3.2" stroke="#FFFFFF" strokeWidth="2" />
                <path d="M8.5 9.5H15.5M8.5 13H13.5" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
                <circle cx="15.5" cy="14.5" r="1.6" fill="#B9FC01" />
              </svg>
            </div>
            <div>
              <h2 id="social-workflow-title" className="text-xl sm:text-2xl font-black text-[#080F35] tracking-tight leading-none">
                内容发现与采集
              </h2>
            </div>
          </div>

          {/* 下半部分：双排精美参数药丸徽章（去掉前缀小图标，对齐太玄微冷白底与细冷灰边框规范） */}
          <div className="relative z-10 space-y-2.5">
            {/* 第一排：发现方式 · 上限篇数 · 偏好设置 */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 text-xs sm:text-sm">
              {/* 1. 方式 */}
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-[#080F35]/86 font-semibold shadow-2xs">
                <span className="text-[#0131CD] font-bold">{rules.mode === 'home' ? '方式:' : '搜索:'}</span>
                <strong className="text-[#080F35] font-black">{rules.mode === 'home' ? '首页推荐' : (rules.keyword || '全部关键词')}</strong>
              </div>

              {/* 2. 上限 */}
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-[#080F35]/86 font-semibold shadow-2xs">
                <span className="text-[#080F35]/58 font-normal">上限:</span>
                <strong className="text-[#080F35] font-black tabular-nums">{rules.limit} 篇</strong>
              </div>

              {/* 3. 偏好 */}
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-[#080F35]/86 font-semibold shadow-2xs">
                <span className="text-[#0131CD] font-bold">偏好:</span>
                <strong className="text-[#080F35] font-black max-w-[200px] sm:max-w-[280px] truncate" title={rules.topics || '不限'}>
                  {rules.topics || '不限'}
                </strong>
              </div>
            </div>

            {/* 第二排：初筛门槛 · 时间范围 */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 text-xs sm:text-sm">
              {/* 4. 初筛门槛 */}
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-[#080F35]/86 font-semibold shadow-2xs">
                <span className="text-[#0131CD] font-bold">初筛门槛:</span>
                <strong className="text-[#080F35] font-black tabular-nums">
                  赞≥{rules.minLikes} · 藏≥{rules.minCollects} · 评≥{rules.minComments}
                </strong>
              </div>

              {/* 5. 时间 */}
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-[#080F35]/86 font-semibold shadow-2xs">
                <span className="text-[#080F35]/58 font-normal">时间:</span>
                <strong className="text-[#080F35] font-black">
                  {rules.maxDays ? `${rules.maxDays}天内` : (rules.publishedAfter ? `${rules.publishedAfter}起` : '不限')}
                </strong>
              </div>
            </div>
          </div>
        </div>

        {/* ====================================================================
            中间微冷灰对接脊线（仅在大屏展示）
            ==================================================================== */}
        <div className="hidden lg:block w-[1px] bg-[#C9C5FF] my-4 self-stretch shrink-0" />

        {/* ====================================================================
            右侧卡片：操作与控制中枢 (约占 28%，集成配置、天青黛墨主采集按钮与状态)
            ==================================================================== */}
        <div className="w-full lg:w-[28%] xl:w-[27%] bg-[#E8EFFF] rounded-[20px] lg:rounded-l-none p-5 lg:p-6 flex flex-col justify-between gap-3 shrink-0">
          
          {/* 1. 采集参数配置胶囊按钮 */}
          <button
            type="button"
            onClick={() => setConfigModalOpen(true)}
            className="w-full min-h-[46px] rounded-2xl bg-white hover:bg-[#E8EFFF] text-[#080F35] font-bold px-4 py-2.5 border border-[#C9C5FF] shadow-2xs hover:shadow-xs transition-all flex items-center justify-between cursor-pointer group"
          >
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={16} className="text-[#0131CD] group-hover:rotate-45 transition-transform" />
              <span className="text-sm font-bold text-[#080F35]">采集参数配置</span>
            </div>
            <ChevronRight size={16} className="text-[#080F35]/45 group-hover:text-[#080F35]/72 group-hover:translate-x-0.5 transition-all" />
          </button>

          {/* 2. 核心主按钮：▶ 开始采集（太玄天青黛墨质感胶囊） */}
          <button
            type="button"
            disabled={busy || running || !state}
            onClick={() => handleTriggerStart(false)}
            className={`w-full min-h-[50px] rounded-2xl font-black px-5 py-3 shadow-sm transition-all flex items-center justify-between cursor-pointer active:scale-[0.99] select-none ${
              running
                ? 'bg-[#0131CD] text-white shadow-[#0131CD]/25 animate-pulse'
                : 'bg-[#080F35] hover:bg-[#080F35] active:bg-[#080F35] text-white hover:shadow-md'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            <div className="flex items-center gap-2.5">
              <Play size={17} className="fill-white stroke-white" />
              <span className="text-base font-extrabold tracking-wide">
                {busy ? '正在处理…' : running ? '正在采集中…' : '开始采集'}
              </span>
            </div>
            <ChevronRight size={18} className="text-white/80" />
          </button>

          {/* 若正在运行，提供中止按钮 */}
          {running && (
            <button
              type="button"
              disabled={busy}
              className="w-full min-h-[38px] rounded-xl border border-[#080F35] bg-[#E8EFFF] text-[#080F35] hover:bg-[#E8EFFF] px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer text-center"
              onClick={() => mutate('stop', {})}
            >
              停止当前任务
            </button>
          )}

          {/* 3. 底部任务状态指示行 */}
          <div role="status" className="flex items-center justify-center gap-2 text-xs font-semibold text-[#080F35]/58 pt-1 select-none">
            <span className="flex h-2 w-2 relative">
              <span className={`inline-flex rounded-full h-2 w-2 ${running ? 'animate-ping absolute bg-[#C9C5FF] opacity-75' : 'bg-[#080F35]'}`} />
              <span className={`inline-flex rounded-full h-2 w-2 ${running ? 'bg-[#0131CD]' : 'bg-[#080F35]'}`} />
            </span>
            <span className="text-[#080F35]/58">
              任务：<strong className="font-bold text-[#080F35]">{statusLabel}</strong>
            </span>
            {state?.task.stats && (
              <span className="text-[#080F35]/45 text-[11px] hidden xl:inline">
                ({state.task.stats.visited}访问/{state.task.stats.pending}待审)
              </span>
            )}
          </div>
        </div>

      </div>
    </section>

    {/* 审批控制与 4 联指标 HUD 仪表廊：左侧上下双按钮（开始审批/审批设置）+ 右侧紧凑 4 联状态指标 */}
    <div className="rounded-2xl border border-[#C9C5FF] bg-white p-2.5 sm:p-3 shadow-2xs">
      <div className="flex flex-col lg:flex-row items-stretch gap-2.5 sm:gap-3 w-full">
        {/* 开头左侧：开始审批 + 审批设置 上下两个按钮（增加宽度、增加高度、字体增大） */}
        <div className="flex flex-row lg:flex-col justify-between gap-2 w-full lg:w-[195px] xl:w-[215px] shrink-0">
          <button
            type="button"
            className="flex-1 min-h-[36px] sm:min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-[13.5px] sm:text-sm font-bold text-white bg-[#080F35] hover:bg-[#080F35] active:bg-[#080F35] shadow-xs transition-all cursor-pointer active:scale-95 disabled:opacity-50"
            onClick={() => void toggleApproval()}
            disabled={approvalBusy || (approval.stopping && approval.running)}
          >
            <Play size={14} className="fill-current shrink-0" />
            <span>{approval.running ? (approval.stopping ? '正在停止…' : '停止审批') : '开始审批'}</span>
          </button>
          <AutoReviewSettings
            noteId={selectedId}
            onChanged={refresh}
            buttonClassName="flex-1 min-h-[36px] sm:min-h-[38px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#C9C5FF]/80 bg-[#E8EFFF]/80 hover:bg-[#E8EFFF] text-[13.5px] sm:text-sm font-bold text-[#0131CD] shadow-2xs transition-all cursor-pointer focus-visible:outline focus-visible:outline-2"
          />
        </div>

        {/* 右侧 4 个状态指标按钮（减小宽度，排版更紧凑内敛） */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 flex-1 min-w-0 lg:max-w-[760px] xl:max-w-[820px]">
          {/* 1. 待审批 */}
          <button
            type="button"
            onClick={() => setFilter('pending')}
            className={`relative overflow-hidden rounded-xl border px-2.5 py-1.5 sm:px-3 sm:py-2 transition-all text-left cursor-pointer group flex items-center justify-between ${
              filter === 'pending'
                ? 'border-[#C9C5FF] bg-[#E8EFFF] ring-2 ring-[#0131CD]/15 shadow-xs'
                : 'border-[#C9C5FF] bg-white hover:border-[#C9C5FF] hover:bg-[#E8EFFF] shadow-2xs'
            }`}
          >
            {/* 右上角微型趋势柱状条 */}
            <div className="absolute top-2 right-2.5 flex items-end gap-0.5 opacity-60 pointer-events-none z-10">
              <span className="w-1 h-1.5 rounded-full bg-[#080F35]" />
              <span className="w-1 h-2.5 rounded-full bg-[#080F35]" />
              <span className="w-1 h-3.5 rounded-full bg-[#080F35]" />
            </div>

            {/* 内容区：左天青黛墨徽标 + 右双行指标文字 */}
            <div className="relative z-10 flex items-center gap-2 sm:gap-2.5">
              <div className="flex h-8.5 w-8.5 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF] shadow-2xs group-hover:scale-105 transition-transform">
                <Inbox size={17} strokeWidth={2.2} />
              </div>
              <div>
                <div className="flex items-center gap-0.5 text-xs font-bold text-[#0131CD]">
                  <span>待审批</span>
                  <ChevronRight size={13} className="opacity-70" />
                </div>
                <strong className="block text-lg sm:text-xl font-black tabular-nums tracking-tight text-[#080F35] mt-0.5 leading-none">
                  {count('pending')}
                </strong>
              </div>
            </div>
          </button>

          {/* 2. 不感兴趣 */}
          <button
            type="button"
            onClick={() => setFilter('ignored')}
            className={`relative overflow-hidden rounded-xl border px-2.5 py-1.5 sm:px-3 sm:py-2 transition-all text-left cursor-pointer group flex items-center justify-between ${
              filter === 'ignored'
                ? 'border-[#C9C5FF] bg-[#E8EFFF] ring-2 ring-[#0131CD]/15 shadow-xs'
                : 'border-[#C9C5FF] bg-white hover:border-[#C9C5FF] hover:bg-[#E8EFFF] shadow-2xs'
            }`}
            title="已删除抓取缓存数据，仅保存URL供后续抓取过滤"
          >
            {/* 右上角微型趋势柱状条 */}
            <div className="absolute top-2 right-2.5 flex items-end gap-0.5 opacity-60 pointer-events-none z-10">
              <span className="w-1 h-1.5 rounded-full bg-[#080F35]" />
              <span className="w-1 h-2.5 rounded-full bg-[#080F35]" />
              <span className="w-1 h-3.5 rounded-full bg-[#080F35]" />
            </div>

            {/* 内容区：左板岩冷灰徽标 + 右双行指标文字 */}
            <div className="relative z-10 flex items-center gap-2 sm:gap-2.5">
              <div className="flex h-8.5 w-8.5 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8EFFF] text-[#080F35]/58 border border-[#C9C5FF] shadow-2xs group-hover:scale-105 transition-transform">
                <ThumbsDown size={16} strokeWidth={2.2} />
              </div>
              <div>
                <div className="flex items-center gap-0.5 text-xs font-bold text-[#080F35]/58">
                  <span>不感兴趣</span>
                  <ChevronRight size={13} className="opacity-70" />
                </div>
                <strong className="block text-lg sm:text-xl font-black tabular-nums tracking-tight text-[#080F35] mt-0.5 leading-none">
                  {count('ignored')}
                </strong>
              </div>
            </div>
          </button>

          {/* 3. 审批通过 */}
          <button
            type="button"
            onClick={() => setFilter('queued')}
            className={`relative overflow-hidden rounded-xl border px-2.5 py-1.5 sm:px-3 sm:py-2 transition-all text-left cursor-pointer group flex items-center justify-between ${
              filter === 'queued'
                ? 'border-[#C9C5FF] bg-[#E8EFFF] ring-2 ring-[#0131CD]/15 shadow-xs'
                : 'border-[#C9C5FF] bg-white hover:border-[#C9C5FF] hover:bg-[#E8EFFF] shadow-2xs'
            }`}
          >
            {/* 右上角微型趋势柱状条 */}
            <div className="absolute top-2 right-2.5 flex items-end gap-0.5 opacity-60 pointer-events-none z-10">
              <span className="w-1 h-1.5 rounded-full bg-[#080F35]" />
              <span className="w-1 h-2.5 rounded-full bg-[#080F35]" />
              <span className="w-1 h-3.5 rounded-full bg-[#080F35]" />
            </div>

            {/* 内容区：左翡翠冷灰徽标 + 右双行指标文字 */}
            <div className="relative z-10 flex items-center gap-2 sm:gap-2.5">
              <div className="flex h-8.5 w-8.5 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-[#B9FC01] text-[#080F35] border border-[#B9FC01] shadow-2xs group-hover:scale-105 transition-transform">
                <CheckCheck size={17} strokeWidth={2.4} />
              </div>
              <div>
                <div className="flex items-center gap-0.5 text-xs font-bold text-[#080F35]">
                  <span>审批通过</span>
                  <ChevronRight size={13} className="opacity-70" />
                </div>
                <strong className="block text-lg sm:text-xl font-black tabular-nums tracking-tight text-[#080F35] mt-0.5 leading-none">
                  {approvedCount}
                </strong>
              </div>
            </div>
          </button>

          {/* 4. 已收藏 */}
          <button
            type="button"
            onClick={() => setFilter('favorited')}
            className={`relative overflow-hidden rounded-xl border px-2.5 py-1.5 sm:px-3 sm:py-2 transition-all text-left cursor-pointer group flex items-center justify-between ${
              filter === 'favorited'
                ? 'border-[#C9C5FF] bg-[#E8EFFF] ring-2 ring-[#0131CD]/15 shadow-xs'
                : 'border-[#C9C5FF] bg-white hover:border-[#C9C5FF] hover:bg-[#E8EFFF] shadow-2xs'
            }`}
          >
            {/* 右上角微型趋势柱状条 */}
            <div className="absolute top-2 right-2.5 flex items-end gap-0.5 opacity-60 pointer-events-none z-10">
              <span className="w-1 h-1.5 rounded-full bg-[#080F35]" />
              <span className="w-1 h-2.5 rounded-full bg-[#080F35]" />
              <span className="w-1 h-3.5 rounded-full bg-[#080F35]" />
            </div>

            {/* 内容区：左金珀冷灰徽标 + 右双行指标文字 */}
            <div className="relative z-10 flex items-center gap-2 sm:gap-2.5">
              <div className="flex h-8.5 w-8.5 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF] shadow-2xs group-hover:scale-105 transition-transform">
                <Star size={17} className="fill-[#080F35] text-[#080F35]" />
              </div>
              <div>
                <div className="flex items-center gap-0.5 text-xs font-bold text-[#080F35]">
                  <span>已收藏</span>
                  <ChevronRight size={13} className="opacity-70" />
                </div>
                <strong className="block text-lg sm:text-xl font-black tabular-nums tracking-tight text-[#080F35] mt-0.5 leading-none">
                  {favoritedCount}
                </strong>
              </div>
            </div>
          </button>
        </div>
      </div>

      {authNode && <div className="mt-3 flex flex-wrap items-center gap-3">{authNode}</div>}
    </div>

    {/* 采集配置模态弹窗 (Modal)：不占据页面垂直空间，沉浸式配置全参数 */}
    {configModalOpen && (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-config-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#080F35]/60 backdrop-blur-xs animate-in fade-in duration-200"
        onClick={(e) => {
          if (e.target === e.currentTarget) setConfigModalOpen(false);
        }}
      >
        <div className="relative flex flex-col w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-[#C9C5FF] overflow-hidden">
          {/* 弹窗头部 */}
          <div className="flex items-center justify-between border-b border-[#C9C5FF]/80 px-6 py-4 bg-[#E8EFFF]/70">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-[#0131CD] shadow-2xs">
                <SlidersHorizontal size={19} />
              </div>
              <div>
                <h3 id="modal-config-title" className="text-base font-bold text-[#080F35]">
                  采集与发现参数配置
                </h3>
                <p className="text-xs text-[#080F35]/58 font-medium">
                  配置抓取模式、偏好关键词与互动初筛门槛；相邻笔记间随机等待 0–1 秒，首篇不等待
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

          {/* 弹窗表单主体：左右双翼协同排布（原图2左侧基础设置 + 原图3右侧门槛与3条横向拖动条权重） */}
          <form
            id="modal-discovery-form"
            onSubmit={e => {
              e.preventDefault();
              handleTriggerStart(true);
            }}
            className="flex-1 overflow-y-auto p-5 sm:p-6"
          >
            {error && (
              <div role="alert" className="mb-4 rounded-xl border border-[#080F35] bg-[#E8EFFF] p-3 text-sm font-semibold text-[#080F35]">
                {error}
              </div>
            )}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
              
              {/* ================================================================
                  左侧：图2（上下结构排列，占 5 列）
                  ================================================================ */}
              <div className="xl:col-span-5 h-full flex flex-col justify-between space-y-3 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/50 p-4 shadow-2xs">
                <div className="flex items-center justify-between border-b border-[#C9C5FF]/80 pb-2">
                  <span className="text-base font-bold text-[#080F35]">发现与搜索设置</span>
                  <span className="text-xs text-[#080F35]/58 font-medium">基础参数</span>
                </div>

                {/* 1. 发现方式 */}
                <label className="text-sm font-semibold text-[#080F35]/72 block space-y-1">
                  <span>发现方式</span>
                  <select
                    name="discovery-mode"
                    className={input}
                    value={rules.mode}
                    onChange={e => setRules({ ...rules, mode: e.target.value })}
                  >
                    <option value="home">首页推荐点击</option>
                    <option value="search">按关键词搜索</option>
                  </select>
                </label>

                {/* 2. 搜索关键词 */}
                <label className="text-sm font-semibold text-[#080F35]/72 block space-y-1">
                  <span>搜索关键词</span>
                  <input
                    name="search-keyword"
                    autoComplete="off"
                    className={input}
                    maxLength={120}
                    required={rules.mode === 'search'}
                    disabled={rules.mode !== 'search'}
                    value={rules.keyword}
                    onChange={e => setRules({ ...rules, keyword: e.target.value })}
                    placeholder={rules.mode === 'home' ? '从当前首页发现内容' : '输入搜索内容'}
                  />
                </label>

                {/* 3. 主题偏好关键词 */}
                <label className="text-sm font-semibold text-[#080F35]/72 block space-y-1">
                  <span>主题偏好关键词（逗号分隔，匹配任一项）</span>
                  <input
                    name="topic-preferences"
                    autoComplete="off"
                    className={input}
                    maxLength={500}
                    value={rules.topics}
                    onChange={e => setRules({ ...rules, topics: e.target.value })}
                    placeholder="AI工具，产品设计，浏览器代理"
                  />
                </label>

                {/* 4. 本次最多访问 */}
                <label className="text-sm font-semibold text-[#080F35]/72 block space-y-1">
                  <span>本次最多访问（篇）</span>
                  <input
                    name="visit-limit"
                    type="number"
                    className={input}
                    min={1}
                    max={30}
                    required
                    value={rules.limit}
                    onChange={e => setRules({ ...rules, limit: Number(e.target.value) })}
                  />
                </label>
              </div>

              {/* ================================================================
                  右侧：图3（上下并列，3条横向拖动条权重，占 7 列）
                  ================================================================ */}
              <div className="xl:col-span-7 h-full flex flex-col justify-between space-y-3.5 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/50 p-4 shadow-2xs">
                
                {/* 图3 上半部分：互动与时间阈值 */}
                <fieldset className="space-y-2">
                  <div className="flex items-center justify-between border-b border-[#C9C5FF]/80 pb-1.5">
                    <legend className="text-base font-bold text-[#080F35]">互动与时间阈值</legend>
                    <span className="text-xs text-[#080F35]/58 font-medium">初筛过滤门槛</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                    {([['minLikes', '最低点赞', 1000000000], ['minCollects', '最低收藏', 1000000000], ['minComments', '最低评论', 1000000000], ['maxDays', '最近多少天', 3650]] as const).map(([key, title, max]) => (
                      <label key={key} className="text-xs font-semibold text-[#080F35]/72 block space-y-1">
                        <span>{title}</span>
                        <input
                          name={key}
                          type="number"
                          className="mt-0.5 min-h-9 min-w-0 w-full rounded-lg border border-[#C9C5FF] bg-white px-2.5 py-1 text-sm focus-visible:outline focus-visible:outline-2"
                          min={0}
                          max={max}
                          required
                          value={rules[key]}
                          onChange={e => setRules({ ...rules, [key]: Number(e.target.value) })}
                        />
                      </label>
                    ))}
                    <label className="text-xs font-semibold text-[#080F35]/72 block sm:col-span-2 space-y-1">
                      <span>最早发布日期</span>
                      <input
                        name="published-after"
                        type="date"
                        className="mt-0.5 min-h-9 min-w-0 w-full rounded-lg border border-[#C9C5FF] bg-white px-2.5 py-1 text-sm focus-visible:outline focus-visible:outline-2"
                        value={rules.publishedAfter || ''}
                        onChange={e => setRules({ ...rules, publishedAfter: e.target.value })}
                      />
                    </label>
                  </div>
                </fieldset>

              </div>

            </div>
          </form>

          {/* 弹窗底部操作条 */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#C9C5FF]/80 bg-[#E8EFFF] px-6 py-3.5">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-[#080F35]">按关键词、互动与时间条件采集</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setConfigModalOpen(false)}
                className="rounded-xl border border-[#C9C5FF] bg-white px-4 py-2 text-sm font-semibold text-[#080F35]/72 hover:bg-[#E8EFFF] transition-colors cursor-pointer"
              >
                完成配置并关闭
              </button>
              <button
                type="submit"
                form="modal-discovery-form"
                disabled={busy || running || !state}
                className="workbench-primary text-sm font-bold shadow-md cursor-pointer"
              >
                {busy ? '正在处理…' : '保存并开始采集'}
              </button>
            </div>
          </div>
        </div>
      </div>
    )}

    {error && <p role="alert" className="rounded-lg bg-[#E8EFFF] p-3 text-sm text-[#080F35]">{error}</p>}
    {state?.task.status === 'failed' && state.task.error && (
      <p role="alert" className="rounded-lg bg-[#E8EFFF] p-3 text-sm text-[#080F35] whitespace-pre-wrap break-words">
        执行失败：{state.task.error}
      </p>
    )}

    {/* 用户要求：图1中中间过渡行（人工审批后进入执行队列，入队后需点击执行）已直接去掉，直接进入主体 columns */}
    {/* 核心双栏排布：左侧候选列表 + 右侧内容审核与决策中枢 (1:1 严格对齐图1高保真设计) */}
    <div className="workbench-columns">
      
      {/* ====================================================================
          左栏：候选内容列表 (使用绝对定位包装盒，确保左边底部与右边完全同高对齐)
          ==================================================================== */}
      <div className={`workbench-candidates-wrapper ${mobileView === 'review' ? 'mobile-hidden' : ''}`}>
        <section aria-labelledby="candidate-title" className="workbench-candidates rounded-3xl border border-white/80 bg-white/95 shadow-sm p-4 sm:p-5 flex flex-col">
          {/* 顶部标题栏与天青黛墨审批按钮 */}
          <div className="flex flex-wrap gap-2 items-center justify-between pb-3.5 border-b border-[#C9C5FF] shrink-0">
            <h2 ref={candidateHeading} tabIndex={-1} id="candidate-title" className="text-base sm:text-lg font-black text-[#080F35] tracking-tight">
              候选内容 <span className="text-xs sm:text-sm font-normal text-[#080F35]/45">({state ? notes.length : '—'})</span>
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="p-1.5 rounded-xl border border-[#C9C5FF] text-[#080F35]/45 hover:text-[#080F35] hover:bg-[#E8EFFF] transition-colors cursor-pointer"
                title="展开 / 最大化"
              >
                <Maximize2 size={15} />
              </button>
            </div>
          </div>

          {/* 开始审批后的处理计时与动态进度条 */}
          {(approval.running || (approval.processed !== undefined && approval.processed > 0) || approvalElapsed > 0) && (
            <div className="py-2.5 px-3.5 my-2.5 rounded-2xl bg-[#E8EFFF] border border-[#C9C5FF] shadow-2xs space-y-2">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 font-bold text-[#080F35]">
                  <RefreshCw size={13} className={`text-[#0131CD] ${approval.running ? 'animate-spin' : ''}`} />
                  <span>
                    {approval.running
                      ? (approval.stopping ? '正在停止审批…' : 'AI 审批进行中…')
                      : '审批任务已结束'}
                  </span>
                  <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-white text-[#0131CD] border border-[#C9C5FF] font-bold">
                    {approval.processed || 0} / {approval.total || totalPendingCount || (state?.notes?.length || 20)} 篇
                  </span>
                </div>
                <div className="flex items-center gap-1 text-[#080F35]/58 font-mono text-[11.5px] bg-white/90 px-2 py-0.5 rounded-md border border-[#C9C5FF]">
                  <Clock size={12} className="text-[#0131CD]" />
                  <span>已耗时: <strong className="text-[#080F35] font-bold">{formatApprovalDuration(approvalElapsed)}</strong></span>
                </div>
              </div>

              {/* 进度条轨道 */}
              <div className="w-full h-2 rounded-full bg-[#E8EFFF]/90 overflow-hidden relative">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-slate-900 via-[#0131CD] to-[#C9C5FF] transition-all duration-300 relative shadow-xs"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        approval.running ? 6 : 0,
                        Math.round(((approval.processed || 0) / (approval.total || totalPendingCount || (state?.notes?.length || 1))) * 100)
                      )
                    )}%`,
                  }}
                >
                  {approval.running && (
                    <div className="absolute inset-0 bg-white/30 animate-pulse" />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 筛选与搜索行 */}
          <div className="grid grid-cols-2 gap-3 py-3 border-b border-[#E8EFFF] shrink-0">
            <div>
              <select
                name="review-stage"
                aria-label="审批池分类"
                className="w-full rounded-xl bg-[#E8EFFF] border border-[#C9C5FF]/80 px-3 py-2 text-xs font-bold text-[#080F35] shadow-2xs focus-visible:outline focus-visible:outline-2 cursor-pointer"
                value={filter}
                onChange={e => setFilter(e.target.value)}
              >
                <option value="all">全部笔记 ({state?.notes.length || 0})</option>
                <option value="pending">待审批 ({count('pending')})</option>
                <option value="ignored">不感兴趣 ({count('ignored')})</option>
                <option value="queued">审批通过 ({approvedCount})</option>
                <option value="favorited">已收藏 ({favoritedCount})</option>
              </select>
            </div>
            <div>
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#080F35]/45 pointer-events-none" />
                <input
                  name="candidate-search"
                  autoComplete="off"
                  className="w-full rounded-xl bg-[#E8EFFF] border border-[#C9C5FF]/80 pl-8 pr-3 py-2 text-xs text-[#080F35] placeholder-slate-400 shadow-2xs focus-visible:outline focus-visible:outline-2"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="在候选内容中查找"
                />
              </div>
            </div>
          </div>

          {/* 候选卡片列表：在固定等高区域内平滑滚动 */}
          <div className="flex-1 min-h-0 py-1 flex flex-col overflow-hidden">
            {!state ? (
              <p role="status" className="p-6 text-sm text-[#080F35]/58">正在读取本地审批池…</p>
            ) : !notes.length ? (
              <div className="p-8 text-center text-[#080F35]/58 space-y-2 my-auto">
                <div className="mx-auto w-10 h-10 rounded-full bg-[#E8EFFF] flex items-center justify-center text-[#080F35]/45">
                  <Inbox size={20} />
                </div>
                <p className="text-sm font-medium text-[#080F35]/72">该分类下暂无笔记</p>
                <p className="text-xs text-[#080F35]/45 leading-relaxed">可先运行内容采集发现任务，或在上方切换至“待审批”、“审批通过”或“已收藏”。</p>
              </div>
            ) : (
              <ul ref={candidateList} className="candidate-scroll divide-y divide-[#E8EFFF]/70 space-y-2 flex-1 min-h-0 overflow-y-auto pr-1">
                {notes.map(note => {
                  const isSelected = selected?.id === note.id;
                  const statusText = note.status === 'ignored'
                    ? '不感兴趣'
                    : note.status === 'favorited' || note.favorited
                    ? '已收藏'
                    : (note.status === 'queued' || note.status === 'approved' || note.status === 'done')
                    ? '审批通过'
                    : '待审批';
                  const thumbnail = ['approved','queued','done'].includes(note.status) ? (note.localImages?.[0] || '') : '';

                  return (
                    <li key={note.id}>
                      <button
                        type="button"
                        data-note-id={note.id}
                        id={`candidate-note-${note.id}`}
                        aria-pressed={isSelected}
                        onClick={() => selectNote(note.id)}
                        className={`w-full rounded-2xl p-3 text-left transition-all cursor-pointer flex items-start gap-3 ${
                          isSelected
                            ? 'border border-[#C9C5FF] bg-[#E8EFFF] shadow-2xs ring-1 ring-[#0131CD]/20'
                            : 'border border-transparent bg-white hover:border-[#C9C5FF] hover:bg-[#E8EFFF]'
                        }`}
                      >
                        {/* 左侧大号封面缩略图（未下载图片时使用小红书官方图像占位，占据方格大部分空间） */}
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#E8EFFF] shrink-0 border border-[#C9C5FF]/80 shadow-2xs flex items-center justify-center relative">
                          {thumbnail ? (
                            <img
                              src={thumbnail}
                              alt={note.title || '小红书'}
                              className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-[#0131CD] flex items-center justify-center">
                              <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" aria-hidden="true">
                                <rect x="4.5" y="4.5" width="15" height="15" rx="3.2" stroke="#FFFFFF" strokeWidth="2" />
                                <path d="M8.5 9.5H15.5M8.5 13H13.5" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
                                <circle cx="15.5" cy="14.5" r="1.6" fill="#B9FC01" />
                              </svg>
                            </div>
                          )}
                        </div>

                        {/* 中间核心标题与描述 */}
                        <div className="flex-1 min-w-0">
                          <h4 className="line-clamp-2 break-words text-sm sm:text-[14.5px] font-bold leading-snug text-[#080F35]">
                            {note.title}
                          </h4>
                          {state?.briefTasks?.filter(t=>t.noteId===note.id&&isBriefRunning(t)).map(task=><p key={task.noteId} className="mt-1 text-xs font-semibold text-[#0131CD]">研判中 · {briefElapsed(task,briefNow)}</p>)}
                          <div className="mt-1 flex items-center gap-1.5 text-xs sm:text-[13px] text-[#080F35]/58 font-semibold">
                            <span className="w-2 h-2 rounded-full bg-[#0131CD] shrink-0" />
                            <span>小红书</span>
                            <span>·</span>
                            <span className="text-[#080F35]/86">{statusText}</span>
                          </div>
                          <p className="mt-1 text-xs sm:text-[12px] text-[#080F35]/58 font-medium truncate">
                            {note.autoReview ? (/最多支持\s*20\s*个候选标签/.test(note.autoReview.reason)?'上次审批因旧版标签限制失败，可重新审批':`AI：${note.autoReview.reason}`) : note.reason || (note.status === 'ignored' ? '已清空缓存，URL已留存过滤库' : '满足筛选条件，等待人工审批')}
                          </p>
                        </div>

                        {/* 右侧微标与时间 */}
                        <div className="flex flex-col items-end justify-between h-16 shrink-0 text-right">
                          <span className="text-xs sm:text-[12px] font-mono text-[#080F35]/58 font-medium tabular-nums">
                            {note.visitedAt
                              ? new Date(note.visitedAt).toLocaleDateString([], { month: '2-digit', day: '2-digit' }) + ' ' + new Date(note.visitedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                              : '10-09 22:53'}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* 底部翻页器：与右边底部同高对齐 */}
          <div className="flex items-center justify-between pt-3 mt-1 border-t border-[#C9C5FF] text-xs text-[#080F35]/58 shrink-0">
            <span className="text-[#080F35]/45 font-medium">共 {notes.length} 条</span>
            <div className="flex items-center gap-1">
              <button type="button" className="w-6 h-6 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] flex items-center justify-center text-[#080F35]/58 cursor-pointer shadow-2xs">
                &lt;
              </button>
              <button type="button" className="w-6 h-6 rounded-lg bg-[#080F35] text-white font-bold flex items-center justify-center shadow-xs cursor-pointer">
                1
              </button>
              <button type="button" className="w-6 h-6 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/72 font-medium flex items-center justify-center cursor-pointer shadow-2xs">
                2
              </button>
              <button type="button" className="w-6 h-6 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/72 font-medium flex items-center justify-center cursor-pointer shadow-2xs">
                3
              </button>
              <span className="px-1 text-[#080F35]/45">…</span>
              <button type="button" className="w-6 h-6 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/72 font-medium flex items-center justify-center cursor-pointer shadow-2xs">
                5
              </button>
              <button type="button" className="w-6 h-6 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] flex items-center justify-center text-[#080F35]/58 cursor-pointer shadow-2xs">
                &gt;
              </button>
            </div>
          </div>
        </section>
      </div>



      {/* ====================================================================
          右栏大卡片：内容审核与决策 (对齐太玄手记白底浮岛与灵动天青徽标)
          ==================================================================== */}
      <section aria-labelledby="review-title" className={`workbench-review rounded-3xl border border-[#C9C5FF] bg-white shadow-sm overflow-hidden flex flex-col ${mobileView === 'list' ? 'mobile-hidden' : ''}`}>
        
        {/* 顶部标题横幅栏 (太玄灵动天青立方体图标与【AI 实时辅助 ✨】胶囊) */}
        <div className="flex items-center justify-between border-b border-[#C9C5FF] px-6 py-4 bg-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#E8EFFF] border border-[#C9C5FF] flex items-center justify-center text-[#0131CD] shadow-2xs shrink-0">
              <Box size={20} strokeWidth={2.2} />
            </div>
            <div>
              <h2 ref={reviewHeading} tabIndex={-1} id="review-title" className="text-base sm:text-lg font-black text-[#080F35] tracking-tight leading-none">
                内容审核与决策
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF] shadow-2xs select-none">
              <span>AI 实时辅助</span>
              <Sparkles size={13} className="text-[#0131CD] animate-pulse" />
            </span>
          </div>
        </div>

        {state?.briefTasks?.filter(t=>isBriefRunning(t)&&t.noteId!==selected?.id).map(task=><div key={task.noteId} className="mx-4 my-2 flex flex-wrap items-center gap-2 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] px-4 py-3 text-sm text-[#0131CD]" role="status">
          <button type="button" className="min-w-0 flex-1 text-left font-semibold underline" onClick={()=>{setFilter('all');setQuery('');setSelectedId(task.noteId);}}>后台正在研判：{task.title}</button>
          <span className="font-mono">已用时 {briefElapsed(task,briefNow)}</span>
          <button type="button" disabled={task.status==='stopping'} onClick={()=>stopBrief(task.noteId)} className="rounded-lg border border-[#C9C5FF] px-3 py-1 disabled:opacity-50">{task.status==='stopping'?'正在停止…':'停止研判'}</button>
        </div>)}
        {selected ? (
          <ReviewNote
            key="active-review-note"
            note={selected}
            busy={busy || running}
            generateBrief={() => startBrief(selected)}
            stopBrief={() => stopBrief(selected.id)}
            briefTask={state?.briefTasks?.find(t=>t.noteId===selected.id)}
            review={submitReview}
            onSelectNote={handleSelectNoteFromLog}
          />
        ) : (
          <div className="flex-1 p-5 lg:p-6 bg-[#E8EFFF]/40">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch min-h-[480px]">
              {/* 左侧引导指引 */}
              <div className="xl:col-span-7 flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#C9C5FF] bg-white p-8 text-center shadow-xs">
                <div className="w-16 h-16 rounded-2xl bg-[#E8EFFF] border border-[#C9C5FF] flex items-center justify-center mb-3 text-[#0131CD] shadow-2xs">
                  <Sparkles size={28} />
                </div>
                <h3 className="text-lg font-bold text-[#080F35]">请在左侧选择一篇候选内容</h3>
                <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-[#080F35]/58">
                  点击左侧候选情报，查看图文原貌，并在右侧中枢基于正文与互动数据生成分析简报。
                </p>
                <div className="mt-6 grid grid-cols-3 gap-3.5 w-full max-w-md text-left">
                  <div className="rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] p-3.5">
                    <span className="block text-sm font-bold text-[#080F35]">1. 原文萃取</span>
                    <span className="text-xs text-[#080F35]/58 mt-1 block">图文/评论/话题高亮</span>
                  </div>
                  <div className="rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] p-3.5">
                    <span className="block text-sm font-bold text-[#080F35]">2. 置信度匹配</span>
                    <span className="text-xs text-[#080F35]/58 mt-1 block">科技/体育/财经等</span>
                  </div>
                  <div className="rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] p-3.5">
                    <span className="block text-sm font-bold text-[#080F35]">3. 双键决策</span>
                    <span className="text-xs text-[#080F35]/58 mt-1 block">核准入列 / 沉淀图谱</span>
                  </div>
                </div>
              </div>

              {/* 右侧就绪待命中的图1同款中枢 */}
              <div className="xl:col-span-5 h-fit flex flex-col justify-start">
                <AIDecisionHub
                  note={null}
                  busy={busy}
                  onApprove={() => {}}
                />
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
    <details className="border-t border-[#C9C5FF] px-1"><summary className="workbench-disclosure text-xs font-medium text-[#080F35]/58">本次执行记录 <span className="ml-2 font-normal text-[#080F35]/58">{state?.task.logs.length || 0} 条 · {statusLabel}</span></summary><ol className="mt-3 max-h-80 space-y-3 overflow-auto text-xs text-[#080F35]/58">{state?.task.logs.map((log, i) => <li key={i} className="break-words">{new Date(log.at).toLocaleTimeString()} · {log.message}{log.confidence === undefined ? '' : ` · 置信度 ${(log.confidence * 100).toFixed(1)}%`}</li>)}</ol></details>
  </section>;
}
