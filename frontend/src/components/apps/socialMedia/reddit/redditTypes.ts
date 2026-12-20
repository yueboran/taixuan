export interface RedditCommunity {
  id: string; // 如 'LocalLLaMA'
  name: string; // 如 'r/LocalLLaMA'
  title: string;
  desc: string;
  icon?: string;
  custom?: boolean;
}

export interface RedditComment {
  author: string;
  text: string;
  upvotes: number;
}

export interface RedditPostItem {
  id: string;
  subreddit: string;
  title: string;
  author: string;
  url: string;
  upvotes: number;
  commentsCount: number;
  createdUtc: number;
  dateRaw?: string;
  category?: string;
  tags?: string[];
  status: 'pending' | 'approved' | 'favorited' | 'ignored';
  instructions?: string;
  content: string;
  images?: string[];
  topComments?: RedditComment[];
  reviewedAt?: string;
  source?: 'reddit-json' | 'reddit-html';
  sourceUrl?: string;
  fetchedAt?: string;
  externalUrl?: string;
  // 翻译缓存状态
  translatedTitle?: string;
  translatedContent?: string;
  translationModel?: string;
  translationEngine?: 'local-hunyuan' | 'cloud-fallback';
}

export interface RedditFetchRules {
  sort: 'hot' | 'top' | 'new' | 'rising';
  limit: number;
  minUpvotes: number;
  minComments: number;
  keyword?: string;
}

export type RedditViewMode = 'all' | 'pending' | 'approved' | 'favorited' | 'ignored';
