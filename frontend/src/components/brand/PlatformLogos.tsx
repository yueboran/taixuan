import React from 'react';

/**
 * 平台高保真彩色品牌图标集合（严格对齐图1高保真设计原型）
 */

// 1. 小红书六色品牌图标（亮宝蓝底圆角方块 + 纯白笔记本造型 + 酸橙绿星标点缀）
export function XiaohongshuBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center rounded-[6px] bg-[#0131CD] text-white shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="小红书"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[78%] h-[78%]" fill="none">
        <rect x="4.5" y="4.5" width="15" height="15" rx="3.2" stroke="#FFFFFF" strokeWidth="2" />
        <path d="M8.5 9.5H15.5M8.5 13H13.5" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="15.5" cy="14.5" r="1.6" fill="#B9FC01" />
      </svg>
    </div>
  );
}

// 2. GitHub 官方黑色品牌图标
export function GithubBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="#080F35"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}

// 3. 1688 六色品牌图标（亮宝蓝底 + 纯白弧线 + 酸橙绿圆点）
export function AlibabaBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center rounded-[6px] bg-[#0131CD] text-white shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="1688"
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" className="w-[85%] h-[85%]" fill="none">
        <path
          d="M6 18c3-8 14-9 19-3 3 3.6 2 8-2 9-5 1.3-12-2.5-12-6 0-3 3-5 6-4"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="21" cy="11" r="2.4" fill="#B9FC01" />
      </svg>
    </div>
  );
}

// 4. 闲鱼六色品牌图标（酸橙绿底 + 午夜蓝大眼萌鱼）
export function XianyuBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center rounded-[6px] bg-[#B9FC01] text-[#080F35] shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="闲鱼"
      aria-hidden="true"
    >
      <svg viewBox="0 0 36 36" className="w-[88%] h-[88%]" fill="none">
        <path
          d="M7 19c0-6 5-11 11-11s11 5 11 11-5 10-11 10c-3 0-5.5-1.2-7.5-3.2L7 27v-8z"
          fill="#FFFFFF"
          stroke="#080F35"
          strokeWidth="2"
        />
        <circle cx="14" cy="16" r="2.6" fill="#080F35" />
        <circle cx="22" cy="16" r="2.6" fill="#080F35" />
        <circle cx="13.2" cy="15.2" r="0.8" fill="#FFFFFF" />
        <circle cx="21.2" cy="15.2" r="0.8" fill="#FFFFFF" />
        <path d="M16 22c1 1 3 1 4 0" stroke="#080F35" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </div>
  );
}

// 5. X (Twitter) 官方几何矢量图标（白底黑X，或深蓝X）
export function TwitterXBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      title="X (Twitter)"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-full h-full" fill="#0131CD">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    </div>
  );
}

// 6. BOSS直聘 经典青绿色品牌图标
export function BossZhipinBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center rounded-[6px] bg-[#0131CD] text-white shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="BOSS直聘"
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" className="w-[82%] h-[82%]" fill="none">
        <rect width="32" height="32" rx="6" fill="#0131CD" />
        <path
          d="M6 10h5.5c1.9 0 3.5 1.1 3.5 2.8 0 1.2-.8 2.2-1.9 2.6 1.4.4 2.4 1.5 2.4 2.9 0 2-1.7 3.7-3.8 3.7H6V10zm3 4.2h2.2c.6 0 1.1-.4 1.1-1s-.5-1-1.1-1H9v2zm0 5h2.5c.7 0 1.3-.5 1.3-1.1s-.6-1.1-1.3-1.1H9v2.2z"
          fill="#ffffff"
        />
        <circle cx="21" cy="16" r="4.5" stroke="#ffffff" strokeWidth="2.5" />
      </svg>
    </div>
  );
}

