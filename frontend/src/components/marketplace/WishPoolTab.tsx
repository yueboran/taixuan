import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles, ThumbsUp, Plus, Flame, Clock, Filter,
  CheckCircle2, ArrowRight, Heart, Share2, Award, Lightbulb,
  MessageSquare, User, Zap, AlertCircle
} from 'lucide-react';

const API_BASE = (import.meta as ImportMeta & { env?: { VITE_API_BASE_URL?: string } }).env?.VITE_API_BASE_URL ?? '/api';

export interface IdeaWishItem {
  id: string;
  title: string;
  description: string;
  category: string;
  author_name: string;
  contact?: string;
  votes: number;
  status: 'collecting' | 'in_dev' | 'launched';
  target_app_id?: string;
  tags?: string[];
  created_at: string;
}

// 本地默认预置脑洞种子，保证离线与快速预览体验
const DEFAULT_WISHES: IdeaWishItem[] = [
  {
    id: 'wish-muyu',
    title: '赛博功德木鱼 & 上班解压敲击器',
    description: '敲一下功德+1，浮现各种佛系/摸鱼祝福弹幕，支持音效自定义，适合打工人上班解压抚平情绪。',
    category: '生活摸鱼',
    author_name: '打工小禅师',
    votes: 168,
    status: 'launched',
    target_app_id: 'app-cyber-muyu',
    tags: ['摸鱼解压', '音效', '好运加持'],
    created_at: '2026-10-18 10:20',
  },
  {
    id: 'wish-replier',
    title: '朋友圈黄金嘴替与高情商神回复',
    description: '输入领导/前任/朋友圈杠精发的一句话，生成「高情商回击」、「阴阳怪气幽默解构」、「优雅体面吹捧」多种风格回复。',
    category: '趣味AI',
    author_name: '社交观察家',
    votes: 142,
    status: 'in_dev',
    target_app_id: 'app-social-replier',
    tags: ['高情商', '社交黑科技', '防杠神嘴'],
    created_at: '2026-10-20 15:30',
  },
  {
    id: 'wish-copy-hook',
    title: '小红书爆款图文3秒吸睛拆解器',
    description: '粘贴小红书笔记或文案，AI拆解其黄金前三秒钩子、情绪价值点与互动诱饵，一键生成同款结构爆款脚本。',
    category: '效率神兵',
    author_name: '自媒体操盘手',
    votes: 115,
    status: 'in_dev',
    target_app_id: 'app-copy-deconstruct',
    tags: ['自媒体', '流量变现', '爆款拆解'],
    created_at: '2026-10-21 09:12',
  },
  {
    id: 'wish-page-studio',
    title: '电子书一键转精美排版工坊（拾卷）',
    description: '从本地导入正文与插图，按章节制作带目录的精美电子书，支持移动端自适应阅读与排版珍藏。',
    category: '效率神兵',
    author_name: '太玄官方',
    votes: 236,
    status: 'launched',
    target_app_id: 'page-studio',
    tags: ['排版生产力', '电子书', '官方精品'],
    created_at: '2026-10-15 14:00',
  },
  {
    id: 'wish-tarot',
    title: '每日运势塔罗牌与赛博抽签',
    description: '每日免费抽一次塔罗指引，结合 AI 深度解牌，生成专属唯美情绪签文海报，支持一键分享朋友圈。',
    category: '趣味AI',
    author_name: '星象引路人',
    votes: 89,
    status: 'collecting',
    target_app_id: 'app-tarot-divination',
    tags: ['玄学娱乐', '情绪价值', '朋友圈裂变'],
    created_at: '2026-10-22 18:45',
  },
  {
    id: 'wish-avatar-gen',
    title: '粘土风 / 赛博朋克个性头像一键生成',
    description: '上传一张随手拍自拍，一键转化为小红书最流行的3D粘土风、国风水墨或赛博机械姬风格头像。',
    category: '创意生成',
    author_name: '视觉极客',
    votes: 73,
    status: 'collecting',
    target_app_id: 'app-clay-avatar',
    tags: ['潮流头像', '自传播', '高频刚需'],
    created_at: '2026-10-23 11:20',
  },
];

