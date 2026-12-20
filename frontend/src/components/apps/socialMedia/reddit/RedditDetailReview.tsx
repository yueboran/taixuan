import React, { useState } from 'react';
import { RedditPostItem } from './redditTypes';
import {
  ArrowBigUp,
  MessageSquare,
  ExternalLink,
  Languages,
  CheckCircle2,
  Bookmark,
  EyeOff,
  Sparkles,
  Send,
  Share2,
  FileText,
  Clock,
  Layers,
  Check,
  AlertCircle,
  TrendingUp,
  ShieldCheck,
  Zap,
} from 'lucide-react';

interface RedditDetailReviewProps {
  post: RedditPostItem;
  onReview: (id: string, status: 'approved' | 'ignored' | 'favorited' | 'pending', instructions?: string) => void;
  onFullTranslate: (post: RedditPostItem) => Promise<void>;
  isTranslating: boolean;
  translateProgress: string;
}

export function RedditDetailReview({
  post,
  onReview,
  onFullTranslate,
  isTranslating,
  translateProgress,
}: RedditDetailReviewProps) {
  const [instructions, setInstructions] = useState(post.instructions || '');
  const [viewMode, setViewMode] = useState<'bilingual' | 'translated' | 'original'>('bilingual');
  const [activeTab, setActiveTab] = useState<'content' | 'decision'>('content');

  // 保存指示批注
  const handleSaveInstructions = () => {
    onReview(post.id, post.status, instructions);
  };

  const hasTranslation = !!post.translatedTitle || !!post.translatedContent;

  return (
    <div className="flex flex-col h-full bg-white rounded-2xl border border-[#C9C5FF] shadow-2xs overflow-hidden">
      {/* 顶部标题与元数据 */}
      <div className="p-5 border-b border-[#E8EFFF] bg-gradient-to-b from-slate-50/60 to-white">
        <div className="flex items-center justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF]">
              r/{post.subreddit}
            </span>
            {post.category && (
              <span className="text-xs text-[#080F35]/58 bg-[#E8EFFF] px-2 py-0.5 rounded-md font-medium">
                {post.category}
              </span>
            )}
            <span className="text-xs text-[#080F35]/45">
              由 <span className="font-medium text-[#080F35]/72">{post.author}</span> 提交
            </span>
            <span className="text-xs text-[#080F35]/45">· {post.dateRaw || '发布时间未知'}</span>
          </div>

          <a
            href={post.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-[#080F35]/58 hover:text-[#0131CD] hover:underline px-2.5 py-1 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] transition-all shadow-2xs"
          >
            <span>访问 Reddit 原帖</span>
            <ExternalLink size={12} />
          </a>
        </div>

        {post.fetchedAt && <p className="text-xs text-[#080F35]/45 mb-2">来源：Reddit 原始数据 · 抓取于 {new Date(post.fetchedAt).toLocaleString('zh-CN')}</p>}
        {/* 帖子标题（支持中英对照或切换） */}
        <div className="space-y-1.5">
          <h2 className="text-lg sm:text-xl font-bold text-[#080F35] leading-snug">
            {viewMode === 'original'
              ? post.title
              : post.translatedTitle || post.title}
          </h2>

          {viewMode === 'bilingual' && post.translatedTitle && post.translatedTitle !== post.title && (
            <p className="text-xs sm:text-sm text-[#080F35]/58 font-normal leading-relaxed italic">
              原: {post.title}
            </p>
          )}
        </div>

        {/* 顶部翻译控制与视图切换条 */}
        <div className="flex items-center justify-between gap-3 mt-4 pt-3 border-t border-[#E8EFFF] flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onFullTranslate(post)}
              disabled={isTranslating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C9C5FF] bg-gradient-to-r from-[#E8EFFF] to-[#E8EFFF] text-[#0131CD] text-xs font-semibold hover:from-[#E8EFFF] hover:to-[#E8EFFF] transition-all shadow-2xs cursor-pointer disabled:opacity-50"
            >
              <Languages size={14} className={isTranslating ? 'animate-spin text-[#0131CD]' : 'text-[#0131CD]'} />
              <span>{isTranslating ? translateProgress || '混元并发精译中…' : hasTranslation ? '重新精译正文' : '本地混元 Hy-MT2 并发精译'}</span>
            </button>

            {hasTranslation && (
              <div className="flex items-center p-0.5 rounded-lg border border-[#C9C5FF] bg-[#E8EFFF] text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode('bilingual')}
                  className={`px-2 py-0.5 rounded-md font-medium transition-all ${
                    viewMode === 'bilingual' ? 'bg-white text-[#080F35] shadow-2xs font-semibold' : 'text-[#080F35]/58'
                  }`}
                >
                  双语对照
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('translated')}
                  className={`px-2 py-0.5 rounded-md font-medium transition-all ${
                    viewMode === 'translated' ? 'bg-white text-[#080F35] shadow-2xs font-semibold' : 'text-[#080F35]/58'
                  }`}
                >
                  仅中文
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('original')}
                  className={`px-2 py-0.5 rounded-md font-medium transition-all ${
                    viewMode === 'original' ? 'bg-white text-[#080F35] shadow-2xs font-semibold' : 'text-[#080F35]/58'
                  }`}
                >
                  仅原文
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-[#080F35]/58">
            <span className="flex items-center gap-1 font-semibold text-[#080F35]/72">
              <ArrowBigUp size={18} className="text-[#080F35]" />
              {post.upvotes.toLocaleString()} 赞
            </span>
            <span className="flex items-center gap-1">
              <MessageSquare size={14} />
              {post.commentsCount} 评论
            </span>
          </div>
        </div>
      </div>

      {/* 选项卡切换：正文研判 vs 深度研判中枢 */}
      <div className="flex items-center px-5 pt-3 gap-4 border-b border-[#E8EFFF] text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab('content')}
          className={`pb-2.5 transition-colors relative ${
            activeTab === 'content'
              ? 'text-[#0131CD] border-b-2 border-[#0131CD]'
              : 'text-[#080F35]/58 hover:text-[#080F35]'
          }`}
        >
          帖子详情与讨论 ({post.topComments?.length || 0})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('decision')}
          className={`pb-2.5 transition-colors relative flex items-center gap-1.5 ${
            activeTab === 'decision'
              ? 'text-[#0131CD] border-b-2 border-[#0131CD]'
              : 'text-[#080F35]/58 hover:text-[#080F35]'
          }`}
        >
          <Sparkles size={13} className="text-[#080F35]" />
          <span>AI 深度研判中枢</span>
        </button>
      </div>

      {/* 中部可滚动阅读区 */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {activeTab === 'content' ? (
          <>
            {/* 帖子多媒体配图 */}
            {post.images && post.images.length > 0 && (
              <div className="rounded-xl overflow-hidden border border-[#C9C5FF]/80 max-h-80 bg-[#E8EFFF]">
                <img
                  src={post.images[0]}
                  alt="Reddit 配图"
                  className="w-full h-full object-cover max-h-80"
                />
              </div>
            )}

            {/* 正文内容渲染 */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#080F35]/45 uppercase tracking-wider">帖子正文详情</h3>
                {post.translationEngine && (
                  <span className="text-[11px] text-[#0131CD] bg-[#E8EFFF] px-2 py-0.5 rounded-full border border-[#C9C5FF]">
                    {post.translationEngine === 'local-hunyuan' ? '由本地混元 Hy-MT2 驱动' : '由云端 Fallback 兜底'}
                  </span>
                )}
              </div>

              {!post.content && <p className="text-sm text-[#080F35]/58">原帖没有文字正文。{post.externalUrl && <a href={post.externalUrl} target="_blank" rel="noopener noreferrer" className="text-[#0131CD] underline">访问原帖附带链接</a>}</p>}
              {/* 中英文正文呈现 */}
              <div className="text-[14px] leading-relaxed text-[#080F35] bg-[#E8EFFF] p-4 rounded-xl border border-[#C9C5FF]/60 whitespace-pre-wrap select-text font-normal">
                {viewMode === 'original'
                  ? post.content
                  : viewMode === 'translated'
                  ? post.translatedContent || post.content
                  : (
                    <div className="space-y-4">
                      {post.translatedContent && (
                        <div className="text-[#080F35] border-l-2 border-[#0131CD] pl-3">
                          {post.translatedContent}
                        </div>
                      )}
                      <div className="text-[#080F35]/58 text-xs pt-2 border-t border-[#C9C5FF]/60">
                        <span className="font-medium text-[#080F35]/58 block mb-1">【英文原文】：</span>
                        {post.content}
                      </div>
                    </div>
                  )}
              </div>
            </div>

            {/* 社区热门讨论精选 */}
            {!post.topComments?.length && <p className="text-xs text-[#080F35]/45">评论正文尚未抓取，可访问 Reddit 原帖查看讨论。</p>}
            {post.topComments && post.topComments.length > 0 && (
              <div className="space-y-3 pt-2">
                <h3 className="text-xs font-bold text-[#080F35]/45 uppercase tracking-wider flex items-center gap-1.5">
                  <MessageSquare size={13} className="text-[#080F35]/58" />
                  <span>精选高赞技术回帖</span>
                </h3>

                <div className="space-y-2.5">
                  {post.topComments.map((comment, idx) => (
                    <div key={idx} className="p-3 bg-white rounded-xl border border-[#E8EFFF] shadow-2xs space-y-1">
                      <div className="flex items-center justify-between text-xs text-[#080F35]/45">
                        <span className="font-semibold text-[#080F35]/72">{comment.author}</span>
                        <span className="flex items-center gap-0.5 text-[#080F35]/58 font-medium">
                          <ArrowBigUp size={13} className="text-[#080F35]" />
                          {comment.upvotes}
                        </span>
                      </div>
                      <p className="text-xs text-[#080F35]/58 leading-relaxed select-text">
                        {comment.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          /* AI 深度审核与研判画像中枢 */
          <div className="space-y-5">
            <div className="p-4 bg-gradient-to-br from-[#E8EFFF]/60 via-[#E8EFFF]/40 to-white rounded-xl border border-[#C9C5FF] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#080F35] flex items-center gap-1.5">
                  <Zap size={14} className="text-[#0131CD]" />
                  <span>情报决策画像研判</span>
                </span>
                <span className="text-xs font-semibold text-[#080F35] bg-[#E8EFFF] px-2 py-0.5 rounded-full">
                  尚未生成 AI 研判
                </span>
              </div>

              {/* 核心指标推演 */}
              <div className="grid grid-cols-3 gap-2.5 text-center pt-1">
                <div className="p-2.5 bg-white/90 rounded-lg border border-[#E8EFFF]">
                  <div className="text-[11px] text-[#080F35]/45">技术深度</div>
                  <div className="text-base font-bold text-[#080F35] mt-0.5">未评估</div>
                </div>
                <div className="p-2.5 bg-white/90 rounded-lg border border-[#E8EFFF]">
                  <div className="text-[11px] text-[#080F35]/45">变现潜力</div>
                  <div className="text-base font-bold text-[#0131CD] mt-0.5">未评估</div>
                </div>
                <div className="p-2.5 bg-white/90 rounded-lg border border-[#E8EFFF]">
                  <div className="text-[11px] text-[#080F35]/45">时效新鲜度</div>
                  <div className="text-base font-bold text-[#080F35] mt-0.5">未评估</div>
                </div>
              </div>

              {/* 核心洞察建议 */}
              <div className="text-xs text-[#080F35]/72 leading-relaxed bg-white/80 p-3 rounded-lg border border-[#E8EFFF]">
                <strong className="text-[#080F35] block mb-1">💡 商业与技术落地建议：</strong>
                尚未调用分析服务。请根据原帖内容记录个人研判，当前不提供预设评分或建议。
              </div>
            </div>

            {/* 决策指示与批注记录 */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#080F35]/72 block">
                个人研判指示 / 痛点批注
              </label>
              <div className="relative">
                <textarea
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="在此输入您对该 Reddit 帖子的研判思考、商业灵感或后续跟进备忘..."
                  rows={3}
                  className="w-full p-3 rounded-xl border border-[#C9C5FF] text-xs focus:border-[#0131CD] focus:ring-2 focus:ring-[#C9C5FF] outline-none resize-none"
                />
                <button
                  type="button"
                  onClick={handleSaveInstructions}
                  className="absolute right-2.5 bottom-2.5 px-3 py-1 bg-[#080F35] hover:bg-[#080F35] text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
                >
                  保存批注
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 底部固定审批流转操作栏 (1:1 对齐小红书信息处理台审批动作) */}
      <div className="p-4 border-t border-[#C9C5FF] bg-[#E8EFFF]/70 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {/* 审批通过按钮 */}
          <button
            type="button"
            onClick={() => onReview(post.id, 'approved', instructions)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer ${
              post.status === 'approved'
                ? 'bg-[#B9FC01] text-[#080F35] ring-2 ring-[#C9C5FF]'
                : 'bg-[#B9FC01] hover:bg-[#B9FC01] text-[#080F35]'
            }`}
          >
            <CheckCircle2 size={15} />
            <span>{post.status === 'approved' ? '已审批通过' : '审批通过入库'}</span>
          </button>

          {/* 收藏按钮 */}
          <button
            type="button"
            onClick={() => onReview(post.id, 'favorited', instructions)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all shadow-2xs cursor-pointer ${
              post.status === 'favorited'
                ? 'bg-[#C9C5FF] text-[#080F35] border-[#C9C5FF]'
                : 'bg-white hover:bg-[#E8EFFF] text-[#080F35]/72 border-[#C9C5FF]'
            }`}
          >
            <Bookmark size={14} className={post.status === 'favorited' ? 'fill-[#0131CD] text-[#080F35]' : ''} />
            <span>{post.status === 'favorited' ? '已收藏' : '收藏'}</span>
          </button>

          {/* 不感兴趣按钮 */}
          <button
            type="button"
            onClick={() => onReview(post.id, 'ignored', instructions)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              post.status === 'ignored'
                ? 'bg-[#E8EFFF] text-[#080F35]/72 border-[#C9C5FF]'
                : 'bg-white hover:bg-[#E8EFFF] text-[#080F35]/58 border-[#C9C5FF]'
            }`}
          >
            <EyeOff size={14} />
            <span>不感兴趣</span>
          </button>
        </div>

        {/* 状态重置或提示 */}
        {post.status !== 'pending' && (
          <button
            type="button"
            onClick={() => onReview(post.id, 'pending', instructions)}
            className="text-xs text-[#080F35]/45 hover:text-[#080F35]/58 underline"
          >
            重置为待审批
          </button>
        )}
      </div>
    </div>
  );
}
