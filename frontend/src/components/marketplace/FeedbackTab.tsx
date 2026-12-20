import React, { useState } from 'react';
import {
  MessageSquare, Star, Send, ShieldCheck, Gift,
  CheckCircle2, Sparkles, HelpCircle, ChevronDown, ChevronUp,
  Headphones, Users, QrCode
} from 'lucide-react';

const API_BASE = (import.meta as ImportMeta & { env?: { VITE_API_BASE_URL?: string } }).env?.VITE_API_BASE_URL ?? '/api';

interface FeedbackTabProps {
  onSwitchToWishPool?: () => void;
}

export const FeedbackTab: React.FC<FeedbackTabProps> = ({ onSwitchToWishPool }) => {
  const [feedbackType, setFeedbackType] = useState<'suggestion' | 'complaint' | 'bug' | 'cooperation'>('suggestion');
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [content, setContent] = useState<string>('');
  const [contact, setContact] = useState<string>('');
  const [appName, setAppName] = useState<string>('太玄平台');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // FAQ 展开收起控制
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      showToast('请填写您的具体建议或吐槽内容');
      return;
    }

    setSubmitting(true);
    try {
      await fetch(`${API_BASE}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_name: '热心星友',
          content: content.trim(),
          contact: contact.trim() || undefined,
          feedback_type: feedbackType,
          rating,
          app_name: appName,
        }),
      });
    } catch {
      // 容错降级
    }

    // 保存本地记录
    try {
      const existing = JSON.parse(localStorage.getItem('star_user_feedbacks') || '[]');
      existing.unshift({
        content: content.trim(),
        feedbackType,
        rating,
        appName,
        contact: contact.trim(),
        createdAt: new Date().toLocaleString(),
      });
      localStorage.setItem('star_user_feedbacks', JSON.stringify(existing.slice(0, 20)));
    } catch {
      // 忽略缓存错误
    }

    setSubmitting(false);
    setSubmitted(true);
    showToast('🎉 收到！您的宝贵反馈已直接呈送给研发主创团队');
  };

  const handleResetForm = () => {
    setContent('');
    setContact('');
    setRating(5);
    setSubmitted(false);
  };

  const faqs = [
    {
      q: '我想开发一个专属的新奇应用，平台支持定制或联合上线吗？',
      a: '非常支持！您可以直接在反馈分类中选择【商业定制/合作】，或在创意许愿池发起。若您是开发者或拥有好点子，我们提供流量分成与算力支持。',
    },
    {
      q: '提交反馈后赠送的算力点数如何领取？',
      a: '如果您在联系方式中留下了微信或邮箱，系统将在审核归纳后向您发放对应兑换码，可在个人中心即刻激活 20 算力点。',
    },
    {
      q: '许愿池里的愿望多久能够开发完成上线？',
      a: '当一个愿望票数达到 50 票时，我们将自动触发敏捷孵化流程，通常在 3-7 个工作日内推出首个轻量可试玩版！',
    },
  ];

  return (
    <div className="feedback-container">
      {/* 顶部通告条 */}
      <div className="feedback-banner">
        <div className="feedback-banner-text">
          <div className="feedback-badge">
            <Headphones size={14} /> 用户体验直通车
          </div>
          <h2>倾听真实声音，每一句吐槽都是进化的阶梯</h2>
          <p>
            无论是遇到卡顿 Bug、功能痛点，还是对未来玩法的奇思妙想，欢迎毫无保留地告诉我们。
            留下有效联系方式，<strong>即送 20 算力点新手体验包</strong>！
          </p>
        </div>
      </div>

      <div className="feedback-main-layout">
        {/* 左侧：反馈表单 */}
        <div className="feedback-card-panel">
          {submitted ? (
            <div className="feedback-success-box">
              <div className="success-icon-wrap">
                <CheckCircle2 size={48} color="#B9FC01" />
              </div>
              <h3>反馈已收到，真诚感谢您的支持！</h3>
              <p>
                您的意见已即刻记录至我们的敏捷迭代看板中。如果留下了微信/邮箱，我们将在优化就绪后第一时间通知您！
              </p>
              <div className="success-gift-tip">
                <Gift size={18} color="#C9C5FF" />
                <span>赠送的 20 算力体验福利将在 24 小时内发放到您的联系账号。</span>
              </div>
              <div className="success-actions">
                <button className="primary-wish-btn" onClick={handleResetForm}>
                  继续提交其他反馈
                </button>
                {onSwitchToWishPool && (
                  <button className="secondary-feedback-btn" onClick={onSwitchToWishPool}>
                    去许愿池逛逛 <Sparkles size={14} />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="feedback-form">
              {/* 1. 反馈类型选择 */}
              <div className="form-group">
                <label className="field-label">反馈类别</label>
                <div className="feedback-types-grid">
                  <button
                    type="button"
                    className={`type-btn ${feedbackType === 'suggestion' ? 'active' : ''}`}
                    onClick={() => setFeedbackType('suggestion')}
                  >
                    💡 功能建议
                  </button>
                  <button
                    type="button"
                    className={`type-btn ${feedbackType === 'complaint' ? 'active' : ''}`}
                    onClick={() => setFeedbackType('complaint')}
                  >
                    💬 体验吐槽
                  </button>
                  <button
                    type="button"
                    className={`type-btn ${feedbackType === 'bug' ? 'active' : ''}`}
                    onClick={() => setFeedbackType('bug')}
                  >
                    🐛 发现 Bug
                  </button>
                  <button
                    type="button"
                    className={`type-btn ${feedbackType === 'cooperation' ? 'active' : ''}`}
                    onClick={() => setFeedbackType('cooperation')}
                  >
                    🤝 商务定制/合作
                  </button>
                </div>
              </div>

              {/* 2. 满意度打分 */}
              <div className="form-group">
                <label className="field-label">整体体验评分</label>
                <div className="stars-row">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const isFilled = (hoverRating || rating) >= star;
                    return (
                      <button
                        type="button"
                        key={star}
                        className="star-btn"
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => setRating(star)}
                      >
                        <Star
                          size={24}
                          color={isFilled ? '#C9C5FF' : '#C9C5FF'}
                          fill={isFilled ? '#C9C5FF' : 'transparent'}
                        />
                      </button>
                    );
                  })}
                  <span className="rating-desc-text">
                    {rating === 5 && '🌟 非常满意 / 惊艳'}
                    {rating === 4 && '👍 整体良好 / 值得推荐'}
                    {rating === 3 && '😐 体验平平 / 仍需打磨'}
                    {rating === 2 && '😕 不太顺手 / 有明显卡点'}
                    {rating === 1 && '💔 体验很差 / 必须吐槽'}
                  </span>
                </div>
              </div>

              {/* 3. 所涉及的应用 */}
              <div className="form-group">
                <label className="field-label">针对哪个应用/功能</label>
                <select
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  className="feedback-select"
                >
                  <option value="太玄平台">太玄 · 平台整体</option>
                  <option value="周报/日报智能撰写">周报/日报智能撰写</option>
                  <option value="事件流程推进智能体">事件流程推进智能体</option>
                  <option value="华夏星图·足迹与文脉">华夏星图·足迹与文脉</option>
                  <option value="拾卷·本地电子书">拾卷·本地电子书</option>
                  <option value="万象归枢·自媒体工作台">万象归枢·自媒体工作台</option>
                  <option value="招聘浏览器代理">招聘浏览器代理</option>
                  <option value="其他">其他新奇应用</option>
                </select>
              </div>

              {/* 4. 详细反馈内容 */}
              <div className="form-group">
                <label className="field-label">
                  反馈详情与具体诉求 <span className="req">*</span>
                </label>
                <textarea
                  className="feedback-textarea"
                  rows={4}
                  maxLength={600}
                  placeholder="请详细描述你在使用中遇到的问题、具体操作步骤、或是希望改进的地方..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required
                />
              </div>

              {/* 5. 留存联系方式 */}
              <div className="form-group">
                <label className="field-label">
                  您的联系方式（微信 / 邮箱）
                </label>
                <input
                  type="text"
                  className="feedback-input"
                  placeholder="选填，留下后可在问题修复或上线后获得 20 算力礼包"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                />
              </div>

              <div className="feedback-privacy-note">
                <ShieldCheck size={14} color="#B9FC01" />
                <span>您的个人信息仅用于回访沟通与福利发放，我们将严格保密。</span>
              </div>

              <button
                type="submit"
                className="submit-feedback-btn"
                disabled={submitting}
              >
                <Send size={15} />
                <span>{submitting ? '正在提交...' : '提交我的反馈'}</span>
              </button>
            </form>
          )}
        </div>

        {/* 右侧：社群私域沉淀 + 官方动态 + FAQ */}
        <div className="feedback-sidebar-panel">
          {/* 社群私域引流卡片 */}
          <div className="community-card">
            <div className="community-header">
              <div className="community-icon">
                <Users size={20} color="#ffffff" />
              </div>
              <div>
                <h4>加入星友先锋共创群</h4>
                <p>第一时间体验未发布的脑洞微应用</p>
              </div>
            </div>

            <div className="community-body">
              <div className="qr-placeholder">
                <QrCode size={40} color="#0131CD" />
                <span className="qr-hint">扫码或添加微信号：<br/><strong>StarMap-Lab</strong></span>
              </div>
              <ul className="community-benefits">
                <li>✨ 每周优先内测 1~2 款高趣味微应用</li>
                <li>🎁 进群即领 50 点专属新手创想算力</li>
                <li>🎯 直接与产品作者 1v1 聊你的产品点子</li>
              </ul>
            </div>
          </div>

          {/* 常见问题 FAQ 折叠面板 */}
          <div className="faq-card">
            <div className="faq-title">
              <HelpCircle size={16} color="#0131CD" />
              <h4>常见问题答疑</h4>
            </div>
            <div className="faq-list">
              {faqs.map((faq, index) => {
                const isOpen = openFaqIndex === index;
                return (
                  <div key={index} className="faq-item">
                    <button
                      className="faq-question-btn"
                      onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                    >
                      <span>{faq.q}</span>
                      {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    {isOpen && (
                      <div className="faq-answer-content">
                        <p>{faq.a}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {toastMsg && (
        <div className="wish-toast">
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
};