// 6.1 Reddit 官方橘红品牌微标（#080F35 圆角方块 + 经典白色外星人 Snoo 矢量）
export function RedditBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center rounded-[6px] bg-[#080F35] text-white shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="Reddit"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[80%] h-[80%]" fill="#ffffff">
        <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.56 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.56 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-4.466 3.99a.327.327 0 0 0-.231.095.326.326 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z" />
      </svg>
    </div>
  );
}

// 7. 二级导航：内容工作台质感图标（深紫蓝微立体折角层叠卡片）
export function WorkbenchTabIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect x="3" y="4" width="6" height="16" rx="2" fill="#0131CD" />
      <rect x="11" y="4" width="10" height="16" rx="2" fill="#C9C5FF" fillOpacity="0.85" />
      <line x1="14" y1="9" x2="18" y2="9" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="14" y1="13" x2="18" y2="13" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

// 8. AI 聚合矩阵主图标 (高阶灵动智械)
export function AiAgentsBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center rounded-[6px] bg-gradient-to-br from-[#0131CD] via-[#0131CD] to-[#0131CD] text-white shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="AI聚合矩阵"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[82%] h-[82%]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
        <circle cx="12" cy="12" r="3.2" fill="currentColor" />
      </svg>
    </div>
  );
}

// 9. ChatGPT 品牌图标 (用户官方最新纯黑白 OpenAI 极简花瓣 Logo)
export function ChatGptBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  const isRound = className.includes('rounded-full');
  return (
    <div
      className={`shrink-0 flex items-center justify-center overflow-hidden ${isRound ? 'rounded-full' : 'rounded-[7px]'} bg-white text-slate-900 shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="ChatGPT (OpenAI)"
      aria-hidden="true"
    >
      <img
        src="/logos/agents/chatgpt.png"
        alt="ChatGPT"
        className="w-full h-full object-cover select-none pointer-events-none"
        draggable={false}
      />
    </div>
  );
}

// 10. Gemini 品牌图标 (用户官方最新 Google 四角多彩渐变星芒)
export function GeminiBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  const isRound = className.includes('rounded-full');
  return (
    <div
      className={`shrink-0 flex items-center justify-center overflow-hidden ${isRound ? 'rounded-full' : 'rounded-[7px]'} bg-white text-white shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="Gemini (Google)"
      aria-hidden="true"
    >
      <img
        src="/logos/agents/gemini.png"
        alt="Gemini"
        className="w-full h-full object-cover select-none pointer-events-none"
        draggable={false}
      />
    </div>
  );
}

// 11. Claude 品牌图标 (用户官方最新 Anthropic 暖橙太阳星芒 Logo)
export function ClaudeBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  const isRound = className.includes('rounded-full');
  return (
    <div
      className={`shrink-0 flex items-center justify-center overflow-hidden ${isRound ? 'rounded-full' : 'rounded-[7px]'} bg-white text-white shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="Claude (Anthropic)"
      aria-hidden="true"
    >
      <img
        src="/logos/agents/claude.png"
        alt="Claude"
        className="w-full h-full object-cover select-none pointer-events-none scale-105"
        draggable={false}
      />
    </div>
  );
}

// 12. Grok 品牌图标 (用户官方最新 xAI 对角斜插圆环 Logo)
export function GrokBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  const isRound = className.includes('rounded-full');
  return (
    <div
      className={`shrink-0 flex items-center justify-center overflow-hidden ${isRound ? 'rounded-full' : 'rounded-[7px]'} bg-white text-slate-900 shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="Grok (xAI)"
      aria-hidden="true"
    >
      <img
        src="/logos/agents/grok.png"
        alt="Grok"
        className="w-full h-full object-cover select-none pointer-events-none scale-105"
        draggable={false}
      />
    </div>
  );
}

