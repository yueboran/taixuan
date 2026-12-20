(() => {
  'use strict';

  const WRITER_PREFS_KEY = 'ps-writer-prefs:v1';
  const WRITER_ACTIVE_KEY = 'ps-writer-active:v1';
  const WRITER_THEMES = {
    light: { bg: '#FFFFFF', ink: '#080F35', border: '#C9C5FF' },
    warm: { bg: '#E8EFFF', ink: '#080F35', border: '#C9C5FF' },
    green: { bg: '#EEF5ED', ink: '#1B3B2B', border: '#B7D4B4' },
    dark: { bg: '#080F35', ink: '#FFFFFF', border: '#0131CD' },
  };

  function getStudioToken() {
    return document.querySelector('meta[name="studio-token"]')?.content || '';
  }

  async function requestWriter(method, query = '', body = null) {
    const headers = { 'X-Studio-Token': getStudioToken() };
    const options = { method, headers };
    if (body !== null) {
      headers['Content-Type'] = 'application/json; charset=utf-8';
      options.body = JSON.stringify(body);
    }
    const res = await fetch(`/studio-app/api/writer${query}`, options);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || '写作服务请求失败。');
    return data;
  }

  function countWords(text) {
    if (!text) return 0;
    return text.replace(/\s+/g, '').length;
  }

  function loadJsonStorage(key, fallback) {
    try {
      return { ...fallback, ...(JSON.parse(localStorage.getItem(key)) || {}) };
    } catch {
      return { ...fallback };
    }
  }

  function saveJsonStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // 忽略受限环境下的本地存储异常
    }
  }

  /**
   * 初始化拾卷写作工作台
   */
  window.createPageStudioWriter = function createPageStudioWriter({ panel, topbar, setFullscreen, isFullscreen }) {
    if (!panel || !topbar) return null;

    // 1. 渲染顶部控制栏（与阅读器顶栏对齐）
    topbar.innerHTML = `
      <select id="ps-writer-book" aria-label="选择写作作品"></select>
      <button type="button" id="ps-writer-new-book" class="ps-writer-top-btn is-primary">＋ 新建作品</button>
      <button type="button" id="ps-writer-rename-book" class="ps-writer-top-btn" title="重命名当前作品" hidden>重命名</button>
      <button type="button" id="ps-writer-delete-book" class="ps-writer-top-btn is-danger" title="删除当前作品" hidden>删除</button>
      <select id="ps-writer-toc" aria-label="选择章节" hidden></select>
      <button type="button" id="ps-writer-new-chapter" class="ps-writer-top-btn" hidden>＋ 新建章节</button>
      <div class="ps-writer-meta" id="ps-writer-meta" hidden>
        <span class="ps-writer-word-stat" id="ps-writer-word-stat">本章 0 字 · 全书 0 字</span>
        <span class="ps-writer-save-badge" id="ps-writer-save-badge">已保存</span>
        <button type="button" id="ps-writer-export" class="ps-writer-top-btn" title="导出整部作品为 TXT">导出</button>
      </div>
    `;

    // 2. 渲染写作面板主体
    panel.innerHTML = `
      <div class="ps-reader-status ps-writer-empty" id="ps-writer-empty">
        <p id="ps-writer-empty-text">还没有写作作品，新建一部作品开始按章创作吧。</p>
        <button type="button" id="ps-writer-empty-create" class="ps-writer-top-btn is-primary">＋ 新建第一部作品</button>
      </div>
      <div class="ps-writer-surface" id="ps-writer-surface" hidden>
        <aside class="ps-writer-sidebar" id="ps-writer-sidebar" aria-label="章节管理">
          <div class="ps-writer-sidebar-head">
            <div class="ps-writer-sidebar-title-row">
              <strong>章节列表</strong>
              <span id="ps-writer-chapter-total">0 章</span>
            </div>
            <input type="search" id="ps-writer-chapter-search" class="ps-writer-sidebar-search" placeholder="搜索章节标题…" aria-label="搜索章节标题">
          </div>
          <ul class="ps-writer-chapter-list" id="ps-writer-chapter-list"></ul>
          <div class="ps-writer-sidebar-foot">
            <button type="button" id="ps-writer-sidebar-new" class="ps-writer-top-btn is-primary">＋ 新建章节</button>
          </div>
        </aside>
        <div class="ps-writer-editor-wrap" id="ps-writer-editor-wrap">
          <div class="ps-writer-editor-bar">
            <div class="ps-writer-editor-bar-left">
              <button type="button" id="ps-writer-toggle-sidebar" class="ps-writer-top-btn" title="收起或展开章节列表">章节目录</button>
              <span class="ps-writer-chapter-badge" id="ps-writer-chapter-badge">第 1 章</span>
            </div>
            <div class="ps-writer-editor-bar-right">
              <button type="button" id="ps-writer-save-now" class="ps-writer-top-btn" title="立即保存 (Ctrl+S)">保存</button>
            </div>
          </div>
          <div class="ps-writer-paper" id="ps-writer-paper">
            <input type="text" id="ps-writer-chapter-title" class="ps-writer-title-input" maxlength="120" placeholder="请输入章节标题…" aria-label="章节标题">
            <textarea id="ps-writer-textarea" class="ps-writer-textarea" placeholder="从这里开始写下这一章的内容…" aria-label="章节正文"></textarea>
          </div>
          <div class="ps-writer-footer">
            <div class="ps-writer-footer-nav">
              <button type="button" id="ps-writer-prev-chapter" class="ps-writer-top-btn">← 上一章</button>
              <button type="button" id="ps-writer-next-chapter" class="ps-writer-top-btn">下一章 →</button>
            </div>
            <span id="ps-writer-footer-stat">本章 0 字</span>
          </div>
        </div>
      </div>
      <!-- 右侧悬浮工具栏（布局与阅读器一致） -->
      <aside class="ps-writer-dock" id="ps-writer-dock" aria-label="写作快捷工具">
        <div class="ps-dock-actions">
          <button type="button" class="ps-dock-btn" id="ps-writer-dock-sidebar" title="章节管理" aria-label="章节管理">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
          </button>
          <button type="button" class="ps-dock-btn" id="ps-writer-dock-typo" title="字体与排版" aria-label="字体与排版" aria-expanded="false">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16"/><path d="m6 16 6-12 6 12"/><path d="M8 12h8"/></svg>
          </button>
          <button type="button" class="ps-dock-btn" id="ps-writer-dock-fs" title="全屏写作" aria-label="全屏写作" aria-pressed="false">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
          </button>
        </div>
        <button type="button" class="ps-dock-btn ps-dock-toggle" id="ps-writer-dock-toggle" title="展开写作工具" aria-label="展开写作工具" aria-expanded="false">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <div class="ps-dock-popover ps-dock-typo-popover" id="ps-writer-typo-panel" hidden>
          <div class="ps-dock-popover-head"><span>写作排版设置</span></div>
          <div class="ps-typo-section">
            <span class="ps-typo-label">字体大小</span>
            <div class="ps-typo-stepper">
              <button type="button" id="ps-writer-font-dec" aria-label="减小字体">A-</button>
              <span id="ps-writer-font-val">17px</span>
              <button type="button" id="ps-writer-font-inc" aria-label="增大字体">A+</button>
            </div>
          </div>
          <div class="ps-typo-section">
            <span class="ps-typo-label">行间距</span>
            <div class="ps-typo-pills" id="ps-writer-lh-pills">
              <button type="button" data-lh="1.6">紧凑</button>
              <button type="button" data-lh="1.85">标准</button>
              <button type="button" data-lh="2.2">宽松</button>
            </div>
          </div>
          <div class="ps-typo-section">
            <span class="ps-typo-label">纸张主题</span>
            <div class="ps-theme-dots" id="ps-writer-theme-dots">
              <button type="button" data-theme="light" title="简约白" aria-label="简约白"></button>
              <button type="button" data-theme="warm" title="暖纸黄" aria-label="暖纸黄"></button>
              <button type="button" data-theme="green" title="护眼绿" aria-label="护眼绿"></button>
              <button type="button" data-theme="dark" title="夜间黑" aria-label="夜间黑"></button>
            </div>
          </div>
        </div>
      </aside>
      <!-- 轻量模态弹窗 -->
      <div class="ps-writer-modal-backdrop" id="ps-writer-modal-backdrop" hidden>
        <form class="ps-writer-modal" id="ps-writer-modal-form">
          <h3 id="ps-writer-modal-title"></h3>
          <p id="ps-writer-modal-desc" hidden></p>
          <div class="ps-writer-modal-field" id="ps-writer-modal-field">
            <label for="ps-writer-modal-input" id="ps-writer-modal-label"></label>
            <input type="text" id="ps-writer-modal-input" maxlength="120" autocomplete="off">
          </div>
          <p class="ps-writer-modal-error" id="ps-writer-modal-error" hidden></p>
          <div class="ps-writer-modal-actions">
            <button type="button" id="ps-writer-modal-cancel" class="ps-writer-top-btn">取消</button>
            <button type="submit" id="ps-writer-modal-confirm" class="ps-writer-top-btn is-primary">确定</button>
          </div>
        </form>
      </div>
    `;

    // 元素引用
    const bookSelect = topbar.querySelector('#ps-writer-book');
    const newBookBtn = topbar.querySelector('#ps-writer-new-book');
    const renameBookBtn = topbar.querySelector('#ps-writer-rename-book');
    const deleteBookBtn = topbar.querySelector('#ps-writer-delete-book');
    const tocSelect = topbar.querySelector('#ps-writer-toc');
    const newChapterBtn = topbar.querySelector('#ps-writer-new-chapter');
    const metaBox = topbar.querySelector('#ps-writer-meta');
    const wordStatEl = topbar.querySelector('#ps-writer-word-stat');
    const saveBadgeEl = topbar.querySelector('#ps-writer-save-badge');
    const exportBtn = topbar.querySelector('#ps-writer-export');

    const emptyBox = panel.querySelector('#ps-writer-empty');
    const emptyCreateBtn = panel.querySelector('#ps-writer-empty-create');
    const surface = panel.querySelector('#ps-writer-surface');
    const chapterTotalEl = panel.querySelector('#ps-writer-chapter-total');
    const chapterSearchInput = panel.querySelector('#ps-writer-chapter-search');
    const chapterListEl = panel.querySelector('#ps-writer-chapter-list');
    const sidebarNewBtn = panel.querySelector('#ps-writer-sidebar-new');
    const toggleSidebarBtn = panel.querySelector('#ps-writer-toggle-sidebar');
    const chapterBadgeEl = panel.querySelector('#ps-writer-chapter-badge');
    const saveNowBtn = panel.querySelector('#ps-writer-save-now');
    const titleInput = panel.querySelector('#ps-writer-chapter-title');
    const textarea = panel.querySelector('#ps-writer-textarea');
    const prevBtn = panel.querySelector('#ps-writer-prev-chapter');
    const nextBtn = panel.querySelector('#ps-writer-next-chapter');
    const footerStatEl = panel.querySelector('#ps-writer-footer-stat');

    const dock = panel.querySelector('#ps-writer-dock');
    const dockToggle = panel.querySelector('#ps-writer-dock-toggle');
    const dockSidebarBtn = panel.querySelector('#ps-writer-dock-sidebar');
    const dockTypoBtn = panel.querySelector('#ps-writer-dock-typo');
    const dockFsBtn = panel.querySelector('#ps-writer-dock-fs');
    const typoPanel = panel.querySelector('#ps-writer-typo-panel');
    const fontValEl = panel.querySelector('#ps-writer-font-val');

    const modalBackdrop = panel.querySelector('#ps-writer-modal-backdrop');
    const modalForm = panel.querySelector('#ps-writer-modal-form');
    const modalTitle = panel.querySelector('#ps-writer-modal-title');
    const modalDesc = panel.querySelector('#ps-writer-modal-desc');
    const modalField = panel.querySelector('#ps-writer-modal-field');
    const modalLabel = panel.querySelector('#ps-writer-modal-label');
    const modalInput = panel.querySelector('#ps-writer-modal-input');
    const modalError = panel.querySelector('#ps-writer-modal-error');
    const modalCancel = panel.querySelector('#ps-writer-modal-cancel');
    const modalConfirm = panel.querySelector('#ps-writer-modal-confirm');

    // 状态变量
    const prefs = loadJsonStorage(WRITER_PREFS_KEY, {
      fontSize: 17,
      lineHeight: 1.85,
      theme: 'light',
      sidebarCollapsed: false,
    });
    const activeState = loadJsonStorage(WRITER_ACTIVE_KEY, { bookId: '', chapterId: '' });

    let books = [];
    let currentBook = null;
    let currentChapterId = '';
    let isDirty = false;
    let savingPromise = null;
    let saveTimer = 0;
    let loadedOnce = false;
    let modalHandler = null;

    function applyPrefs() {
      const theme = WRITER_THEMES[prefs.theme] || WRITER_THEMES.light;
      surface.style.setProperty('--writer-bg', theme.bg);
      surface.style.setProperty('--writer-ink', theme.ink);
      surface.style.borderColor = theme.border;
      surface.dataset.theme = prefs.theme;
      surface.style.setProperty('--writer-font-size', `${prefs.fontSize}px`);
      surface.style.setProperty('--writer-line-height', String(prefs.lineHeight));
      surface.classList.toggle('is-sidebar-collapsed', Boolean(prefs.sidebarCollapsed));

      fontValEl.textContent = `${prefs.fontSize}px`;
      for (const btn of panel.querySelectorAll('#ps-writer-lh-pills button')) {
        btn.classList.toggle('is-active', Number(btn.dataset.lh) === Number(prefs.lineHeight));
      }
      for (const dot of panel.querySelectorAll('#ps-writer-theme-dots button')) {
        dot.classList.toggle('is-active', dot.dataset.theme === prefs.theme);
      }
    }

    function setSaveStatus(mode, text) {
      saveBadgeEl.classList.remove('is-dirty', 'is-error');
      if (mode === 'dirty') saveBadgeEl.classList.add('is-dirty');
      if (mode === 'error') saveBadgeEl.classList.add('is-error');
      saveBadgeEl.textContent = text;
    }

    function getCurrentChapter() {
      if (!currentBook || !Array.isArray(currentBook.chapters)) return null;
      return currentBook.chapters.find((ch) => ch.id === currentChapterId) || currentBook.chapters[0] || null;
    }

    function updateWordStats() {
      if (!currentBook) return;
      const chapter = getCurrentChapter();
      const chapterWords = chapter ? countWords(textarea.value) : 0;
      const totalWords = currentBook.chapters.reduce((sum, ch) => {
        if (chapter && ch.id === chapter.id) return sum + chapterWords;
        return sum + (ch.wordCount || countWords(ch.content));
      }, 0);
      wordStatEl.textContent = `本章 ${chapterWords.toLocaleString()} 字 · 全书 ${totalWords.toLocaleString()} 字`;
      footerStatEl.textContent = `本章 ${chapterWords.toLocaleString()} 字`;
    }

    function renderBookSelect() {
      if (!books.length) {
        bookSelect.innerHTML = '<option value="">暂无作品</option>';
        bookSelect.disabled = true;
        return;
      }
      bookSelect.disabled = false;
      bookSelect.replaceChildren(
        ...books.map((item) => {
          const opt = document.createElement('option');
          opt.value = item.id;
          opt.textContent = `${item.title} (${item.chapterCount}章)`;
          return opt;
        })
      );
      if (currentBook) bookSelect.value = currentBook.id;
    }

    function renderChaptersUI() {
      const hasBook = Boolean(currentBook);
      renameBookBtn.hidden = !hasBook;
      deleteBookBtn.hidden = !hasBook;
      tocSelect.hidden = !hasBook;
      newChapterBtn.hidden = !hasBook;
      metaBox.hidden = !hasBook;
      emptyBox.hidden = hasBook;
      surface.hidden = !hasBook;

      if (!hasBook) return;

      const chapters = currentBook.chapters || [];
      chapterTotalEl.textContent = `${chapters.length} 章`;

      // 更新顶部章节下拉框
      tocSelect.replaceChildren(
        ...chapters.map((ch) => {
          const opt = document.createElement('option');
          opt.value = ch.id;
          opt.textContent = `${ch.number}. ${ch.title}`;
          return opt;
        })
      );

      const activeChapter = getCurrentChapter();
      if (activeChapter) {
        currentChapterId = activeChapter.id;
        tocSelect.value = activeChapter.id;
      }

      // 渲染左侧章节管理列表
      const keyword = chapterSearchInput.value.trim().toLowerCase();
      const filtered = chapters.filter((ch) => !keyword || ch.title.toLowerCase().includes(keyword));
      if (!filtered.length) {
        chapterListEl.innerHTML = '<li class="ps-dock-toc-empty">暂无匹配章节</li>';
      } else {
        chapterListEl.replaceChildren(
          ...filtered.map((ch) => {
            const li = document.createElement('li');
            li.className = `ps-writer-chapter-item${ch.id === currentChapterId ? ' is-active' : ''}`;
            li.dataset.chapterId = ch.id;

            const main = document.createElement('div');
            main.className = 'ps-writer-chapter-main';
            const nameEl = document.createElement('span');
            nameEl.className = 'ps-writer-chapter-name';
            nameEl.textContent = `${ch.number}. ${ch.title}`;
            const subEl = document.createElement('span');
            subEl.className = 'ps-writer-chapter-sub';
            subEl.textContent = `${(ch.wordCount || 0).toLocaleString()} 字`;
            main.append(nameEl, subEl);

            const actions = document.createElement('div');
            actions.className = 'ps-writer-chapter-actions';

            const upBtn = document.createElement('button');
            upBtn.type = 'button';
            upBtn.className = 'ps-writer-ch-act';
            upBtn.title = '上移一章';
            upBtn.textContent = '↑';
            upBtn.disabled = ch.number <= 1;
            upBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              void reorderChapter(ch.id, 'up');
            });

            const downBtn = document.createElement('button');
            downBtn.type = 'button';
            downBtn.className = 'ps-writer-ch-act';
            downBtn.title = '下移一章';
            downBtn.textContent = '↓';
            downBtn.disabled = ch.number >= chapters.length;
            downBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              void reorderChapter(ch.id, 'down');
            });

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'ps-writer-ch-act';
            delBtn.title = '删除章节';
            delBtn.textContent = '×';
            delBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              confirmDeleteChapter(ch);
            });

            actions.append(upBtn, downBtn, delBtn);
            li.append(main, actions);
            li.addEventListener('click', () => {
              void selectChapter(ch.id);
            });
            return li;
          })
        );
      }

      // 更新编辑器区
      if (activeChapter) {
        chapterBadgeEl.textContent = `第 ${activeChapter.number} 章`;
        titleInput.disabled = false;
        textarea.disabled = false;
        if (!isDirty) {
          if (titleInput.value !== activeChapter.title) titleInput.value = activeChapter.title;
          if (textarea.value !== activeChapter.content) textarea.value = activeChapter.content;
        }
        const idx = chapters.findIndex((c) => c.id === activeChapter.id);
        prevBtn.disabled = idx <= 0;
        nextBtn.disabled = idx < 0 || idx >= chapters.length - 1;
      } else {
        chapterBadgeEl.textContent = '暂无章节';
        titleInput.value = '';
        textarea.value = '';
        titleInput.disabled = true;
        textarea.disabled = true;
        prevBtn.disabled = true;
        nextBtn.disabled = true;
      }

      updateWordStats();
      saveJsonStorage(WRITER_ACTIVE_KEY, { bookId: currentBook.id, chapterId: currentChapterId });
    }

    async function flushSave() {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = 0;
      }
      if (savingPromise) {
        await savingPromise;
      }
      if (!isDirty || !currentBook || !currentChapterId) return;
      const chapter = getCurrentChapter();
      if (!chapter) return;

      const nextTitle = titleInput.value.trim() || `第 ${chapter.number} 章`;
      const nextContent = textarea.value;
      const targetBookId = currentBook.id;
      const targetChapterId = currentChapterId;

      setSaveStatus('dirty', '保存中…');
      savingPromise = (async () => {
        try {
          isDirty = false;
          const res = await requestWriter('POST', '', {
            action: 'update-chapter',
            bookId: targetBookId,
            chapterId: targetChapterId,
            title: nextTitle,
            content: nextContent,
          });
          if (currentBook && currentBook.id === targetBookId) {
            currentBook = res.book;
            const summary = res.summary;
            const bookIdx = books.findIndex((b) => b.id === summary.id);
            if (bookIdx >= 0) books[bookIdx] = summary;
            if (!isDirty) {
              setSaveStatus('saved', '已保存');
            }
            renderBookSelect();
            renderChaptersUI();
          }
        } catch (error) {
          isDirty = true;
          setSaveStatus('error', '保存失败');
        } finally {
          savingPromise = null;
        }
      })();
      await savingPromise;
    }

    function scheduleAutoSave() {
      isDirty = true;
      setSaveStatus('dirty', '未保存…');
      updateWordStats();
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        void flushSave();
      }, 650);
    }

    async function loadBook(bookId, preferChapterId = '') {
      await flushSave();
      const res = await requestWriter('GET', `?bookId=${encodeURIComponent(bookId)}`);
      currentBook = res.book;
      isDirty = false;
      const chapters = currentBook.chapters || [];
      const found = preferChapterId && chapters.some((c) => c.id === preferChapterId);
      currentChapterId = found ? preferChapterId : chapters[0]?.id || '';
      setSaveStatus('saved', '已保存');
      renderBookSelect();
      renderChaptersUI();
    }

    async function refreshBooks(preferBookId = '', preferChapterId = '') {
      const res = await requestWriter('GET');
      books = res.books || [];
      if (!books.length) {
        currentBook = null;
        currentChapterId = '';
        renderBookSelect();
        renderChaptersUI();
        return;
      }
      const targetId =
        preferBookId && books.some((b) => b.id === preferBookId)
          ? preferBookId
          : activeState.bookId && books.some((b) => b.id === activeState.bookId)
          ? activeState.bookId
          : books[0].id;
      const targetCh = preferChapterId || (targetId === activeState.bookId ? activeState.chapterId : '');
      await loadBook(targetId, targetCh);
    }

    async function selectChapter(chapterId) {
      if (chapterId === currentChapterId) return;
      await flushSave();
      currentChapterId = chapterId;
      isDirty = false;
      setSaveStatus('saved', '已保存');
      renderChaptersUI();
      textarea.focus();
    }

    async function reorderChapter(chapterId, direction) {
      if (!currentBook) return;
      await flushSave();
      const res = await requestWriter('POST', '', {
        action: 'reorder-chapter',
        bookId: currentBook.id,
        chapterId,
        direction,
      });
      currentBook = res.book;
      renderChaptersUI();
    }

    function openModal({ title, desc = '', label = '', defaultValue = '', placeholder = '', confirmText = '确定', danger = false, hideInput = false, onSubmit }) {
      modalTitle.textContent = title;
      modalDesc.textContent = desc;
      modalDesc.hidden = !desc;
      modalField.hidden = hideInput;
      modalLabel.textContent = label;
      modalInput.value = defaultValue;
      modalInput.placeholder = placeholder;
      modalError.hidden = true;
      modalError.textContent = '';
      modalConfirm.textContent = confirmText;
      modalConfirm.className = `ps-writer-top-btn ${danger ? 'is-danger' : 'is-primary'}`;
      modalHandler = onSubmit;
      modalBackdrop.hidden = false;
      if (!hideInput) {
        setTimeout(() => {
          modalInput.focus();
          modalInput.select();
        }, 20);
      } else {
        setTimeout(() => modalConfirm.focus(), 20);
      }
    }

    function closeModal() {
      modalBackdrop.hidden = true;
      modalHandler = null;
    }

    function openCreateBookModal() {
      openModal({
        title: '新建写作作品',
        desc: '创建作品后将自动生成第 1 章，你可以随时按章节增删和管理内容。',
        label: '作品名称',
        placeholder: '例如：沧浪之水外传',
        confirmText: '创建并开始写作',
        onSubmit: async (value) => {
          const title = value.trim();
          if (!title) throw new Error('请输入作品名称。');
          await flushSave();
          const res = await requestWriter('POST', '', { action: 'create-book', title });
          books.unshift(res.summary);
          currentBook = res.book;
          currentChapterId = res.book.chapters[0]?.id || '';
          isDirty = false;
          setSaveStatus('saved', '已保存');
          renderBookSelect();
          renderChaptersUI();
          textarea.focus();
        },
      });
    }

    function openRenameBookModal() {
      if (!currentBook) return;
      openModal({
        title: '重命名作品',
        label: '新作品名称',
        defaultValue: currentBook.title,
        confirmText: '保存名称',
        onSubmit: async (value) => {
          const title = value.trim();
          if (!title) throw new Error('作品名称不能为空。');
          const res = await requestWriter('POST', '', {
            action: 'update-book',
            bookId: currentBook.id,
            title,
          });
          currentBook = res.book;
          const idx = books.findIndex((b) => b.id === res.summary.id);
          if (idx >= 0) books[idx] = res.summary;
          renderBookSelect();
        },
      });
    }

    function confirmDeleteBook() {
      if (!currentBook) return;
      const targetBook = currentBook;
      openModal({
        title: '删除作品',
        desc: `确定要删除《${targetBook.title}》吗？文件将移至本机回收目录，不会直接物理销毁。`,
        confirmText: '确认删除',
        danger: true,
        hideInput: true,
        onSubmit: async () => {
          await requestWriter('POST', '', { action: 'delete-book', bookId: targetBook.id });
          isDirty = false;
          await refreshBooks();
        },
      });
    }

    function openCreateChapterModal() {
      if (!currentBook) return;
      const nextNum = (currentBook.chapters?.length || 0) + 1;
      openModal({
        title: '新建章节',
        label: '章节标题',
        defaultValue: `第 ${nextNum} 章`,
        placeholder: `例如：第 ${nextNum} 章 初入江湖`,
        confirmText: '新建并开始写作',
        onSubmit: async (value) => {
          const title = value.trim() || `第 ${nextNum} 章`;
          await flushSave();
          const res = await requestWriter('POST', '', {
            action: 'create-chapter',
            bookId: currentBook.id,
            title,
            content: '',
          });
          currentBook = res.book;
          currentChapterId = res.chapter.id;
          const idx = books.findIndex((b) => b.id === res.summary.id);
          if (idx >= 0) books[idx] = res.summary;
          isDirty = false;
          setSaveStatus('saved', '已保存');
          renderBookSelect();
          renderChaptersUI();
          textarea.focus();
        },
      });
    }

    function confirmDeleteChapter(chapter) {
      if (!currentBook || !chapter) return;
      openModal({
        title: '删除章节',
        desc: `确定要删除「${chapter.number}. ${chapter.title}」吗？此操作无法撤销。`,
        confirmText: '确认删除',
        danger: true,
        hideInput: true,
        onSubmit: async () => {
          const res = await requestWriter('POST', '', {
            action: 'delete-chapter',
            bookId: currentBook.id,
            chapterId: chapter.id,
          });
          currentBook = res.book;
          if (currentChapterId === chapter.id) {
            currentChapterId = currentBook.chapters[0]?.id || '';
          }
          const idx = books.findIndex((b) => b.id === res.summary.id);
          if (idx >= 0) books[idx] = res.summary;
          isDirty = false;
          setSaveStatus('saved', '已保存');
          renderBookSelect();
          renderChaptersUI();
        },
      });
    }

    function exportCurrentBookTxt() {
      if (!currentBook) return;
      const lines = [`《${currentBook.title}》`, ''];
      for (const ch of currentBook.chapters || []) {
        lines.push(`第 ${ch.number} 章 ${ch.title}`);
        lines.push('');
        lines.push(ch.content || '');
        lines.push('\n');
      }
      const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${currentBook.title}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }

    // 绑定事件
    modalCancel.addEventListener('click', closeModal);
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
    modalForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!modalHandler) return;
      modalConfirm.disabled = true;
      modalError.hidden = true;
      try {
        await modalHandler(modalInput.value);
        closeModal();
      } catch (error) {
        modalError.textContent = error.message || '操作失败。';
        modalError.hidden = false;
      } finally {
        modalConfirm.disabled = false;
      }
    });

    newBookBtn.addEventListener('click', openCreateBookModal);
    emptyCreateBtn.addEventListener('click', openCreateBookModal);
    renameBookBtn.addEventListener('click', openRenameBookModal);
    deleteBookBtn.addEventListener('click', confirmDeleteBook);
    newChapterBtn.addEventListener('click', openCreateChapterModal);
    sidebarNewBtn.addEventListener('click', openCreateChapterModal);
    exportBtn.addEventListener('click', exportCurrentBookTxt);

    bookSelect.addEventListener('change', () => {
      if (bookSelect.value) void loadBook(bookSelect.value);
    });
    tocSelect.addEventListener('change', () => {
      if (tocSelect.value) void selectChapter(tocSelect.value);
    });
    chapterSearchInput.addEventListener('input', renderChaptersUI);

    function toggleSidebar() {
      prefs.sidebarCollapsed = !prefs.sidebarCollapsed;
      saveJsonStorage(WRITER_PREFS_KEY, prefs);
      applyPrefs();
    }
    toggleSidebarBtn.addEventListener('click', toggleSidebar);
    dockSidebarBtn.addEventListener('click', toggleSidebar);

    titleInput.addEventListener('input', scheduleAutoSave);
    textarea.addEventListener('input', scheduleAutoSave);
    titleInput.addEventListener('blur', () => { void flushSave(); });
    textarea.addEventListener('blur', () => { void flushSave(); });
    saveNowBtn.addEventListener('click', () => { void flushSave(); });

    prevBtn.addEventListener('click', () => {
      if (!currentBook) return;
      const idx = currentBook.chapters.findIndex((c) => c.id === currentChapterId);
      if (idx > 0) void selectChapter(currentBook.chapters[idx - 1].id);
    });
    nextBtn.addEventListener('click', () => {
      if (!currentBook) return;
      const idx = currentBook.chapters.findIndex((c) => c.id === currentChapterId);
      if (idx >= 0 && idx < currentBook.chapters.length - 1) {
        void selectChapter(currentBook.chapters[idx + 1].id);
      }
    });

    // 右侧悬浮工具栏交互
    dockToggle.addEventListener('click', () => {
      const expanded = !dock.classList.contains('is-open');
      dock.classList.toggle('is-open', expanded);
      dockToggle.setAttribute('aria-expanded', String(expanded));
      if (!expanded) {
        typoPanel.hidden = true;
        dockTypoBtn.setAttribute('aria-expanded', 'false');
      }
    });
    dockTypoBtn.addEventListener('click', () => {
      const show = typoPanel.hidden;
      typoPanel.hidden = !show;
      dockTypoBtn.setAttribute('aria-expanded', String(show));
    });
    panel.querySelector('#ps-writer-font-dec').addEventListener('click', () => {
      prefs.fontSize = Math.max(14, (prefs.fontSize || 17) - 1);
      saveJsonStorage(WRITER_PREFS_KEY, prefs);
      applyPrefs();
    });
    panel.querySelector('#ps-writer-font-inc').addEventListener('click', () => {
      prefs.fontSize = Math.min(28, (prefs.fontSize || 17) + 1);
      saveJsonStorage(WRITER_PREFS_KEY, prefs);
      applyPrefs();
    });
    panel.querySelector('#ps-writer-lh-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-lh]');
      if (!btn) return;
      prefs.lineHeight = Number(btn.dataset.lh);
      saveJsonStorage(WRITER_PREFS_KEY, prefs);
      applyPrefs();
    });
    panel.querySelector('#ps-writer-theme-dots').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-theme]');
      if (!btn) return;
      prefs.theme = btn.dataset.theme;
      saveJsonStorage(WRITER_PREFS_KEY, prefs);
      applyPrefs();
    });
    dockFsBtn.addEventListener('click', () => {
      typoPanel.hidden = true;
      dockTypoBtn.setAttribute('aria-expanded', 'false');
      const next = !isFullscreen?.();
      setFullscreen?.(next);
      dockFsBtn.setAttribute('aria-pressed', String(next));
    });

    document.addEventListener('keydown', (e) => {
      if (!document.body.classList.contains('ps-view-writer')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void flushSave();
      } else if (e.key === 'Escape') {
        if (!modalBackdrop.hidden) {
          closeModal();
        } else if (!typoPanel.hidden) {
          typoPanel.hidden = true;
          dockTypoBtn.setAttribute('aria-expanded', 'false');
        } else if (isFullscreen?.()) {
          setFullscreen?.(false);
          dockFsBtn.setAttribute('aria-pressed', 'false');
        }
      }
    });

    applyPrefs();

    return {
      onShow() {
        if (!loadedOnce) {
          loadedOnce = true;
          void refreshBooks();
        }
      },
      refresh: refreshBooks,
      flushSave,
    };
  };
})();
