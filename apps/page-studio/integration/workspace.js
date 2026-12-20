(() => {
  'use strict';

  const shelf = document.querySelector('.ps-library');
  const workspace = document.querySelector('.workspace');
  const history = document.querySelector('.history');
  const layout = document.createElement('div');
  layout.className = 'ps-workspace-root';
  layout.innerHTML = `
    <div class="ps-workspace-topbar">
      <div class="ps-workspace-tabs" role="tablist" aria-label="拾卷工作台">
        <button type="button" id="ps-tab-shelf" role="tab" aria-controls="ps-panel-shelf">书架</button>
        <button type="button" id="ps-tab-capture" role="tab" aria-controls="ps-panel-capture">抓取列表</button>
        <button type="button" id="ps-tab-reader" role="tab" aria-controls="ps-panel-reader">阅读器</button>
        <button type="button" id="ps-tab-writer" role="tab" aria-controls="ps-panel-writer">写作</button>
      </div>
      <div class="ps-reader-controls" id="ps-reader-topbar-controls" hidden>
        <select id="ps-reader-book" aria-label="选择书籍"></select>
        <select id="ps-reader-toc" aria-label="章节目录" hidden></select>
        <div class="ps-reader-progress" id="ps-reader-progress-row" hidden>
          <label for="ps-reading-progress" class="ps-sr-only">阅读进度</label>
          <progress id="ps-reading-progress" max="100" value="0"></progress>
          <span id="ps-reading-percent" aria-hidden="true">0%</span>
        </div>
      </div>
      <div class="ps-reader-controls ps-writer-controls" id="ps-writer-topbar-controls" hidden></div>
    </div>
    <section id="ps-panel-shelf" role="tabpanel" aria-labelledby="ps-tab-shelf"></section>
    <section id="ps-panel-capture" role="tabpanel" aria-labelledby="ps-tab-capture"></section>
    <section id="ps-panel-reader" role="tabpanel" aria-labelledby="ps-tab-reader" class="panel ps-reader-panel">
      <p class="ps-reader-status" id="ps-reader-status" role="status">点击上方书名选择要读的书。</p>
      <div class="ps-reader-surface" id="ps-reader-surface" hidden>
        <button type="button" class="ps-reader-edge" id="ps-reader-left" aria-label="向前翻页"></button>
        <div id="ps-reader-canvas" aria-label="电子书正文"></div>
        <button type="button" class="ps-reader-edge" id="ps-reader-right" aria-label="向后翻页"></button>
      </div>
      <!-- 右侧悬浮工具栏（默认收起，不占用阅读空间） -->
      <aside class="ps-reader-dock" id="ps-reader-dock" aria-label="阅读器快捷工具">
        <div class="ps-dock-actions" id="ps-dock-actions">
          <button type="button" class="ps-dock-btn" id="ps-dock-toc" title="章节目录" aria-label="章节目录" aria-expanded="false" disabled>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
          </button>
          <button type="button" class="ps-dock-btn" id="ps-dock-typo" title="字体与排版" aria-label="字体与排版" aria-expanded="false">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16"/><path d="m6 16 6-12 6 12"/><path d="M8 12h8"/></svg>
          </button>
          <button type="button" class="ps-dock-btn" id="ps-dock-flow" title="切换为滚动模式" aria-label="切换为滚动模式" aria-pressed="false">
            <svg class="ps-icon-flow-scroll" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v18"/><path d="m4 7 4-4 4 4"/><path d="m4 17 4 4 4-4"/><line x1="15" y1="7" x2="21" y2="7"/><line x1="15" y1="12" x2="21" y2="12"/><line x1="15" y1="17" x2="21" y2="17"/></svg>
            <svg class="ps-icon-flow-page" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
          </button>
          <button type="button" class="ps-dock-btn" id="ps-dock-fullscreen" title="阅读页面全屏" aria-label="阅读页面全屏" aria-pressed="false">
            <svg class="ps-icon-enter-fs" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
            <svg class="ps-icon-exit-fs" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
          </button>
        </div>
        <button type="button" class="ps-dock-btn ps-dock-toggle" id="ps-dock-toggle" title="展开阅读工具" aria-label="展开阅读工具" aria-expanded="false">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <!-- 目录浮层 -->
        <div class="ps-dock-popover ps-dock-toc-popover" id="ps-dock-toc-panel" hidden>
          <div class="ps-dock-popover-head">
            <span>章节目录</span>
            <input type="search" id="ps-dock-toc-search" placeholder="搜索章节…" aria-label="搜索章节">
          </div>
          <ul class="ps-dock-toc-list" id="ps-dock-toc-list"></ul>
        </div>
        <!-- 字体与排版浮层 -->
        <div class="ps-dock-popover ps-dock-typo-popover" id="ps-dock-typo-panel" hidden>
          <div class="ps-dock-popover-head"><span>排版设置</span></div>
          <div class="ps-typo-section">
            <span class="ps-typo-label">字体大小</span>
            <div class="ps-typo-stepper">
              <button type="button" id="ps-font-dec" aria-label="减小字体">A-</button>
              <span id="ps-font-size-val">默认</span>
              <button type="button" id="ps-font-inc" aria-label="增大字体">A+</button>
            </div>
          </div>
          <div class="ps-typo-section">
            <span class="ps-typo-label">行间距</span>
            <div class="ps-typo-pills" id="ps-line-height-pills">
              <button type="button" data-lh="1.5">紧凑</button>
              <button type="button" data-lh="1.8">标准</button>
              <button type="button" data-lh="2.1">宽松</button>
            </div>
          </div>
          <div class="ps-typo-section">
            <span class="ps-typo-label">阅读主题</span>
            <div class="ps-theme-dots" id="ps-theme-dots">
              <button type="button" data-theme="light" title="简约白" aria-label="简约白"></button>
              <button type="button" data-theme="warm" title="暖纸黄" aria-label="暖纸黄"></button>
              <button type="button" data-theme="green" title="护眼绿" aria-label="护眼绿"></button>
              <button type="button" data-theme="dark" title="夜间黑" aria-label="夜间黑"></button>
            </div>
          </div>
        </div>
      </aside>
    </section>
    <section id="ps-panel-writer" role="tabpanel" aria-labelledby="ps-tab-writer" class="panel ps-reader-panel ps-writer-panel"></section>`;
  const continueSection = $('ps-continue-reading');
  (continueSection || shelf).before(layout);
  $('ps-panel-shelf').prepend(...[continueSection, shelf].filter(Boolean));
  $('ps-panel-capture').append(workspace, history);

  const tabs = [...layout.querySelectorAll('.ps-workspace-tabs > [role="tab"]')];
  const tabViews = ['shelf', 'capture', 'reader', 'writer'];
  let resizeFrame = 0;
  let lastCanvasSize = '';
  let isReaderFullscreen = false;
  let writerInstance = null;
  // 关闭悬浮工具栏的弹出面板
  function closeDockPopovers() {
    $('ps-dock-toc-panel').hidden = true;
    $('ps-dock-typo-panel').hidden = true;
    $('ps-dock-toc').setAttribute('aria-expanded', 'false');
    $('ps-dock-typo').setAttribute('aria-expanded', 'false');
  }
  // 切换阅读部分页面全屏模式，并通知外层宿主隐藏侧边栏和顶栏
  function setReaderFullscreen(active) {
    const nextState = Boolean(active);
    if (isReaderFullscreen === nextState) return;
    isReaderFullscreen = nextState;
    document.documentElement.classList.toggle('ps-reader-fullscreen', nextState);
    document.body.classList.toggle('ps-reader-fullscreen', nextState);
    const fsBtn = $('ps-dock-fullscreen');
    if (fsBtn) {
      fsBtn.setAttribute('aria-pressed', String(nextState));
      fsBtn.title = nextState ? '退出阅读全屏 (Esc)' : '阅读页面全屏';
      fsBtn.setAttribute('aria-label', fsBtn.title);
    }
    if (window.parent && window.parent !== window) {
      try { window.parent.postMessage({ type: 'page-studio:fullscreen', fullscreen: nextState }, '*'); }
      catch { /* 忽略跨域或测试环境下的消息限制 */ }
    }
    scheduleCanvasResize();
  }
  // 当阅读画布尺寸变化时，自适应调整 EPUB 渲染尺寸
  function scheduleCanvasResize() {
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      if (!rendition || surface.hidden) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width <= 0 || height <= 0) return;
      const sizeKey = `${width}x${height}`;
      if (sizeKey === lastCanvasSize) return;
      lastCanvasSize = sizeKey;
      try { rendition.resize(width, height); } catch { /* 忽略渲染尚未就绪时的尺寸调整 */ }
    });
  }
  const isEmbedded = window.parent && window.parent !== window;
  if (isEmbedded) {
    document.documentElement.classList.add('ps-embedded');
    document.body.classList.add('ps-embedded');
  }
  function showTab(view, focus = false) {
    const isReader = view === 'reader';
    const isWriter = view === 'writer';
    document.documentElement.classList.toggle('ps-view-reader', isReader);
    document.body.classList.toggle('ps-view-reader', isReader);
    document.documentElement.classList.toggle('ps-view-writer', isWriter);
    document.body.classList.toggle('ps-view-writer', isWriter);
    $('ps-reader-topbar-controls').hidden = !isReader;
    $('ps-writer-topbar-controls').hidden = !isWriter;
    if (!isReader) {
      closeDockPopovers();
    }
    if (!isReader && !isWriter) {
      setReaderFullscreen(false);
    }
    tabs.forEach((tab, index) => {
      const active = tabViews[index] === view;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      $(tab.getAttribute('aria-controls')).hidden = !active;
      if (active && focus) tab.focus();
    });
    if (isReader) scheduleCanvasResize();
    if (isWriter) writerInstance?.onShow?.();
    if (isEmbedded) {
      try { window.parent.postMessage({ type: 'page-studio:view', view }, '*'); }
      catch { /* 忽略测试或受限环境下的跨域通知 */ }
    }
    const url = new URL(location.href);
    if (view === 'shelf') url.searchParams.delete('view');
    else url.searchParams.set('view', view);
    if (url.href !== location.href) window.history.replaceState(null, '', url);
  }
  // 响应来自外层顶部蓝色导航栏的切换与快捷操作指令
  window.addEventListener('message', event => {
    if (!isEmbedded || event.source !== window.parent) return;
    const data = event.data;
    if (data?.type !== 'page-studio:command') return;
    if (data.command === 'switch-tab' && tabViews.includes(data.view)) {
      showTab(data.view, false);
    } else if (data.command === 'focus-search') {
      if (document.body.classList.contains('ps-view-reader')) {
        if (!$('ps-dock-toc').disabled) {
          $('ps-reader-dock').classList.add('is-open');
          $('ps-dock-toggle').setAttribute('aria-expanded', 'true');
          $('ps-dock-toc').click();
        }
      } else {
        document.querySelector('.ps-shelf-search input')?.focus();
      }
    } else if (data.command === 'open-typography') {
      $('ps-reader-dock').classList.add('is-open');
      $('ps-dock-toggle').setAttribute('aria-expanded', 'true');
      $('ps-dock-typo').click();
    } else if (data.command === 'toggle-fullscreen') {
      setReaderFullscreen(!isReaderFullscreen);
    }
  });
  const initialView = new URLSearchParams(location.search).get('view');
  if (typeof window.createPageStudioWriter === 'function') {
    writerInstance = window.createPageStudioWriter({
      panel: $('ps-panel-writer'),
      topbar: $('ps-writer-topbar-controls'),
      setFullscreen: setReaderFullscreen,
      isFullscreen: () => isReaderFullscreen,
    });
  }
  showTab(tabViews.includes(initialView) ? initialView : 'shelf');
  tabs.forEach((tab, index) => {
    tab.onclick = () => showTab(tabViews[index]);
    tab.onkeydown = event => {
      let destination;
      switch (event.key) {
        case 'ArrowRight': destination = (index + 1) % tabs.length; break;
        case 'ArrowLeft': destination = (index + tabs.length - 1) % tabs.length; break;
        case 'Home': destination = 0; break;
        case 'End': destination = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      showTab(tabViews[destination], true);
    };
  });

  const bookSelect = $('ps-reader-book');
  const status = $('ps-reader-status');
  const surface = $('ps-reader-surface');
  const progressRow = $('ps-reader-progress-row');
  const canvas = $('ps-reader-canvas');
  const toc = $('ps-reader-toc');
  const previous = $('ps-reader-left');
  const next = $('ps-reader-right');
  const progress = $('ps-reading-progress');
  const percent = $('ps-reading-percent');
  let book;
  let rendition;
  let activeReaderKey = '';
  let detachContinuousScroll=()=>{};
  const readerNotes=window.createPageStudioReaderNotes({host:layout,getContext:cfi=>{
    const location=rendition?.currentLocation?.()?.start;
    const section=cfi?book?.spine.get(cfi):location&&book?.spine.get(location.href);
    const href=section?.href||location?.href||'';
    const chapter=[...toc.options].find(o=>o.value&&o.value.split('#')[0]===href)?.textContent.trim()||'当前章节';
    return {cfi:cfi||location?.cfi||'',href,chapter};
  },onJump:async(cfi,note)=>{
    try{if(note.quote&&(await book.getRange(cfi)).toString()!==note.quote)throw Error('原书排版或内容已变化，笔记已保留，请从对应章节查找引用。');await navigate(()=>rendition.display(cfi));}
    catch(error){status.textContent=note.quote?'原书排版或内容已变化，笔记已保留，请从对应章节查找引用。':'暂时无法定位原文，笔记已保留。';status.hidden=false;}
  }});
  const dock = $('ps-reader-dock');
  const dockToggle = $('ps-dock-toggle');
  const dockTocBtn = $('ps-dock-toc');
  const dockTypoBtn = $('ps-dock-typo');
  const dockFlowBtn = $('ps-dock-flow');
  const dockFsBtn = $('ps-dock-fullscreen');
  const dockTocPanel = $('ps-dock-toc-panel');
  const dockTocList = $('ps-dock-toc-list');
  const dockTocSearch = $('ps-dock-toc-search');
  const dockTypoPanel = $('ps-dock-typo-panel');
  // EPUB frames inherit the app CSP. Restore only studio-generated font rules.
  async function loadChapterFonts({document:doc}) {
    const runs = [...doc.querySelectorAll('[style*="font-family:SJ"]')];
    if (!runs.length) return;
    const fonts = new Map();
    try {
      for (const style of doc.querySelectorAll('style')) {
        for (const [,name,data] of style.textContent.matchAll(/@font-face\{font-family:(SJ[a-f0-9]{24});src:url\(data:font\/(?:woff2?|otf|ttf);base64,([a-zA-Z0-9+/=]+)\)\}/g)) {
          if (fonts.has(name)) continue;
          const bytes = Uint8Array.from(atob(data), c=>c.charCodeAt(0));
          fonts.set(name,new doc.defaultView.FontFace(name,bytes));
        }
      }
      await Promise.all([...fonts.values()].map(face=>face.load()));
      for (const face of fonts.values()) doc.fonts.add(face);
      for (const el of runs) {
        const names = el.getAttribute('style').split('font-family:')[1].split(';')[0].split(',');
        if (!names.every(name=>fonts.has(name))) throw Error('缺少章节字体');
        el.style.setProperty('font-family',names.join(', '),'important');
      }
    } catch {
      doc.body.textContent='本章内嵌字体未能加载，请重新打开书籍或重新导出。';
    }
  }
  const fontSizeVal = $('ps-font-size-val');
  const READER_PREFS_KEY = 'ps-reader-prefs:v1';
  const READER_THEMES = {
    light: { bg: '#FFFFFF', ink: '#080F35', border: '#C9C5FF' },
    warm: { bg: '#E8EFFF', ink: '#080F35', border: '#C9C5FF' },
    green: { bg: '#C9C5FF', ink: '#080F35', border: '#0131CD' },
    dark: { bg: '#080F35', ink: '#FFFFFF', border: '#0131CD' }
  };
  function loadReaderPrefs() {
    try { return JSON.parse(localStorage.getItem(READER_PREFS_KEY)) || {}; }
    catch { return {}; }
  }
  const readerPrefs = { fontSize: null, lineHeight: null, theme: 'light', flow: 'paginated', ...loadReaderPrefs() };
  function saveReaderPrefs() {
    try { localStorage.setItem(READER_PREFS_KEY, JSON.stringify(readerPrefs)); }
    catch { /* 浏览器禁用存储时仅当前会话生效 */ }
  }
  // 将排版与主题偏好应用到阅读画布和当前 EPUB 渲染器
  function applyReaderPrefs() {
    const isScrolled = readerPrefs.flow === 'scrolled';
    document.body.classList.toggle('ps-flow-scrolled', isScrolled);
    dockFlowBtn.setAttribute('aria-pressed', String(isScrolled));
    dockFlowBtn.title = isScrolled ? '切换为翻页模式' : '切换为滚动模式';
    dockFlowBtn.setAttribute('aria-label', dockFlowBtn.title);
    const theme = READER_THEMES[readerPrefs.theme] || READER_THEMES.light;
    surface.style.background = theme.bg;
    surface.style.borderColor = theme.border;
    surface.dataset.theme = readerPrefs.theme;
    fontSizeVal.textContent = readerPrefs.fontSize ? `${readerPrefs.fontSize}px` : '默认';
    for (const btn of $('ps-line-height-pills').querySelectorAll('button')) {
      btn.classList.toggle('is-active', String(readerPrefs.lineHeight) === btn.dataset.lh);
    }
    for (const dot of $('ps-theme-dots').querySelectorAll('button')) {
      dot.classList.toggle('is-active', readerPrefs.theme === dot.dataset.theme);
    }
    if (!rendition) return;
    try {
      if (readerPrefs.fontSize) rendition.themes.fontSize(`${readerPrefs.fontSize}px`);
      if (readerPrefs.theme !== 'light' || readerPrefs.lineHeight) {
        const bodyRules = {
          background: `${theme.bg} !important`,
          color: `${theme.ink} !important`
        };
        if (readerPrefs.lineHeight) bodyRules['line-height'] = `${readerPrefs.lineHeight} !important`;
        rendition.themes.register('ps-custom', {
          'html, body': bodyRules,
          'p, li, div': readerPrefs.lineHeight ? { 'line-height': `${readerPrefs.lineHeight} !important` } : {},
          'a': readerPrefs.theme === 'dark' ? { color: '#C9C5FF !important' } : { color: '#0131CD !important' }
        });
        rendition.themes.select('ps-custom');
      }
    } catch { /* 忽略渲染尚未挂载样式表时的主题应用异常 */ }
  }
  applyReaderPrefs();

  // 同步悬浮目录抽屉中的章节列表
  function renderDockToc(filterText = '') {
    const keyword = filterText.trim().toLowerCase();
    const items = [...toc.options].slice(1).filter(opt => !keyword || opt.textContent.toLowerCase().includes(keyword));
    if (!items.length) {
      dockTocList.innerHTML = '<li class="ps-dock-toc-empty">暂无匹配章节</li>';
      return;
    }
    dockTocList.replaceChildren(...items.map(opt => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = opt.textContent;
      btn.dataset.href = opt.value;
      if (toc.value && toc.value === opt.value) btn.classList.add('is-current');
      btn.onclick = () => {
        navigate(() => rendition.display(opt.value));
        closeDockPopovers();
      };
      li.append(btn);
      return li;
    }));
  }

  let busy = false;
  let turning = false;
  let lastWheelEvent = -Infinity;
  let wheelDistance = 0;
  let turnedOnWheel = false;
  let pickerSignature;
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(scheduleCanvasResize).observe(canvas);
  }
  window.addEventListener('resize', scheduleCanvasResize);

  const epubArtifact = job => job?.artifacts?.find(name => /\.epub$/i.test(name));
  const readingKey = identity => 'ps-reader-position:v1:' + identity;
  const shelfIdentity = id => 'shelf:' + id;
  // 渲染「继续阅读」横向精选卡片区域
  function renderContinueReading(byId) {
    const section = $('ps-continue-reading');
    const trackEl = $('ps-continue-track');
    if (!section || !trackEl) return;
    const readable = jobs.filter(epubArtifact).map(job => ({
      job,
      position: savedPosition(readingKey(shelfIdentity(job.id)))
    }));
    if (!readable.length) {
      section.hidden = true;
      trackEl.replaceChildren();
      return;
    }
    const started = readable
      .filter(entry => Boolean(entry.position?.cfi || entry.position?.updatedAt))
      .sort((a, b) => (b.position?.updatedAt || 0) - (a.position?.updatedAt || 0));
    const featured = (started.length ? started : [readable[0]]).slice(0, 3);
    section.hidden = false;
    trackEl.replaceChildren(...featured.map(({ job, position }) => {
      const value = Number.isFinite(position?.percent) ? position.percent : position?.cfi ? null : 0;
      const pctText = value === null ? '—' : `${value}%`;
      const chapterText = position?.chapterTitle || (position?.cfi ? '继续上次阅读位置' : '准备开始阅读');
      const title = job.title || '未命名书籍';
      let binding = 0;
      for (const ch of String(job.id)) binding = (binding * 31 + ch.charCodeAt(0)) % 6;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'ps-continue-card';
      card.dataset.jobId = job.id;
      card.innerHTML = `
        <span class="ps-continue-cover" data-binding="${binding}" aria-hidden="true">
          <span class="ps-continue-imprint">拾卷</span>
          <span class="ps-continue-cover-title"></span>
        </span>
        <span class="ps-continue-body">
          <span class="ps-continue-title"></span>
          <span class="ps-continue-chapter"></span>
          <span class="ps-continue-progress">
            <progress max="100" value="${value ?? 0}"></progress>
            <span>${pctText}</span>
          </span>
        </span>
        <span class="ps-continue-cta">${position?.cfi ? '继续阅读' : '开始阅读'}</span>`;
      card.querySelector('.ps-continue-cover-title').textContent = title;
      card.querySelector('.ps-continue-title').textContent = title;
      card.querySelector('.ps-continue-chapter').textContent = chapterText;
      card.onclick = () => {
        const index = jobs.findIndex(item => item.id === job.id);
        if (index >= 0) $('history-list').querySelectorAll('.history-row')[index]?.querySelector('.history-actions button')?.click();
        readFromShelf(job.id);
      };
      return card;
    }));
  }

  function syncShelfProgress() {
    const byId = new Map(jobs.map(job => [String(job.id), job]));
    for (const card of shelf.querySelectorAll('.ps-shelf-item')) {
      const job = byId.get(card.dataset.jobId);
      const position = savedPosition(readingKey(shelfIdentity(card.dataset.jobId)));
      const value = Number.isFinite(position?.percent) ? position.percent : position?.cfi ? null : 0;
      const bar = card.querySelector('progress');
      const valueLabel = card.querySelector('.ps-shelf-progress span');
      const title = job?.title || '未命名书籍';
      if (bar) {
        bar.setAttribute('aria-label', `${title}的阅读进度`);
        bar.value = value ?? 0;
        if (value === null) bar.setAttribute('aria-valuetext', '继续阅读后更新进度');
        else bar.removeAttribute('aria-valuetext');
      }
      if (valueLabel) valueLabel.textContent = value === null ? '—' : `${value}%`;
    }
    renderContinueReading(byId);
  }
  function syncBookPicker() {
    const readable = jobs.filter(epubArtifact);
    const signature = JSON.stringify(readable.map(job => [job.id, job.title]));
    if (signature !== pickerSignature) {
      pickerSignature = signature;
      const choice = bookSelect.value;
      const prompt = new Option(readable.length ? '选择书籍' : '书架还没有可读的 EPUB', '');
      prompt.disabled = true;
      bookSelect.replaceChildren(prompt, ...readable.map(job => new Option(job.title || '未命名书籍', job.id)));
      bookSelect.value = readable.some(job => job.id === choice) ? choice : '';
    }
    bookSelect.disabled = busy || !readable.length;
    syncShelfProgress();
  }
  const shelfNotes=window.createPageStudioShelfNotes({host:$('ps-panel-shelf'),onOpen:openShelfNote});
  const previousRender = render;
  render = function () {
    previousRender();
    syncBookPicker();
    shelfNotes.sync(jobs.find(job=>job.id===selectedId));
  };
  syncBookPicker();
  shelfNotes.sync(jobs.find(job=>job.id===selectedId));

  function closeBook() {
    detachContinuousScroll();detachContinuousScroll=()=>{};
    readerNotes.closeBook();
    book?.destroy();
    book = undefined;
    rendition = undefined;
    activeReaderKey = '';
    canvas.replaceChildren();
    canvas.removeAttribute('aria-busy');
    surface.hidden = true;
    progressRow.hidden = true;
    toc.hidden = true;
    dockTocBtn.disabled = true;
    dockTocList.replaceChildren();
    closeDockPopovers();
  }

  // 根据当前阅读模式（翻页/滚动）挂载 EPUB 渲染器并绑定事件
  async function mountRendition(readerKey, target) {
    detachContinuousScroll();detachContinuousScroll=()=>{};
    if (rendition) {
      try { rendition.destroy(); } catch { /* 忽略旧渲染器清理异常 */ }
      rendition = undefined;
    }
    canvas.replaceChildren();
    canvas.setAttribute('aria-busy','true');
    const flowMode = readerPrefs.flow === 'scrolled' ? 'scrolled' : 'paginated';
    lastCanvasSize = `${canvas.clientWidth}x${canvas.clientHeight}`;
    // Continuous manager preloads adjacent sections, compensates prepend height,
    // and trims distant views. It preserves one scroll surface across chapters.
    rendition = book.renderTo(canvas, { width: '100%', height: '100%', flow: flowMode, manager: flowMode==='scrolled'?'continuous':'default', offset:Math.max(600,canvas.clientHeight), spread: 'none', allowScriptedContent: false });
    readerNotes.bind(rendition,book);
    rendition.hooks.content.register(loadChapterFonts);
    rendition.hooks.content.register(contents => {
      // 隐藏章节 iframe 内部滚动条并禁止横向溢出
      const doc = contents.document;
      if (doc?.documentElement) {
        doc.documentElement.style.setProperty('overflow-x', 'hidden', 'important');
        doc.documentElement.style.setProperty('scrollbar-width', 'none', 'important');
      }
      if (doc?.body) {
        // epub.js lays later columns outside the one-page body in a wide iframe.
        if (flowMode === 'scrolled') {
          doc.body.style.setProperty('overflow-x', 'hidden', 'important');
        } else {
          // Reformatting resets inline overflow-y to hidden, making overflow-x
          // compute to auto. Keep both axes visible across resize and font changes.
          const sheet = new doc.defaultView.CSSStyleSheet();
          sheet.replaceSync('body { overflow: visible !important; }');
          doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
        }
        doc.body.style.setProperty('scrollbar-width', 'none', 'important');
      }
      try {
        contents.addStylesheetRules({
          'html': { 'overflow-x': 'hidden !important', 'scrollbar-width': 'none !important' },
          'html::-webkit-scrollbar, body::-webkit-scrollbar': { display: 'none !important', width: '0 !important', height: '0 !important' },
          'img, svg, table, pre': { 'max-width': '100% !important' }
        });
      } catch { /* 忽略不支持规则注入时的异常 */ }
      doc.addEventListener('keydown', handleReaderKey);
      if (flowMode !== 'scrolled') doc.addEventListener('wheel', handleWheel, { passive: false });
    });
    const firstIndex = book.spine.first()?.index ?? 0;
    const sectionCount = (book.spine.last()?.index ?? firstIndex) - firstIndex + 1;
    let lastSavedShelfPercent = -1;
    let lastSavedShelfHref = '';
    let shelfSyncTimer = 0;
    rendition.on('relocated', location => {
      const start = location.start;
      if (!start || !canvas.clientWidth) return;
      previous.disabled = location.atStart;
      next.disabled = location.atEnd;
      const chapter = [...toc.options].filter(option => option.value.split('#')[0] === start.href);
      toc.value = chapter.length === 1 ? chapter[0].value : '';
      for (const item of dockTocList.querySelectorAll('button')) {
        item.classList.toggle('is-current', Boolean(toc.value && item.dataset.href === toc.value));
      }
      for(const section of canvas.querySelectorAll('iframe'))section.title='电子书正文';
      const { page, total } = start.displayed;
      const sectionProgress = (page - 1) / Math.max(total, 1);
      const estimated = Math.floor(100 * (start.index - firstIndex + sectionProgress) / sectionCount);
      const currentPercent = location.atEnd ? 100 : Math.max(0, Math.min(99, estimated));
      updateProgress(currentPercent);
      if (start.cfi && readerKey) {
        const chapterTitle = (chapter[0]?.textContent || '').trim();
        try { localStorage.setItem(readerKey, JSON.stringify({ cfi: start.cfi, href: start.href, percent: currentPercent, chapterTitle, updatedAt: Date.now() })); }
        catch { /* 浏览器禁用存储时仅保持会话阅读 */ }
        // 仅当百分比或章节发生变化时节流同步书架进度，避免滚动时频繁重绘书架 DOM
        if (currentPercent !== lastSavedShelfPercent || start.href !== lastSavedShelfHref) {
          lastSavedShelfPercent = currentPercent;
          lastSavedShelfHref = start.href;
          clearTimeout(shelfSyncTimer);
          shelfSyncTimer = setTimeout(syncShelfProgress, 350);
        }
      }
    });
    await rendition.display(target || undefined);
    if(flowMode==='scrolled')detachContinuousScroll=window.installPageStudioContinuousScroll(rendition);
    applyReaderPrefs();
    scheduleCanvasResize();
    canvas.removeAttribute('aria-busy');
  }

  function addChapters(items, depth = 0) {
    for (const item of items) {
      toc.add(new Option(`${'　'.repeat(depth)}${item.label.trim()}`, item.href));
      if (item.subitems?.length) addChapters(item.subitems, depth + 1);
    }
  }

  function savedPosition(key) {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  }

  function updateProgress(value) {
    progress.value = value;
    percent.textContent = `${value}%`;
  }

  async function openBook(getBytes, identity) {
    if (busy) return;
    busy = true;
    syncBookPicker();
    closeBook();
    status.textContent = '正在打开 EPUB…';
    status.hidden = false;
    try {
      const bytes = await getBytes();
      if (!window.ePub) throw new Error('阅读引擎加载失败，请刷新页面。');
      const readerKey = readingKey(identity);
      const position = savedPosition(readerKey);
      book = window.ePub({ replacements: 'base64' });
      await book.open(bytes, 'binary');
      const navigation = await book.loaded.navigation;
      toc.replaceChildren(new Option('章节目录', ''));
      addChapters(navigation.toc);
      toc.disabled = toc.options.length < 2;
      dockTocBtn.disabled = toc.options.length < 2;
      dockTocSearch.value = '';
      renderDockToc();
      updateProgress(0);
      toc.hidden = false;
      progressRow.hidden = false;
      status.hidden = true;
      surface.hidden = false;
      previous.disabled = true;
      next.disabled = true;
      activeReaderKey = readerKey;
      await readerNotes.openBook(identity,jobs.find(j=>shelfIdentity(j.id)===identity)?.title||'我的电子书');
      const chapter = position?.href && book.spine.get(position.href);
      const savedCfi = typeof position?.cfi === 'string' && position.cfi.startsWith('epubcfi(') && position.cfi;
      const target = chapter && savedCfi && book.spine.get(savedCfi) === chapter ? savedCfi : chapter?.href;
      await mountRendition(readerKey, target);
    } catch (error) {
      closeBook();
      bookSelect.value = '';
      status.textContent = `无法打开 EPUB。 ${error.message || '请检查文件是否完整。'}`;
      status.hidden = false;
    } finally {
      busy = false;
      syncBookPicker();
    }
  }

  function openShelfBook(job) {
    const artifact = epubArtifact(job);
    if (!artifact) return;
    return openBook(async () => {
      const response = await fetch(`/studio-app/download/${encodeURIComponent(job.id)}/${encodeURIComponent(artifact)}`,{cache:'no-store'});
      if (!response.ok) throw new Error('书籍文件读取失败，请在抓取列表重新导出。');
      return response.arrayBuffer();
    }, shelfIdentity(job.id));
  }

  async function openShelfNote(job,note,edit=false){
    if(busy)throw Error('正在打开书籍，请稍候重试。');
    if(!epubArtifact(job))throw Error('这本书尚未生成 EPUB，已保存笔记保留，生成后即可定位。');
    showTab('reader',true);bookSelect.value=job.id;await openShelfBook(job);
    if(!book||activeReaderKey!==readingKey(shelfIdentity(job.id)))throw Error('书籍尚未打开，请稍后重试。');
    if(note){
      if(!edit&&note.quote&&note.cfi){try{if((await book.getRange(note.cfi)).toString()!==note.quote)throw Error('changed');}catch{throw Error('原书内容或排版已变化，笔记已保留，请从对应章节查找引用。');}}
      const target=note.cfi||note.href;
      if(target){try{await rendition.display(target);}catch(error){if(!edit)throw Error('暂时无法定位原文，笔记已保留。');}}
      if(edit)readerNotes.edit(note);
    }
  }
  function readFromShelf(id) {
    showTab('reader', true);
    bookSelect.value = id;
    openShelfBook(jobs.find(job => job.id === id));
  }
  document.addEventListener('ps-read-book', event => {
    const id = event.detail?.id;
    if (id && !busy) readFromShelf(id);
  });
  document.addEventListener('ps-open-capture', () => {
    showTab('capture', true);
  });
  bookSelect.onchange = () => openShelfBook(jobs.find(job => job.id === bookSelect.value));
  async function navigate(action) {
    if (!rendition || busy || turning) return;
    turning = true;
    canvas.setAttribute('aria-busy','true');
    // 切换章节/翻页前清理连续滚动管理器残留的异步定时器，防止旧视图 trim/scrolled 回跳位置
    const mgr = rendition.manager;
    if (mgr) {
      clearTimeout(mgr.trimTimeout);
      clearTimeout(mgr.afterScrolled);
      clearTimeout(mgr.scrollTimeout);
      mgr.ignore = false;
    }
    try { await action(); }
    catch {
      status.textContent = '这一页暂时无法打开，请尝试从目录切换章节。';
      status.hidden = false;
      return;
    } finally {
      turning = false;
      canvas.removeAttribute('aria-busy');
    }
    status.hidden = true;
  }
  function turnPage(direction) {
    if ((direction < 0 ? previous : next).disabled) return;
    if (readerPrefs.flow === 'scrolled') {
      const container = rendition?.manager?.container;
      if (container) {
        const step = Math.max(240, Math.round(container.clientHeight * 0.85));
        container.scrollBy({ top: direction * step, behavior: 'smooth' });
        return;
      }
    }
    navigate(() => direction < 0 ? rendition.prev() : rendition.next());
  }
  function handleWheel(event) {
    if (readerPrefs.flow === 'scrolled') return;
    if (event.ctrlKey || event.metaKey || !event.deltaY) return;
    event.preventDefault();
    const now = performance.now();
    if (now - lastWheelEvent > 160 || Math.sign(event.deltaY) !== Math.sign(wheelDistance)) {
      wheelDistance = 0;
      turnedOnWheel = false;
    }
    lastWheelEvent = now;
    wheelDistance += event.deltaY * (event.deltaMode === 0 ? 1 : 24);
    if (turnedOnWheel || Math.abs(wheelDistance) < 24) return;
    turnedOnWheel = true;
    turnPage(Math.sign(wheelDistance));
  }
  function handleReaderKey(event) {
    if(readerNotes.isEditing()||event.shiftKey||event.target?.closest?.('input,textarea,select,button,[contenteditable="true"]'))return;
    if (event.key === 'Escape') {
      if (!dockTocPanel.hidden || !dockTypoPanel.hidden) { closeDockPopovers(); return; }
      if (isReaderFullscreen) { setReaderFullscreen(false); return; }
    }
    if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    turnPage(event.key === 'ArrowLeft' ? -1 : 1);
  }
  function syncWheelListener() {
    surface.removeEventListener('wheel', handleWheel);
    if (readerPrefs.flow !== 'scrolled') {
      surface.addEventListener('wheel', handleWheel, { passive: false });
    }
  }
  syncWheelListener();
  surface.addEventListener('keydown', handleReaderKey);
  document.addEventListener('keydown', event => {
    if (readerNotes.isEditing() || event.key !== 'Escape') return;
    if (!dockTocPanel.hidden || !dockTypoPanel.hidden) closeDockPopovers();
    else if (isReaderFullscreen) setReaderFullscreen(false);
  });
  document.addEventListener('click', event => {
    if (!dock.contains(event.target)) closeDockPopovers();
  });
  // 右侧悬浮工具栏交互：展开/收起、目录、排版、阅读全屏
  dockToggle.onclick = () => {
    const expanded = !dock.classList.contains('is-open');
    dock.classList.toggle('is-open', expanded);
    dockToggle.setAttribute('aria-expanded', String(expanded));
    dockToggle.title = expanded ? '收起阅读工具' : '展开阅读工具';
    dockToggle.setAttribute('aria-label', dockToggle.title);
    if (!expanded) closeDockPopovers();
  };
  dockTocBtn.onclick = () => {
    const show = dockTocPanel.hidden;
    closeDockPopovers();
    dockTocPanel.hidden = !show;
    dockTocBtn.setAttribute('aria-expanded', String(show));
    if (show) {
      renderDockToc(dockTocSearch.value);
      dockTocSearch.focus();
    }
  };
  dockTocSearch.oninput = () => renderDockToc(dockTocSearch.value);
  dockTypoBtn.onclick = () => {
    const show = dockTypoPanel.hidden;
    closeDockPopovers();
    dockTypoPanel.hidden = !show;
    dockTypoBtn.setAttribute('aria-expanded', String(show));
  };
  $('ps-font-dec').onclick = () => {
    const current = readerPrefs.fontSize || 16;
    readerPrefs.fontSize = Math.max(14, current - 2);
    saveReaderPrefs();
    applyReaderPrefs();
  };
  $('ps-font-inc').onclick = () => {
    const current = readerPrefs.fontSize || 16;
    readerPrefs.fontSize = Math.min(28, current + 2);
    saveReaderPrefs();
    applyReaderPrefs();
  };
  $('ps-line-height-pills').addEventListener('click', event => {
    const btn = event.target.closest('button[data-lh]');
    if (!btn) return;
    const val = Number(btn.dataset.lh);
    readerPrefs.lineHeight = readerPrefs.lineHeight === val ? null : val;
    saveReaderPrefs();
    applyReaderPrefs();
  });
  $('ps-theme-dots').addEventListener('click', event => {
    const btn = event.target.closest('button[data-theme]');
    if (!btn) return;
    readerPrefs.theme = btn.dataset.theme;
    saveReaderPrefs();
    applyReaderPrefs();
  });
  dockFlowBtn.onclick = async () => {
    readerPrefs.flow = readerPrefs.flow === 'scrolled' ? 'paginated' : 'scrolled';
    saveReaderPrefs();
    applyReaderPrefs();
    syncWheelListener();
    if (!book || !rendition || busy) return;
    const currentCfi = rendition.currentLocation?.()?.start?.cfi;
    busy = true;
    try { await mountRendition(activeReaderKey, currentCfi); }
    finally { busy = false; }
  };
  dockFsBtn.onclick = () => {
    closeDockPopovers();
    setReaderFullscreen(!isReaderFullscreen);
  };
  toc.onchange = () => { if (toc.value) navigate(() => rendition.display(toc.value)); };
  previous.onclick = () => turnPage(-1);
  next.onclick = () => turnPage(1);
})();