// 13. 通义千问 品牌图标 (用户官方最新阿里云 3D 立体六角星标志)
export function QianwenBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  const isRound = className.includes('rounded-full');
  return (
    <div
      className={`shrink-0 flex items-center justify-center overflow-hidden ${isRound ? 'rounded-full' : 'rounded-[7px]'} bg-white text-white shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="通义千问 (阿里云)"
      aria-hidden="true"
    >
      <img
        src="/logos/agents/qianwen.png"
        alt="通义千问"
        className="w-full h-full object-cover select-none pointer-events-none scale-105"
        draggable={false}
      />
    </div>
  );
}

// 14. DeepSeek 品牌图标 (用户官方最新深度求索蔚蓝跃动鲸鱼 Logo)
export function DeepSeekBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  const isRound = className.includes('rounded-full');
  return (
    <div
      className={`shrink-0 flex items-center justify-center overflow-hidden ${isRound ? 'rounded-full' : 'rounded-[7px]'} bg-white text-white shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="DeepSeek (深度求索)"
      aria-hidden="true"
    >
      <img
        src="/logos/agents/deepseek.png"
        alt="DeepSeek"
        className="w-full h-full object-cover select-none pointer-events-none scale-105"
        draggable={false}
      />
    </div>
  );
}

// 15. Kimi 品牌图标 (用户官方最新月之暗面高精黑底白 K 蓝水滴标志)
export function KimiBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  const isRound = className.includes('rounded-full');
  return (
    <div
      className={`shrink-0 flex items-center justify-center overflow-hidden ${isRound ? 'rounded-full' : 'rounded-[7px]'} bg-[#080F35] text-white shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="Kimi (月之暗面)"
      aria-hidden="true"
    >
      <img
        src="/logos/agents/kimi.png"
        alt="Kimi"
        className="w-full h-full object-cover select-none pointer-events-none"
        draggable={false}
      />
    </div>
  );
}

// 16. 豆包 品牌图标 (用户官方最新字节跳动 3D 虚拟形象官方头像)
export function DoubaoBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  const isRound = className.includes('rounded-full');
  return (
    <div
      className={`shrink-0 flex items-center justify-center overflow-hidden ${isRound ? 'rounded-full' : 'rounded-[7px]'} bg-[#E8EFFF] text-white shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="豆包 (字节跳动)"
      aria-hidden="true"
    >
      <img
        src="/logos/agents/doubao.png"
        alt="豆包"
        className="w-full h-full object-cover select-none pointer-events-none"
        draggable={false}
      />
    </div>
  );
}

// 17. 微信公众号品牌图标 (六色极简设计：宝蓝底 + 酸橙绿/纯白双对话气泡)
export function WechatMpBrandIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  const isRound = className.includes('rounded-full');
  return (
    <div
      className={`shrink-0 flex items-center justify-center overflow-hidden ${isRound ? 'rounded-full' : 'rounded-[7px]'} bg-[#0131CD] text-white shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="微信公众号"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[78%] h-[78%]" fill="none">
        <path
          d="M9.5 4.5C5.634 4.5 2.5 7.186 2.5 10.5c0 1.883 1.012 3.564 2.596 4.664L4.4 17.6l2.466-1.233c.823.22 1.71.333 2.634.333.245 0 .487-.008.727-.023A5.47 5.47 0 0 1 10 15c0-3.038 2.686-5.5 6-5.5.242 0 .481.014.716.04C16.102 6.66 13.098 4.5 9.5 4.5Z"
          fill="#FFFFFF"
        />
        <circle cx="7.2" cy="9.8" r="0.9" fill="#080F35" />
        <circle cx="11.4" cy="9.8" r="0.9" fill="#080F35" />
        <path
          d="M16 10.8c-2.761 0-5 1.88-5 4.2 0 2.32 2.239 4.2 5 4.2.69 0 1.347-.117 1.946-.33L19.8 19.9l-.512-1.825C20.34 17.31 21 16.22 21 15c0-2.32-2.239-4.2-5-4.2Z"
          fill="#B9FC01"
        />
        <circle cx="14.4" cy="14.6" r="0.75" fill="#080F35" />
        <circle cx="17.6" cy="14.6" r="0.75" fill="#080F35" />
      </svg>
    </div>
  );
}
