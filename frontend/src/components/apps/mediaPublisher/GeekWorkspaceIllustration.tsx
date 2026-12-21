import React from 'react';

/**
 * 极客工位插画组件（1:1 复刻图1小红书卡片首图视觉）
 * 包含：淡蓝紫光晕展台、戴眼镜创作者、发光笔记本电脑（带星标）、漂浮数据图表/文本/图片卡片
 */
export function GeekWorkspaceIllustration() {
  return (
    <div className="geek-illustration-stage w-full h-full min-h-[220px] max-h-[300px] flex items-center justify-center select-none relative overflow-hidden rounded-[20px]">
      <svg
        viewBox="0 0 540 330"
        className="w-full h-full object-cover"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* 背景柔和蓝紫极光渐变 */}
          <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E8EFFF" />
            <stop offset="45%" stopColor="#C9C5FF" />
            <stop offset="100%" stopColor="#C9C5FF" />
          </linearGradient>

          {/* 浮动卡片柔和渐变与阴影 */}
          <linearGradient id="cardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.9" />
          </linearGradient>

          {/* 柱状图渐变 */}
          <linearGradient id="barGrad" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#0131CD" />
            <stop offset="100%" stopColor="#C9C5FF" />
          </linearGradient>

          {/* 笔记本电脑渐变 */}
          <linearGradient id="laptopGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#C9C5FF" />
            <stop offset="100%" stopColor="#C9C5FF" />
          </linearGradient>

          {/* 柔和阴影 */}
          <filter id="softGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#0131CD" floodOpacity="0.12" />
          </filter>
          <filter id="cardGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#0131CD" floodOpacity="0.08" />
          </filter>
        </defs>

        {/* 展台底色 */}
        <rect width="540" height="330" fill="url(#bgGrad)" />

        {/* 背景大范围发光椭圆光斑 */}
        <ellipse cx="270" cy="180" rx="180" ry="110" fill="#ffffff" fillOpacity="0.5" />
        <circle cx="160" cy="110" r="80" fill="#C9C5FF" fillOpacity="0.3" filter="blur(20px)" />
        <circle cx="380" cy="120" r="90" fill="#C9C5FF" fillOpacity="0.35" filter="blur(25px)" />

        {/* ================= 左上方漂浮卡片：柱状图卡片 ================= */}
        <g filter="url(#cardGlow)">
          <rect x="75" y="42" width="105" height="78" rx="14" fill="url(#cardGrad)" />
          {/* 3 根紫色渐变柱状图 */}
          <rect x="94" y="74" width="12" height="30" rx="4" fill="url(#barGrad)" fillOpacity="0.75" />
          <rect x="114" y="58" width="12" height="46" rx="4" fill="url(#barGrad)" />
          <rect x="134" y="68" width="12" height="36" rx="4" fill="url(#barGrad)" fillOpacity="0.85" />
        </g>

        {/* ================= 右上方漂浮卡片：多行文档卡片 ================= */}
        <g filter="url(#cardGlow)">
          <rect x="365" y="40" width="115" height="88" rx="14" fill="url(#cardGrad)" />
          {/* 顶部蓝色小圆点 */}
          <circle cx="385" cy="56" r="4.5" fill="#0131CD" />
          <rect x="396" y="53" width="55" height="6" rx="3" fill="#C9C5FF" />
          {/* 几条文本骨架横线 */}
          <rect x="385" y="72" width="75" height="5" rx="2.5" fill="#C9C5FF" />
          <rect x="385" y="84" width="85" height="5" rx="2.5" fill="#C9C5FF" />
          <rect x="385" y="96" width="60" height="5" rx="2.5" fill="#C9C5FF" />
        </g>

        {/* ================= 左下方漂浮卡片：横条小卡片 ================= */}
        <g filter="url(#cardGlow)">
          <rect x="60" y="165" width="100" height="58" rx="14" fill="url(#cardGrad)" />
          <circle cx="78" cy="184" r="5" fill="#C9C5FF" />
          <rect x="90" y="181" width="52" height="6" rx="3" fill="#C9C5FF" />
          <rect x="78" y="199" width="64" height="5" rx="2.5" fill="#C9C5FF" />
        </g>

        {/* ================= 右下方漂浮卡片：图片相册卡片 ================= */}
        <g filter="url(#cardGlow)">
          <rect x="385" y="165" width="95" height="72" rx="14" fill="url(#cardGrad)" />
          {/* 图片框与山峰插画 */}
          <rect x="398" y="177" width="69" height="48" rx="8" fill="#E8EFFF" />
          <circle cx="414" cy="192" r="5" fill="#C9C5FF" fillOpacity="0.8" />
          <path d="M403 216 L422 198 L438 214 L448 206 L462 216 Z" fill="#0131CD" fillOpacity="0.65" />
        </g>

        {/* ================= 中间主体人物：卡通极客创作者 ================= */}
        <g id="creator-character">
          {/* 身体/肩膀（黑色粗轮廓线） */}
          <path
            d="M210 330 C210 270 230 245 270 245 C310 245 330 270 330 330"
            fill="#ffffff"
            stroke="#080F35"
            strokeWidth="5"
            strokeLinejoin="round"
          />

          {/* 衣服领子与线条 */}
          <path d="M260 250 L270 275 L280 250" stroke="#080F35" strokeWidth="4.5" strokeLinecap="round" />

          {/* 头部（圆形） */}
          <circle cx="270" cy="190" r="42" fill="#ffffff" stroke="#080F35" strokeWidth="5" />

          {/* 黑框眼镜 */}
          {/* 左镜框 */}
          <rect x="246" y="180" width="20" height="16" rx="4" fill="#ffffff" stroke="#080F35" strokeWidth="4.5" />
          {/* 右镜框 */}
          <rect x="274" y="180" width="20" height="16" rx="4" fill="#ffffff" stroke="#080F35" strokeWidth="4.5" />
          {/* 鼻梁连桥 */}
          <line x1="266" y1="188" x2="274" y2="188" stroke="#080F35" strokeWidth="4.5" strokeLinecap="round" />
          {/* 镜腿 */}
          <line x1="235" y1="186" x2="246" y2="186" stroke="#080F35" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="294" y1="186" x2="305" y2="186" stroke="#080F35" strokeWidth="4.5" strokeLinecap="round" />

          {/* 微笑嘴巴 */}
          <path d="M264 212 Q270 218 276 212" stroke="#080F35" strokeWidth="3.5" strokeLinecap="round" fill="none" />

          {/* 极简手臂：伸向前台操作笔记本 */}
          <path
            d="M225 295 Q250 290 268 290"
            stroke="#080F35"
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M315 295 Q290 290 272 290"
            stroke="#080F35"
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />

          {/* 面前笔记本电脑（紫蓝渐变，正面有星光⭐） */}
          <g filter="url(#softGlow)">
            {/* 笔记本屏幕背面 */}
            <path
              d="M242 258 L298 258 L292 292 L248 292 Z"
              fill="url(#laptopGrad)"
              stroke="#0131CD"
              strokeWidth="2.5"
            />
            {/* 笔记本中心白色星星 ⭐ */}
            <path
              d="M270 270 L271.8 274.5 L276.5 274.8 L272.9 277.8 L274.1 282.5 L270 279.8 L265.9 282.5 L267.1 277.8 L263.5 274.8 L268.2 274.5 Z"
              fill="#ffffff"
            />
            {/* 笔记本键盘底座 */}
            <path
              d="M232 292 L308 292 L315 304 L225 304 Z"
              fill="#E8EFFF"
              stroke="#0131CD"
              strokeWidth="2"
            />
            {/* 触控板 */}
            <rect x="261" y="295" width="18" height="6" rx="2" fill="#C9C5FF" />
          </g>
        </g>
      </svg>
    </div>
  );
}
