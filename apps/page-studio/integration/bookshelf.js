(() => {
  'use strict';
  document.title = '拾卷 · 电子书工作台';
  const history = document.querySelector('.history.panel');
  if (!history) return;

  // 1. 区域一：继续阅读（横向精选卡片区）
  const continueSection = document.createElement('section');
  continueSection.id = 'ps-continue-reading';
  continueSection.className = 'ps-continue-section';
  continueSection.setAttribute('aria-label', '继续阅读');
  continueSection.hidden = true;
  continueSection.innerHTML = `
    <header class="ps-section-head">
      <div class="ps-section-title">
        <span class="ps-section-dot" aria-hidden="true"></span>
        <h3>继续阅读</h3>
        <span class="ps-section-sub">接着上次的章节继续精读</span>
      </div>
    </header>
    <div class="ps-continue-track" id="ps-continue-track"></div>`;

  // 2. 区域二：我的书架（自适应书籍网格）
  const shelf = document.createElement('section');
  shelf.className = 'ps-library';
  shelf.setAttribute('aria-labelledby', 'ps-library-title');
  shelf.innerHTML = `
    <header class="ps-library-heading">
      <div class="ps-heading-left">
        <span class="ps-shelf-badge-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
          </svg>
        </span>
        <div>
          <h2 id="ps-library-title">我的书架 <span id="ps-library-count"></span></h2>
          <p>点击书籍选中并查看下方笔记，再次点击或悬停封面即可直接开始阅读。</p>
        </div>
      </div>
      <div class="ps-library-tools">
        <label class="ps-shelf-search">
          <span class="ps-search-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
          </span>
          <input type="search" aria-label="搜索书架中的书名" placeholder="搜索书名、来源..." autocomplete="off">
          <button type="button" aria-label="清空书架搜索" hidden>×</button>
        </label>
        <select id="ps-shelf-filter" class="ps-shelf-select" aria-label="按分类或状态筛选书籍">
          <option value="all">全部分类</option>
          <option value="complete">已完成</option>
          <option value="pending">需要处理</option>
          <option value="qq">QQ阅读</option>
          <option value="weread">微信读书</option>
          <option value="bqg">笔趣阁</option>
          <option value="import">本地导入</option>
        </select>
        <select id="ps-shelf-sort" class="ps-shelf-select" aria-label="书架排序方式">
          <option value="default">最近添加</option>
          <option value="recent">最近阅读</option>
          <option value="chapters">章节最多</option>
          <option value="title">书名排序</option>
        </select>
      </div>
    </header>
    <div class="ps-shelf-stage">
      <div class="ps-shelf-track" id="ps-shelf-track" role="group" aria-label="我的书架，点击书籍选中，再次点击直接阅读"></div>
      <div class="ps-shelf-wood" aria-hidden="true"></div>
      <p class="ps-shelf-empty" hidden>书架还空着。完成第一个任务，让阅读在这里留下痕迹。</p>
    </div>`;

  const workspaceEl = document.querySelector('.workspace');
  workspaceEl.before(continueSection, shelf);

  // 抓取详情页书名编辑按钮适配
  const titleHeading = document.createElement('div');
  titleHeading.className = 'ps-detail-heading';
  $('job-title').before(titleHeading);
  titleHeading.append($('job-title'));
  const renameBook = document.createElement('button');
  renameBook.id = 'ps-rename-book';
  renameBook.type = 'button';
  renameBook.className = 'button subtle';
  renameBook.textContent = '编辑书名';
  titleHeading.append(renameBook);
  renameBook.onclick = () => {
    const job = jobs.find(item => item.id === selectedId);
    if (job && !current) openEditor(job);
  };
  const previousEditor = openEditor;
  openEditor = function (job) {
    previousEditor(job);
    $('edit-source').hidden = true;
    for (const id of ['edit-url', 'edit-start', 'edit-end']) { $(id).disabled = true; $(id).required = false; }
  };
  $('edit-heading').textContent = '编辑书名';
  document.querySelector('label[for="edit-title"]').textContent = '书名';
  $('edit-form').querySelector('.hint').textContent = '修改书名后会重新生成下载文件，已保存的章节会保留。';
  $('edit-form').onsubmit = async event => {
    event.preventDefault();
    $('edit-save').disabled = true; $('edit-cancel').disabled = true; $('edit-error').hidden = true;
    try {
      await api('update', { id: editingId, title: $('edit-title').value });
      $('edit-dialog').close(); lastDetail = ''; notice('书名已更新。'); await refresh();
    } catch (error) { $('edit-error').textContent = error.message; $('edit-error').hidden = false; }
    finally { $('edit-save').disabled = false; $('edit-cancel').disabled = false; }
  };

  const track = shelf.querySelector('#ps-shelf-track');
  const searchInput = shelf.querySelector('.ps-shelf-search input');
  const clearSearch = shelf.querySelector('.ps-shelf-search button');
  const filterSelect = shelf.querySelector('#ps-shelf-filter');
  const sortSelect = shelf.querySelector('#ps-shelf-sort');
  const books = new Map();

  const normalize = value => String(value).normalize('NFKC').toLocaleLowerCase().trim();
  const resolveKind = job => job.kind === 'weread' ? 'weread' : job.kind === 'bqg' ? 'bqg' : job.kind === 'qq' || /^https?:\/\/book\.qq\.com(?:\/|$)/i.test(job.url || '') ? 'qq' : job.kind === 'import' ? 'import' : 'web';
  const sourceLabel = kind => kind === 'weread' ? '微信读书' : kind === 'bqg' ? '笔趣阁' : kind === 'qq' ? 'QQ阅读' : kind === 'import' ? '本地导入' : '网页';

  function getSavedPos(id) {
    try { return JSON.parse(localStorage.getItem('ps-reader-position:v1:shelf:' + id)); }
    catch { return null; }
  }

  function matches(job) {
    const query = normalize(searchInput.value);
    const kind = resolveKind(job);
    const titleMatch = !query || normalize(job.title || '未命名书籍').includes(query) || normalize(sourceLabel(kind)).includes(query);
    if (!titleMatch) return false;
    const filter = filterSelect.value;
    if (filter === 'all') return true;
    if (filter === 'complete') return job.status === 'complete';
    if (filter === 'pending') return job.status !== 'complete';
    return kind === filter;
  }

  searchInput.oninput = () => drawBooks();
  clearSearch.onclick = () => { searchInput.value = ''; searchInput.oninput(); searchInput.focus(); };
  filterSelect.onchange = () => drawBooks();
  sortSelect.onchange = () => drawBooks();

  function closeAllMenus() {
    for (const menu of shelf.querySelectorAll('.ps-book-menu:not([hidden])')) {
      menu.hidden = true;
      menu.closest('.ps-book-menu-wrap')?.querySelector('.ps-book-menu-btn')?.setAttribute('aria-expanded', 'false');
    }
  }
  document.addEventListener('click', event => {
    if (!event.target.closest('.ps-book-menu-wrap')) closeAllMenus();
  });

  // 键盘导航
  track.addEventListener('keydown', event => {
    const items = [...track.children].filter(item => !item.hidden).map(item => item.querySelector('.ps-shelf-book'));
    let index = items.indexOf(document.activeElement);
    if (index < 0) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') index = Math.min(index + 1, items.length - 1);
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') index = Math.max(index - 1, 0);
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = items.length - 1;
    else return;
    event.preventDefault();
    items[index].focus({ preventScroll: true });
    items[index].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });

  function selectHistoryJob(jobId) {
    const index = jobs.findIndex(item => item.id === jobId);
    if (index >= 0) {
      $('history-list').querySelectorAll('.history-row')[index]?.querySelector('.history-actions button')?.click();
    }
  }

  function createBook(job) {
    const card = document.createElement('div');
    card.className = 'ps-shelf-item';
    card.dataset.jobId = job.id;

    let binding = 0;
    for (const character of String(job.id)) binding = (binding * 31 + character.charCodeAt(0)) % 6;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ps-shelf-book';
    button.dataset.jobId = job.id;
    button.dataset.binding = binding;
    button.innerHTML = `
      <span class="ps-book-volume" aria-hidden="true">
        <span class="ps-book-binding">
          <span class="ps-book-cover">
            <span class="ps-book-imprint">拾卷</span>
            <span class="ps-book-title"></span>
            <span class="ps-book-tooling"></span>
            <span class="ps-book-meta">
              <span class="ps-book-chapters"></span>
              <span class="ps-book-source"></span>
            </span>
          </span>
        </span>
        <span class="ps-book-hover-cta">开始阅读</span>
      </span>`;

    // 左上角处理状态角标（点击跳转到抓取任务）
    const statusBadge = document.createElement('button');
    statusBadge.type = 'button';
    statusBadge.className = 'ps-book-status-badge';
    statusBadge.title = '点击查看对应的抓取任务';
    statusBadge.onclick = event => {
      event.stopPropagation();
      selectHistoryJob(job.id);
      document.dispatchEvent(new CustomEvent('ps-open-capture', { detail: { id: job.id } }));
    };

    // 右上角更多操作菜单（阅读、查看任务、编辑书名、删除书籍）
    const menuWrap = document.createElement('div');
    menuWrap.className = 'ps-book-menu-wrap';
    menuWrap.innerHTML = `
      <button type="button" class="ps-book-menu-btn" aria-label="更多操作" aria-expanded="false" title="更多操作">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
          <circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/>
        </svg>
      </button>
      <div class="ps-book-menu" role="menu" hidden>
        <button type="button" role="menuitem" data-action="read">开始阅读</button>
        <button type="button" role="menuitem" data-action="capture">查看抓取任务</button>
        <button type="button" role="menuitem" data-action="rename">编辑书名</button>
        <button type="button" role="menuitem" data-action="delete" class="is-danger">删除书籍</button>
      </div>`;

    const menuBtn = menuWrap.querySelector('.ps-book-menu-btn');
    const menu = menuWrap.querySelector('.ps-book-menu');
    menuBtn.onclick = event => {
      event.stopPropagation();
      const willOpen = menu.hidden;
      closeAllMenus();
      menu.hidden = !willOpen;
      menuBtn.setAttribute('aria-expanded', String(willOpen));
    };
    menu.onclick = event => {
      event.stopPropagation();
      const actionBtn = event.target.closest('button[data-action]');
      if (!actionBtn || actionBtn.disabled) return;
      const action = actionBtn.dataset.action;
      closeAllMenus();
      const latestJob = jobs.find(item => item.id === job.id);
      if (!latestJob) return;
      if (action === 'read') {
        selectHistoryJob(job.id);
        document.dispatchEvent(new CustomEvent('ps-read-book', { detail: { id: job.id } }));
      } else if (action === 'capture') {
        selectHistoryJob(job.id);
        document.dispatchEvent(new CustomEvent('ps-open-capture', { detail: { id: job.id } }));
      } else if (action === 'rename') {
        if (!current) openEditor(latestJob);
      } else if (action === 'delete') {
        if (!current) openDeleteDialog(latestJob);
      }
    };

    button.onclick = event => {
      const clickedReadCta = Boolean(event.target.closest('.ps-book-hover-cta'));
      selectHistoryJob(job.id);
      if (!clickedReadCta) return;
      const latestJob = jobs.find(item => item.id === job.id);
      const hasEpub = Boolean(latestJob?.artifacts?.some(name => /\.epub$/i.test(name)));
      if (hasEpub) {
        document.dispatchEvent(new CustomEvent('ps-read-book', { detail: { id: job.id } }));
      }
    };
    button.ondblclick = () => {
      selectHistoryJob(job.id);
      const latestJob = jobs.find(item => item.id === job.id);
      const hasEpub = Boolean(latestJob?.artifacts?.some(name => /\.epub$/i.test(name)));
      if (hasEpub) {
        document.dispatchEvent(new CustomEvent('ps-read-book', { detail: { id: job.id } }));
      }
    };

    const readingBar = document.createElement('div');
    readingBar.className = 'ps-shelf-reading';
    readingBar.innerHTML = `
      <div class="ps-shelf-progress">
        <progress max="100" value="0"></progress>
        <span aria-hidden="true">0%</span>
      </div>
      <span class="ps-shelf-epub-tag" hidden>待生成 EPUB</span>`;

    card.append(statusBadge, menuWrap, button, readingBar);
    return card;
  }

  function drawBooks() {
    const ids = new Set(jobs.map(job => job.id));
    for (const [id, card] of books) if (!ids.has(id)) { card.remove(); books.delete(id); }

    const sortBy = sortSelect.value;
    const sortedJobs = [...jobs].sort((a, b) => {
      if (sortBy === 'recent') {
        const ta = getSavedPos(a.id)?.updatedAt || 0;
        const tb = getSavedPos(b.id)?.updatedAt || 0;
        return tb - ta;
      }
      if (sortBy === 'chapters') {
        const ca = Array.isArray(a.chapters) ? a.chapters.length : Number(a.chapters) || 0;
        const cb = Array.isArray(b.chapters) ? b.chapters.length : Number(b.chapters) || 0;
        return cb - ca;
      }
      if (sortBy === 'title') {
        return String(a.title || '').localeCompare(String(b.title || ''), 'zh-CN');
      }
      return 0;
    });

    sortedJobs.forEach((job, index) => {
      let card = books.get(job.id);
      if (!card) { card = createBook(job); books.set(job.id, card); }
      if (track.children[index] !== card) track.insertBefore(card, track.children[index] || null);

      const button = card.querySelector('.ps-shelf-book');
      const statusBadge = card.querySelector('.ps-book-status-badge');
      const hoverCta = card.querySelector('.ps-book-hover-cta');
      const epubTag = card.querySelector('.ps-shelf-epub-tag');
      const menuRead = card.querySelector('.ps-book-menu button[data-action="read"]');
      const menuRename = card.querySelector('.ps-book-menu button[data-action="rename"]');
      const menuDelete = card.querySelector('.ps-book-menu button[data-action="delete"]');

      const title = job.title || '未命名书籍';
      const count = Array.isArray(job.chapters) ? job.chapters.length : Number(job.chapters) || 0;
      const status = labels[job.status] || job.status || '等待开始';
      const selected = job.id === selectedId;
      const hasEpub = Boolean(job.artifacts?.some(name => /\.epub$/i.test(name)));
      const kind = resolveKind(job);
      const pos = getSavedPos(job.id);
      const pct = Number.isFinite(pos?.percent) ? `${pos.percent}%` : '0%';

      card.classList.toggle('is-selected', selected);
      card.dataset.status = job.status;
      statusBadge.textContent = status;
      statusBadge.dataset.status = job.status;

      button.setAttribute('aria-label', `${title}，${count}章已保存，${status}，点击选中或阅读`);
      button.setAttribute('aria-pressed', String(selected));
      button.title = `${title}\n${count} 章 · ${sourceLabel(kind)} · ${status} · 进度 ${pct}`;
      button.querySelector('.ps-book-title').textContent = title;
      button.querySelector('.ps-book-chapters').textContent = `${String(count).padStart(2, '0')} 章`;
      button.querySelector('.ps-book-source').textContent = sourceLabel(kind);
      button.dataset.status = job.status;

      hoverCta.textContent = !hasEpub ? '待生成 EPUB' : pos?.cfi ? '继续阅读' : '点击阅读';
      hoverCta.classList.toggle('is-disabled', !hasEpub);
      epubTag.hidden = hasEpub;

      if (menuRead) {
        menuRead.disabled = !hasEpub;
        menuRead.textContent = !hasEpub ? '待生成 EPUB' : pos?.cfi ? '继续阅读' : '开始阅读';
      }
      if (menuRename) menuRename.disabled = Boolean(current);
      if (menuDelete) menuDelete.disabled = Boolean(current);

      card.hidden = !matches(job);
    });

    const visibleCount = sortedJobs.filter(matches).length;
    clearSearch.hidden = !searchInput.value;
    shelf.querySelector('#ps-library-count').textContent =
      normalize(searchInput.value) || filterSelect.value !== 'all'
        ? `${visibleCount} / ${jobs.length} 本`
        : `${jobs.length} 本`;
    const empty = shelf.querySelector('.ps-shelf-empty');
    empty.hidden = visibleCount > 0;
    empty.textContent = jobs.length ? '没有找到匹配的书籍，试试调整搜索词或分类筛选。' : '书架还空着。完成第一个任务，让阅读在这里留下痕迹。';
  }

  const previousRender = render;
  render = function () { previousRender(); drawBooks(); };
  drawBooks();
})();