const WISH_CATEGORIES = ['全部', '趣味AI', '效率神兵', '生活摸鱼', '创意生成'] as const;

interface WishPoolTabProps {
  onOpenApp?: (targetAppId: string) => void;
  onSwitchToFeedback?: () => void;
}

export const WishPoolTab: React.FC<WishPoolTabProps> = ({ onOpenApp, onSwitchToFeedback }) => {
  const [wishes, setWishes] = useState<IdeaWishItem[]>(() => {
    try {
      const cached = localStorage.getItem('star_wishes_cache');
      return cached ? JSON.parse(cached) : DEFAULT_WISHES;
    } catch {
      return DEFAULT_WISHES;
    }
  });

  const [selectedCategory, setSelectedCategory] = useState<string>('全部');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'hot' | 'new'>('hot');
  const [votedIds, setVotedIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('star_voted_wishes');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // 新愿望表单状态
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: '趣味AI',
    author_name: '',
    contact: '',
    tags: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2800);
  };

  // 从后端拉取最新许愿列表
  useEffect(() => {
    const fetchWishes = async () => {
      try {
        const res = await fetch(`${API_BASE}/wishes?category=${encodeURIComponent(selectedCategory)}&status=${selectedStatus}&sort_by=${sortBy}`);
        if (res.ok) {
          const json = await res.json();
          if (json.data?.list && Array.isArray(json.data.list) && json.data.list.length > 0) {
            setWishes(json.data.list);
            localStorage.setItem('star_wishes_cache', JSON.stringify(json.data.list));
          }
        }
      } catch {
        // 接口离线时优雅保持本地缓存或默认数据
      }
    };
    fetchWishes();
  }, [selectedCategory, selectedStatus, sortBy]);

  // 点赞/投票支持
  const handleVote = async (wish: IdeaWishItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (votedIds.includes(wish.id)) {
      showToast('您已经为该脑洞点过赞啦，快喊朋友一起来助力吧！');
      return;
    }

    const newVoted = [...votedIds, wish.id];
    setVotedIds(newVoted);
    localStorage.setItem('star_voted_wishes', JSON.stringify(newVoted));

    // 本地优先响应更新
    setWishes((prev) =>
      prev.map((item) => (item.id === wish.id ? { ...item, votes: item.votes + 1 } : item))
    );
    showToast(`🎉 助力成功！已为「${wish.title}」增加 1 票，开发排期加急中`);

    // 异步同步到后端
    try {
      await fetch(`${API_BASE}/wishes/${wish.id}/vote`, { method: 'POST' });
    } catch {
      // 容错降级
    }
  };

  // 提交新愿望
  const handleSubmitWish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.description.trim()) {
      showToast('请完整填写愿望标题与功能场景设想');
      return;
    }

    setSubmitting(true);
    const newWishItem: IdeaWishItem = {
      id: `wish-${Date.now()}`,
      title: formData.title.trim(),
      description: formData.description.trim(),
      category: formData.category,
      author_name: formData.author_name.trim() || '热心星友',
      contact: formData.contact.trim() || undefined,
      votes: 1,
      status: 'collecting',
      tags: formData.tags ? formData.tags.split(/[,，\s]+/).filter(Boolean) : ['新奇想法'],
      created_at: '刚刚',
    };

    try {
      const res = await fetch(`${API_BASE}/wishes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newWishItem.title,
          description: newWishItem.description,
          category: newWishItem.category,
          author_name: newWishItem.author_name,
          contact: newWishItem.contact,
          tags: newWishItem.tags,
        }),
      });
      if (res.ok) {
        const payload = await res.json();
        if (payload.data) {
          newWishItem.id = payload.data.id;
        }
      }
    } catch {
      // 离线无缝降级
    }

    setWishes((prev) => [newWishItem, ...prev]);
    setIsModalOpen(false);
    setSubmitting(false);
    setFormData({
      title: '',
      description: '',
      category: '趣味AI',
      author_name: '',
      contact: '',
      tags: '',
    });
    showToast('🚀 愿望已成功投入许愿池！被采纳即可获赠 30 天 VIP');
  };

  // 过滤后的愿望列表
  const filteredWishes = useMemo(() => {
    return wishes.filter((item) => {
      const matchCat = selectedCategory === '全部' || item.category === selectedCategory;
      const matchStatus = selectedStatus === 'all' || item.status === selectedStatus;
      return matchCat && matchStatus;
    });
  }, [wishes, selectedCategory, selectedStatus]);

  // 渲染状态徽章
  const renderStatusBadge = (status: IdeaWishItem['status']) => {
    switch (status) {
      case 'launched':
        return (
          <span className="wish-badge status-launched">
            <CheckCircle2 size={12} /> 已上线体验
          </span>
        );
      case 'in_dev':
        return (
          <span className="wish-badge status-indev">
            <Zap size={12} /> 正在研发中
          </span>
        );
      default:
        return (
          <span className="wish-badge status-collecting">
            <Lightbulb size={12} /> 想法征集中
          </span>
        );
    }
  };

  return (
    <div className="wishpool-container">
      {/* 顶部激励与引流横幅 */}
      <div className="wishpool-banner">
        <div className="banner-left-info">
          <div className="banner-tag">
            <Sparkles size={14} /> 脑洞孵化器 · 共创计划
          </div>
          <h2 className="banner-heading">让你的新奇脑洞，变成人人能玩的爆款应用</h2>
          <p className="banner-subtext">
            提交你想要的小工具或趣味玩法，大众投票支持。
            <strong>票数达到 50 即可加速开发</strong>；点子被采纳上线后，作者尊享
            <span className="highlight-pill">30 天 VIP 体验包 + 专属内测功勋铭牌</span>！
          </p>
        </div>
        <div className="banner-actions">
          <button className="primary-wish-btn" onClick={() => setIsModalOpen(true)}>
            <Plus size={16} /> 发起新奇愿望
          </button>
          {onSwitchToFeedback && (
            <button className="secondary-feedback-btn" onClick={onSwitchToFeedback}>
              <MessageSquare size={15} /> 提出体验建议
            </button>
          )}
        </div>
      </div>

      {/* 控制栏：分类胶囊、状态过滤与排序 */}
      <div className="wishpool-controls">
        <div className="categories-row">
          {WISH_CATEGORIES.map((cat) => (
            <button
              key={cat}
              className={`wish-category-btn ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="filter-sort-group">
          {/* 状态筛选 */}
          <div className="status-toggle-wrap">
            <button
              className={`status-pill ${selectedStatus === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedStatus('all')}
            >
              全部状态
            </button>
            <button
              className={`status-pill ${selectedStatus === 'collecting' ? 'active' : ''}`}
              onClick={() => setSelectedStatus('collecting')}
            >
              💡 征集中
            </button>
            <button
              className={`status-pill ${selectedStatus === 'in_dev' ? 'active' : ''}`}
              onClick={() => setSelectedStatus('in_dev')}
            >
              🔨 开发中
            </button>
            <button
              className={`status-pill ${selectedStatus === 'launched' ? 'active' : ''}`}
              onClick={() => setSelectedStatus('launched')}
            >
              🚀 已上线
            </button>
          </div>

          {/* 排序方式 */}
          <div className="sort-buttons-wrap">
            <button
              className={`sort-tab ${sortBy === 'hot' ? 'active' : ''}`}
              onClick={() => setSortBy('hot')}
            >
              <Flame size={14} /> 最热榜
            </button>
            <button
              className={`sort-tab ${sortBy === 'new' ? 'active' : ''}`}
              onClick={() => setSortBy('new')}
            >
              <Clock size={14} /> 最新发布
            </button>
          </div>
        </div>
      </div>

      {/* 愿望卡片流 */}
      <div className="wish-cards-grid">
        {filteredWishes.map((wish) => {
          const isVoted = votedIds.includes(wish.id);
          return (
            <div key={wish.id} className="wish-card">
              <div className="wish-card-header">
                <div className="wish-header-meta">
                  <span className="wish-category-tag">{wish.category}</span>
                  {renderStatusBadge(wish.status)}
                </div>
                <div className="wish-votes-count">
                  <Flame size={14} color="#C9C5FF" />
                  <span>{wish.votes} 票</span>
                </div>
              </div>

              <h3 className="wish-card-title">{wish.title}</h3>
              <p className="wish-card-desc">{wish.description}</p>

              {wish.tags && wish.tags.length > 0 && (
                <div className="wish-tags-row">
                  {wish.tags.map((tag, idx) => (
                    <span key={idx} className="wish-inline-tag">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="wish-card-footer">
                <div className="wish-author-info">
                  <User size={13} />
                  <span>{wish.author_name}</span>
                  <span className="date-dot">·</span>
                  <span className="wish-date">{wish.created_at}</span>
                </div>

                <div className="wish-footer-actions">
                  {wish.status === 'launched' && wish.target_app_id && onOpenApp && (
                    <button
                      className="launch-experience-btn"
                      onClick={() => onOpenApp(wish.target_app_id!)}
                    >
                      立即试玩 <ArrowRight size={13} />
                    </button>
                  )}

                  <button
                    className={`vote-action-btn ${isVoted ? 'voted' : ''}`}
                    onClick={(e) => handleVote(wish, e)}
                    title={isVoted ? '已支持' : '为该想法点赞加速'}
                  >
                    <ThumbsUp size={14} className={isVoted ? 'fill-current' : ''} />
                    <span>{isVoted ? '已助力' : '助力 +1'}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filteredWishes.length === 0 && (
        <div className="empty-wish-tip">
          <Lightbulb size={40} color="rgba(8, 15, 53, 0.45)" />
          <p>当前分类下暂无愿望，快来成为第一个点亮脑洞的人吧！</p>
          <button className="primary-wish-btn" onClick={() => setIsModalOpen(true)}>
            <Plus size={16} /> 抢先许愿
          </button>
        </div>
      )}

      {/* 发起新愿望弹窗 Modal */}
      {isModalOpen && (
        <div className="wish-modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="wish-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-wrap">
                <Sparkles size={20} color="#0131CD" />
                <h3>投递我的新奇脑洞</h3>
              </div>
              <button className="modal-close-icon" onClick={() => setIsModalOpen(false)}>
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitWish} className="wish-form">
              <div className="form-group">
                <label>应用/工具名称 <span className="req">*</span></label>
                <input
                  type="text"
                  placeholder="例如：赛博功德木鱼、朋友圈防杠嘴替助手"
                  maxLength={40}
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label>所属类别</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                >
                  <option value="趣味AI">趣味AI（赛博算命、对话神嘴、个性玩法）</option>
                  <option value="效率神兵">效率神兵（文档排版、文案拆解、数据加工）</option>
                  <option value="生活摸鱼">生活摸鱼（上班减压、摸鱼神器、情绪树洞）</option>
                  <option value="创意生成">创意生成（爆款海报、头像换装、灵感生成）</option>
                </select>
              </div>

              <div className="form-group">
                <label>功能设想与使用场景 <span className="req">*</span></label>
                <textarea
                  placeholder="详细描述你想要的功能、解决什么痛点、希望怎么玩？越具体越容易被高赞和采纳排期！"
                  rows={4}
                  maxLength={500}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  required
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>您的昵称</label>
                  <input
                    type="text"
                    placeholder="默认：匿名创想家"
                    maxLength={20}
                    value={formData.author_name}
                    onChange={(e) => setFormData({ ...formData, author_name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>联系方式（微信/邮箱）</label>
                  <input
                    type="text"
                    placeholder="选填，采纳上线后发放30天VIP福利"
                    value={formData.contact}
                    onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>标签（空格或逗号分隔）</label>
                <input
                  type="text"
                  placeholder="例如：摸鱼 朋友圈 爆款"
                  value={formData.tags}
                  onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                />
              </div>

              <div className="incentive-alert">
                <Award size={16} color="#080F35" />
                <span>点子一经采纳排期，我们将通过微信/邮箱赠送 30 天 VIP 权限及 100 算力点！</span>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => setIsModalOpen(false)}
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="submit-btn"
                  disabled={submitting}
                >
                  {submitting ? '提交中...' : '投入许愿池'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 浮动 Toast 提示 */}
      {toastMessage && (
        <div className="wish-toast">
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
