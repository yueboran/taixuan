import React from 'react';
import { RedditPostItem } from './redditTypes';
import { ArrowBigUp, MessageSquare, ExternalLink, Languages, CheckCircle2, Bookmark, EyeOff, Clock } from 'lucide-react';

interface RedditPostCardProps {
  post: RedditPostItem;
  isSelected: boolean;
  onSelect: () => void;
  onQuickTranslate: (post: RedditPostItem, e: React.MouseEvent) => void;
  isTranslating: boolean;
  showTranslation: boolean;
}

export function RedditPostCard({
  post,
  isSelected,
  onSelect,
  onQuickTranslate,
  isTranslating,
  showTranslation,
}: RedditPostCardProps) {
  // 格式化 Upvotes 显示 (如 1.4k)
  const formatVotes = (num: number) => {
    if (num >= 1000) return (num / 1000).toFixed(1) + 'k';
    return num.toString();
  };

  const displayTitle = showTranslation && post.translatedTitle ? post.translatedTitle : post.title;
  const displaySnippet =
    showTranslation && post.translatedContent
      ? post.translatedContent.slice(0, 140)
      : post.content ? post.content.slice(0, 140) : '';

  return (
    <div
      onClick={onSelect}
      className={`relative p-3.5 rounded-2xl border transition-all cursor-pointer select-none group ${
        isSelected
          ? 'bg-[#E8EFFF]/70 border-[#C9C5FF] shadow-sm ring-2 ring-[#C9C5FF]/50'
          : 'bg-white border-[#C9C5FF] hover:border-[#C9C5FF] hover:shadow-2xs'
      }`}
    >
      {/* 状态徽章与社区标签 */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF]/60 truncate max-w-[130px]">
            r/{post.subreddit}
          </span>

          {post.category && (
            <span className="text-[11px] text-[#080F35]/58 bg-[#E8EFFF] px-2 py-0.5 rounded-md truncate max-w-[110px]">
              {post.category}
            </span>
          )}
        </div>

        {/* 审批状态标识 */}
        <div>
          {post.status === 'approved' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#080F35] bg-[#B9FC01] border border-[#080F35]/25 px-2 py-0.5 rounded-full">
              <CheckCircle2 size={11} />
              审批通过
            </span>
          )}
          {post.status === 'favorited' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#080F35] bg-[#C9C5FF] border border-[#C9C5FF] px-2 py-0.5 rounded-full">
              <Bookmark size={11} className="fill-[#0131CD]" />
              已收藏
            </span>
          )}
          {post.status === 'ignored' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#080F35]/58 bg-[#E8EFFF] border border-[#C9C5FF] px-2 py-0.5 rounded-full">
              <EyeOff size={11} />
              不感兴趣
            </span>
          )}
          {post.status === 'pending' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0131CD] bg-[#E8EFFF] border border-[#C9C5FF] px-2 py-0.5 rounded-full">
              待审批
            </span>
          )}
        </div>
      </div>

      {/* 标题 */}
      <h4 className="text-[14px] font-bold text-[#080F35] leading-snug mb-1.5 line-clamp-2 group-hover:text-[#0131CD] transition-colors">
        {displayTitle}
      </h4>

      {/* 正文摘要 */}
      {displaySnippet && (
        <p className="text-[12px] text-[#080F35]/58 leading-relaxed line-clamp-2 mb-2.5">
          {displaySnippet}...
        </p>
      )}

      {/* 底部指标与快捷翻译栏 */}
      <div className="flex items-center justify-between text-xs text-[#080F35]/45 pt-2 border-t border-[#E8EFFF]/90">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 font-semibold text-[#080F35]/58">
            <ArrowBigUp size={16} className="text-[#080F35]" />
            {formatVotes(post.upvotes)}
          </span>
          <span className="inline-flex items-center gap-1 text-[#080F35]/58">
            <MessageSquare size={13} />
            {post.commentsCount}
          </span>
          <span className="hidden sm:inline-block text-[11px] text-[#080F35]/45 truncate max-w-[90px]">
            {post.author}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* 一键卡片混元快速精译按钮 */}
          <button
            type="button"
            onClick={(e) => onQuickTranslate(post, e)}
            disabled={isTranslating}
            className={`inline-flex items-center gap-1 text-[11.5px] px-2 py-0.5 rounded-md border transition-all ${
              showTranslation
                ? 'bg-[#E8EFFF]/80 text-[#0131CD] border-[#C9C5FF] font-semibold'
                : 'bg-white hover:bg-[#E8EFFF] text-[#080F35]/58 border-[#C9C5FF]'
            }`}
            title="使用本地混元 Hy-MT2 模型快速翻译"
          >
            <Languages size={12} className={isTranslating ? 'animate-spin text-[#0131CD]' : ''} />
            <span>{isTranslating ? '翻译中…' : showTranslation ? '原/译' : '混元精译'}</span>
          </button>

          <a
            href={post.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="p-1 text-[#080F35]/45 hover:text-[#080F35]/58 rounded hover:bg-[#E8EFFF] transition-colors"
            title="在新标签页中打开 Reddit 原帖"
          >
            <ExternalLink size={12} />
          </a>
        </div>
      </div>
    </div>
  );
}
