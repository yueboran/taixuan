/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄大殿 · 方案 A 分割式异形卡片高保真组件 (TaixuanSplitCapabilityCard)
 * 极致紧凑版 (宽 440px / 高 236px)：
 * 1. 彻底消除标签与下方按钮之间的多余留白；
 * 2. 悬浮 3D 徽标方框内 Logo 饱满居中，占据主体（约 88% 视觉占比）；
 * 3. 异形机甲微倒角外壳与精密平行咬合双按钮。
 */

import React from 'react';
import {
  FileText,
  BarChart2,
  User,
} from 'lucide-react';
import '../../styles/taixuan-split-card.css';
import sceneDefaultImage from '../../assets/capability-scene-event.png';

export interface SplitCapabilityCardProps {
  id?: string;
  title?: string;
  description?: string;
  category?: string;
  categoryIcon?: React.ReactNode;
  callCount?: number | string;
  callCountLabel?: string;
  developer?: string;
  tags?: string[];
  /** 右侧科技/业务场景图 (支持网络 URL 或本地导入图片) */
  coverImage?: string;
  /** 悬浮 3D 徽标图片 URL，支持 png / svg / webp 等 */
  logoImage?: string;
  /** 悬浮 3D 徽标自定义 React 节点 / 图标组件 */
  logoNode?: React.ReactNode;
  agentCallable?: boolean;
  invokeButtonText?: string;
  onViewDetails?: () => void;
  onInvoke?: () => void;
  className?: string;
}

export const TaixuanSplitCapabilityCard: React.FC<SplitCapabilityCardProps> = ({
  id = 'event-flow-agent',
  title = '事件流程推进智能体',
  description = '接收自然语言输入，智能分析意图并索引对应事件，推演下一步并自动生成执行卡片，适合任务闭环与流程推进。',
  category = '联合智能体',
  categoryIcon,
  callCount = '1,280',
  callCountLabel = '次调用',
  developer = '星图智策',
  tags = ['流程编排', '任务闭环', '智能分派'],
  coverImage,
  logoImage,
  logoNode,
  agentCallable = true,
  invokeButtonText = '立即调用',
  onViewDetails,
  onInvoke,
  className = '',
}) => {
  const activeSceneImage = coverImage || sceneDefaultImage;

  return (
    <div className={`split-card-wrapper ${className}`}>
      {/* =========================================================================
          1. 外层卡片主轮廓 (紧凑机甲微倒角外壳)
          ========================================================================= */}
      <div className="split-card-shell">
        {/* 外轮廓精细双层描边层 */}
        <div className="split-card-border-overlay" />

        {/* =========================================================================
            2. 右侧深色场景区 (支持自定义封面场景图)
            ========================================================================= */}
        <div className="split-card-scene">
          <img
            src={activeSceneImage}
            alt={title}
            className="split-card-scene-img"
          />
          <div className="split-card-scene-overlay" />
        </div>

        {/* =========================================================================
            3. 左侧白色内容主面板 (紧凑斜向对角分割覆盖)
            ========================================================================= */}
        <div className="split-card-content-panel" />

        {/* 顶部微细点阵装饰区 */}
        <div className="split-card-dot-matrix" />

        {/* 右下角底座半调网点微光渐变 */}
        <div className="split-card-bottom-halftone" />

        {/* =========================================================================
            4. 悬浮 3D 节点 Logo (Logo 占据方框主体 80% 核心面积)
            ========================================================================= */}
        <div
          className="split-card-logo-container"
          title="能力智能体标识"
          onClick={() => onViewDetails?.()}
        >
          <div className="split-card-logo-glow" />
          <div className="split-card-logo-badge">
            {logoNode ? (
              logoNode
            ) : logoImage ? (
              <img src={logoImage} alt="Logo" className="w-[48px] h-[48px] object-contain" />
            ) : (
              /* 默认高精度三节点分支树状流程图标 */
              <svg
                className="w-[36px] h-[36px] text-[#080F35]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="5" r="2.5" />
                <line x1="12" y1="7.5" x2="12" y2="12" />
                <line x1="6.5" y1="12" x2="17.5" y2="12" />
                <line x1="6.5" y1="12" x2="6.5" y2="16.5" />
                <circle cx="6.5" cy="19" r="2.5" />
                <line x1="17.5" y1="12" x2="17.5" y2="16.5" />
                <circle cx="17.5" cy="19" r="2.5" />
              </svg>
            )}
          </div>
        </div>

        {/* =========================================================================
            5. 正常文档流纵向内容布局 (无多余空白)
            ========================================================================= */}
        <div className="split-card-main-flow">
          {/* 5.1 顶部分类胶囊标签 */}
          <div className="split-card-badge">
            {categoryIcon ? (
              categoryIcon
            ) : (
              <svg
                className="w-[12px] h-[12px] text-[#B9FC01] stroke-[2.4]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
            )}
            <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#FFFFFF', letterSpacing: '-0.2px' }}>
              {category}
            </span>
          </div>

          {/* 5.2 主标题 */}
          <h3 className="split-card-title">{title}</h3>

          {/* 5.3 描述正文 (精炼 2 行排布) */}
          <p className="split-card-desc">{description}</p>

          {/* 5.4 统计与开发者指标 */}
          <div className="split-card-meta-box">
            <div className="split-card-meta-row">
              <BarChart2 size={13} className="text-[#0131CD] shrink-0 stroke-[2.4]" />
              <span className="split-card-call-num">{callCount}</span>
              <span>{callCountLabel}</span>
            </div>
            <div className="split-card-meta-row">
              <User size={12} className="text-[#080F35]/58 shrink-0 stroke-[2]" />
              <span className="split-card-dev-name">{developer}</span>
            </div>
          </div>

          {/* 5.5 功能标签组 */}
          <div className="split-card-tags">
            {tags.map((tag, index) => {
              let colorClass = 'split-card-tag--blue';
              if (index === 1) colorClass = 'split-card-tag--green';
              if (index === 2) colorClass = 'split-card-tag--purple';

              return (
                <span key={tag} className={`split-card-tag ${colorClass}`}>
                  {tag}
                </span>
              );
            })}
          </div>
        </div>

        {/* =========================================================================
            6. 底部双操作按钮栏 (消除与上方标签的多余空白，紧凑咬合)
            ========================================================================= */}
        <div className="split-card-actions">
          {/* 次级按钮：查看详情 */}
          <button
            type="button"
            onClick={onViewDetails}
            className="split-btn-secondary"
            title="查看完整能力详情"
          >
            <FileText size={13} className="text-[#080F35] shrink-0 stroke-[2.2]" />
            <span>查看详情</span>
          </button>

          {/* 主按钮：立即调用 / 立即问道 → */}
          <div className="split-btn-primary-wrapper">
            <div className="split-btn-primary-halo" />
            <button
              type="button"
              onClick={onInvoke}
              className="split-btn-primary"
              title={invokeButtonText}
            >
              <span>{invokeButtonText}</span>
              <span style={{ fontSize: '15px', fontWeight: 800, lineHeight: 1, marginTop: '-1px', color: '#B9FC01' }}>→</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
