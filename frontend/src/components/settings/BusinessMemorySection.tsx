import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Search,
  Star,
  Trash2,
  Edit3,
  Bot,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  X,
  LoaderCircle,
  Plus,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Tag,
  Briefcase,
  Code,
  Brain,
  Palette,
  BookOpen,
  Layers,
  Check
} from 'lucide-react';
import './business-memory.css';

/**
 * 记忆核心数据结构
 */
export interface UniversalMemory {
  id: string;
  domain: string; // business, tech, cognition, product, learning 或自定义
  title: string;
  content: string;
  category: 'risk' | 'experience' | 'idea' | 'principle' | 'method';
  source_type: 'real_experience' | 'personal_judgment' | 'external_source';
  is_verified: boolean;
  is_starred: boolean;
  tags: string[];
  created_at: string;
  updated_at: string;
  vectorScore?: number;
  textScore?: number;
  relevanceScore?: number;
}

/**
 * AI 召回结果数据结构
 */
interface AIRecallResult {
  question: string;
  domains: string[];
  dimensions: string[];
  matches: UniversalMemory[];
  summary: string;
  recallTimestamp: string;
}

export interface MemoryDomainItem {
  id: string;
  label: string;
  icon?: string;
  desc?: string;
  is_system?: boolean;
}

// 系统默认内置分类
const DEFAULT_SYSTEM_DOMAINS: MemoryDomainItem[] = [
  { id: 'business', label: '商业与决策', icon: 'Briefcase' },
  { id: 'xiaohongshu', label: '小红书文案', icon: 'Sparkles' },
  { id: 'tech', label: '技术与架构', icon: 'Code' },
  { id: 'cognition', label: '认知与原则', icon: 'Brain' },
  { id: 'product', label: '产品与设计', icon: 'Palette' },
  { id: 'learning', label: '学习与研究', icon: 'BookOpen' }
];

// 图标组件映射
const DOMAIN_ICON_MAP: Record<string, any> = {
  Layers,
  Briefcase,
  Sparkles,
  Code,
  Brain,
  Palette,
  BookOpen,
  Tag
};

export function BusinessMemorySection() {
  // 核心数据状态
  const [memories, setMemories] = useState<UniversalMemory[]>([]);
  const [domains, setDomains] = useState<MemoryDomainItem[]>(DEFAULT_SYSTEM_DOMAINS);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');

  // 领域筛选状态（默认查看全部记忆）
  const [activeDomain, setActiveDomain] = useState<string>('all');

  // 快速记录表单状态
  const [inputText, setInputText] = useState<string>('');
  const [currentTags, setCurrentTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  // 筛选与检索状态
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterTab, setFilterTab] = useState<'all' | 'starred'>('all');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // AI 自动召回模拟弹窗
  const [showRecallModal, setShowRecallModal] = useState<boolean>(false);
  const [recallQuestion, setRecallQuestion] = useState<string>('我准备做一个面向企业的 AI 审计系统，应该注意什么？');
  const [recallResult, setRecallResult] = useState<AIRecallResult | null>(null);
  const [recalling, setRecalling] = useState<boolean>(false);

  // 编辑记忆模态框
  const [editingItem, setEditingItem] = useState<UniversalMemory | null>(null);
  const [editTagInput, setEditTagInput] = useState<string>('');

  // 加载分类列表
  const loadDomains = async () => {
    try {
      const res = await fetch('/opencode-api/business-memory/domains');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setDomains(data);
        }
      }
    } catch (err) {
      console.warn('获取分类列表失败，使用本地默认', err);
    }
  };

  // 加载记忆列表
  const loadMemories = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/opencode-api/business-memory');
      if (!res.ok) throw new Error('读取记忆库失败');
      const data = await res.json();
      setMemories(Array.isArray(data) ? data : []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDomains();
    void loadMemories();
  }, []);

  // 自定义添加新分类
  const handleAddDomain = async () => {
    const name = window.prompt('请输入新分类名称（例如：跨境出海、职场成长、生活复盘）：');
    if (!name || !name.trim()) return;
    try {
      const res = await fetch('/opencode-api/business-memory/domains', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: name.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || '添加分类失败');
      await loadDomains();
      setActiveDomain(data.id);
    } catch (err) {
      alert((err as Error).message);
    }
  };

  // 修改分类名称
  const handleRenameDomain = async (e: React.MouseEvent, dom: MemoryDomainItem) => {
    e.stopPropagation();
    const newName = window.prompt(`请输入分类「${dom.label}」的新名称：`, dom.label);
    if (!newName || !newName.trim() || newName.trim() === dom.label) return;
    try {
      const res = await fetch(`/opencode-api/business-memory/domains/${dom.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: newName.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || '修改分类名称失败');
      await loadDomains();
      await loadMemories();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  // 删除分类（有内容的不能直接删除，需要先删除其中内容）
  const handleDeleteDomain = async (e: React.MouseEvent, dom: MemoryDomainItem) => {
    e.stopPropagation();
    const count = domainCounts[dom.id] || 0;
    if (count > 0) {
      alert(`⚠️ 无法直接删除分类「${dom.label}」！\n\n该分类下当前还包含 ${count} 条记忆内容。\n为保障数据安全，请先将该分类下的内容删除或清理完成后，再删除此分类。`);
      return;
    }
    if (!window.confirm(`确定要删除分类「${dom.label}」吗？`)) {
      return;
    }
    try {
      const res = await fetch(`/opencode-api/business-memory/domains/${encodeURIComponent(dom.id)}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.message || '删除分类失败');
      if (activeDomain === dom.id) {
        setActiveDomain('all');
      }
      await loadDomains();
      await loadMemories();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  // 编辑弹窗中的标签添加与移除（采用图1胶囊交互样式）
  const handleAddEditTag = () => {
    if (!editingItem) return;
    const trimmed = editTagInput.trim().replace(/^[#＃]/, '');
    if (trimmed && !editingItem.tags.includes(trimmed)) {
      setEditingItem({
        ...editingItem,
        tags: [...editingItem.tags, trimmed]
      });
      setEditTagInput('');
    }
  };

  const handleRemoveEditTag = (tagToRemove: string) => {
    if (!editingItem) return;
    setEditingItem({
      ...editingItem,
      tags: editingItem.tags.filter(t => t !== tagToRemove)
    });
  };

  // 添加标签胶囊
  const handleAddTag = () => {
    const trimmed = tagInput.trim().replace(/^[#＃]/, '');
    if (trimmed && !currentTags.includes(trimmed)) {
      setCurrentTags([...currentTags, trimmed]);
      setTagInput('');
    }
  };

  // 移除标签胶囊
  const handleRemoveTag = (tagToRemove: string) => {
    setCurrentTags(currentTags.filter(t => t !== tagToRemove));
  };

  // 保存快速记录（统一机制：按当前分类自动归集，内容 + 标签）
  const handleSaveQuickRecord = async () => {
    if (!inputText.trim()) return;
    setSaving(true);
    try {
      const payload: any = {
        content: inputText.trim(),
        category: 'experience',
        sourceType: 'real_experience',
        isVerified: true,
        tags: currentTags.length > 0 ? currentTags : undefined
      };

      // 切换到具体分类时直接归属于该分类；在“全部”时由后端基于内容智能感知领域
      if (activeDomain !== 'all') {
        payload.domain = activeDomain;
      }

      const res = await fetch('/opencode-api/business-memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error('保存记忆失败');
      setInputText('');
      setCurrentTags([]);
      await loadMemories();
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  // 执行混合检索（关键词 + 向量相似度）
  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      void loadMemories();
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/opencode-api/business-memory/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: searchQuery.trim(),
          domain: activeDomain !== 'all' ? activeDomain : undefined,
          limit: 30
        })
      });
      if (!res.ok) throw new Error('检索失败');
      const data = await res.json();
      setMemories(Array.isArray(data) ? data : []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // 切换收藏状态
  const handleToggleStar = async (id: string) => {
    try {
      const res = await fetch(`/opencode-api/business-memory/${id}/star`, { method: 'POST' });
      if (!res.ok) throw new Error('操作失败');
      setMemories(prev =>
        prev.map(item => (item.id === id ? { ...item, is_starred: !item.is_starred } : item))
      );
    } catch (err) {
      alert((err as Error).message);
    }
  };

  // 删除记忆
  const handleDelete = async (id: string) => {
    if (!window.confirm('确定要删除这条记忆吗？')) return;
    try {
      const res = await fetch(`/opencode-api/business-memory/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('删除失败');
      setMemories(prev => prev.filter(item => item.id !== id));
    } catch (err) {
      alert((err as Error).message);
    }
  };

  // 保存编辑内容
  const handleSaveEdit = async () => {
    if (!editingItem) return;
    try {
      const res = await fetch(`/opencode-api/business-memory/${editingItem.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editingItem.title,
          domain: editingItem.domain,
          content: editingItem.content,
          category: editingItem.category || 'experience',
          sourceType: editingItem.source_type || 'real_experience',
          isVerified: editingItem.is_verified ?? true,
          tags: editingItem.tags
        })
      });
      if (!res.ok) throw new Error('更新记忆失败');
      setEditingItem(null);
      await loadMemories();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  // 执行 AI 自动召回模拟
  const handleRunRecall = async (questionToAsk?: string) => {
    const q = questionToAsk || recallQuestion;
    if (!q.trim()) return;
    setRecalling(true);
    try {
      const res = await fetch('/opencode-api/business-memory/recall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          domain: activeDomain !== 'all' ? activeDomain : undefined,
          limit: 4
        })
      });
      if (!res.ok) throw new Error('AI 召回失败');
      const data = await res.json();
      setRecallResult(data);
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setRecalling(false);
    }
  };

  // 统计各领域的记忆数量
  const domainCounts = useMemo(() => {
    const map: Record<string, number> = { all: memories.length };
    memories.forEach(m => {
      const d = m.domain || 'business';
      map[d] = (map[d] || 0) + 1;
    });
    return map;
  }, [memories]);

  // 过滤后的记忆卡片列表（纯净分类、收藏与标签过滤）
  const displayedMemories = useMemo(() => {
    return memories.filter(item => {
      // 领域分类过滤
      if (activeDomain !== 'all' && (item.domain || 'business') !== activeDomain) {
        return false;
      }
      // 收藏状态过滤
      if (filterTab === 'starred' && !item.is_starred) return false;
      // 标签过滤
      if (selectedTag && !item.tags.includes(selectedTag)) return false;
      return true;
    });
  }, [memories, activeDomain, filterTab, selectedTag]);

  // 分类标签映射
  const domainLabels = useMemo(() => {
    const map: Record<string, string> = { all: '全部记忆' };
    domains.forEach(d => {
      map[d.id] = d.label;
    });
    return map;
  }, [domains]);

  // 格式化日期
  const formatDate = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="business-memory-container">
      {/* 顶部标题栏 */}
      <header className="memory-header">
        <div className="memory-header-titles">
          <h1>智能经验与记忆库</h1>
          <p>多领域沉淀实战经验、避坑风险、底层原则与灵感，辅助全方位智能决策</p>
        </div>
        <div className="memory-header-badge">
          <Sparkles size={13} />
          <span>SQLite + 512维语义向量检索</span>
        </div>
      </header>

      {/* 顶级领域切换导航栏（支持横向自适应、自定义添加与删除保护） */}
      <nav className="domain-nav-bar" aria-label="记忆领域选择">
        <div className="domain-nav-scroll">
          {/* 全部记忆 */}
          <button
            type="button"
            className={`domain-nav-item ${activeDomain === 'all' ? 'active' : ''}`}
            onClick={() => {
              setActiveDomain('all');
              setSelectedTag(null);
            }}
          >
            <Layers size={14} />
            <span>全部记忆</span>
            <span className="domain-count-badge">{domainCounts.all || 0}</span>
          </button>

          {/* 各分类项 */}
          {domains.map(dom => {
            const IconComponent = DOMAIN_ICON_MAP[dom.icon || ''] || DOMAIN_ICON_MAP[dom.label] || Tag;
            const count = domainCounts[dom.id] || 0;
            return (
              <div
                key={dom.id}
                className={`domain-nav-item ${activeDomain === dom.id ? 'active' : ''}`}
                onClick={() => {
                  setActiveDomain(dom.id);
                  setSelectedTag(null);
                }}
                onDoubleClick={(e) => void handleRenameDomain(e, dom)}
                title="点击切换分类，双击可直接修改分类名称"
              >
                <IconComponent size={14} />
                <span>{dom.label}</span>
                <span className="domain-count-badge">{count}</span>

                <div className="domain-item-actions">
                  {/* 修改分类名称按钮 */}
                  <button
                    type="button"
                    className="domain-action-pill-btn edit"
                    title={`修改分类「${dom.label}」名称`}
                    onClick={(e) => void handleRenameDomain(e, dom)}
                  >
                    <Edit3 size={11} />
                  </button>

                  {/* 删除分类按钮（支持非空拦截保护） */}
                  <button
                    type="button"
                    className="domain-action-pill-btn delete"
                    title={count > 0 ? `该分类下有 ${count} 条内容，需清空后才可删除` : `删除分类「${dom.label}」`}
                    onClick={(e) => void handleDeleteDomain(e, dom)}
                  >
                    <X size={11} />
                  </button>
                </div>
              </div>
            );
          })}

          {/* 自定义新建分类按钮 */}
          <button
            type="button"
            className="domain-nav-add-btn"
            onClick={() => void handleAddDomain()}
            title="新建自定义分类"
          >
            <Plus size={14} />
            <span>新建分类</span>
          </button>
        </div>
      </nav>

      {/* 快速记录卡片：统一机制（分类 - 内容 - 标签） */}
      <section className="quick-record-card">
        <div className="quick-record-header">
          <div className="quick-record-left-controls">
            <h2 className="quick-record-title">快速记录</h2>
          </div>
        </div>

        {/* 正文输入 */}
        <div className="quick-record-input-wrap">
          <textarea
            className="quick-record-textarea"
            placeholder={
              activeDomain === 'xiaohongshu'
                ? "例如：爆款标题要制造数字反差与人群痛点；开头黄金前三秒直接抛出反常识结论；正文段落留白增强可读性；结尾留开放式提问引导评论区互动……"
                : activeDomain === 'tech'
                ? "例如：生产环境千万级数据库严禁缺少索引的模糊查询，事务内绝对不要包裹第三方网络调用，否则连接池会被快速打满引发系统雪崩..."
                : activeDomain === 'cognition'
                ? "例如：做重大战略抉择时，先利用查理·芒格的逆向思维列出必定导致项目彻底毁灭的死穴并逐一排除，远胜于盲目假设成功路径..."
                : "例如：B2B项目签订合同之前，需要确认实际付款主体、验收条件和付款周期。签约方不一定是最终付款方，容易出现交付完成却长期无法回款的情况。"
            }
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            onKeyDown={e => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                void handleSaveQuickRecord();
              }
            }}
          />
        </div>

        {/* 自由标签（Tags）交互输入栏 */}
        <div className="quick-tags-interactive-bar">
          <span className="quick-tags-label">
            <Tag size={13} />
            <span>标签（可自定义）:</span>
          </span>

          {currentTags.map(tag => (
            <span key={tag} className="tag-capsule">
              #{tag}
              <span
                className="tag-capsule-remove"
                onClick={() => handleRemoveTag(tag)}
                title="删除标签"
              >
                ✕
              </span>
            </span>
          ))}

          <input
            type="text"
            className="quick-tag-add-input"
            placeholder="+ 输入标签按回车添加 (如 #爆款标题 #转化率 #沟通)"
            value={tagInput}
            onChange={e => setTagInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
                e.preventDefault();
                handleAddTag();
              }
            }}
            onBlur={handleAddTag}
          />
        </div>

        {/* 快捷底栏 */}
        <div className="quick-record-footer">
          <div className="quick-record-hint">
            <Sparkles size={14} />
            <span>自动提取多维标签、生成 512 维向量索引</span>
          </div>

          <div className="quick-record-actions">
            <button
              type="button"
              className="quick-record-submit-btn"
              disabled={saving || !inputText.trim()}
              onClick={() => void handleSaveQuickRecord()}
            >
              {saving ? <LoaderCircle size={14} className="settings-spin" /> : null}
              {saving ? '保存中...' : '保存记忆'}
            </button>
          </div>
        </div>
      </section>

      {/* 检索、筛选与操作条（一体化高度对齐布局） */}
      <section className="memory-filter-section">
        <div className="memory-toolbar-row">
          {/* 搜索框 */}
          <div className="memory-search-box">
            <Search size={15} />
            <input
              type="text"
              placeholder={`在【${activeDomain === 'all' ? '全部记忆' : domainLabels[activeDomain] || activeDomain}】中搜索关键词，或输入问题进行向量语义匹配...`}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') void handleSearch();
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="memory-icon-btn"
                onClick={() => {
                  setSearchQuery('');
                  void loadMemories();
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* 全部 / 收藏 分段切换组件（水平单行，防止折行，高度与搜索框统一） */}
          <div className="memory-segmented-control">
            <button
              type="button"
              className={`segmented-btn ${filterTab === 'all' ? 'active' : ''}`}
              onClick={() => setFilterTab('all')}
            >
              全部
            </button>
            <button
              type="button"
              className={`segmented-btn ${filterTab === 'starred' ? 'active' : ''}`}
              onClick={() => setFilterTab('starred')}
            >
              <Star size={13} fill={filterTab === 'starred' ? '#C9C5FF' : 'none'} color={filterTab === 'starred' ? '#C9C5FF' : 'currentColor'} />
              <span>已收藏</span>
            </button>
          </div>

          {/* AI 自动回忆演示按钮 */}
          <button
            type="button"
            className="ai-recall-trigger-btn"
            onClick={() => {
              setShowRecallModal(true);
              if (!recallResult) void handleRunRecall();
            }}
          >
            <Bot size={15} />
            <span>AI 自动回忆演示</span>
          </button>
        </div>

        {/* 标签过滤展示条 */}
        {selectedTag && (
          <div className="memory-tag-filter-bar">
            <span style={{ color: 'rgba(8, 15, 53, 0.58)', fontSize: '12px' }}>过滤标签:</span>
            <span className="memory-tag" style={{ background: '#C9C5FF', color: '#080F35' }}>
              #{selectedTag}
              <X
                size={12}
                style={{ marginLeft: 4, cursor: 'pointer' }}
                onClick={() => setSelectedTag(null)}
              />
            </span>
          </div>
        )}
      </section>

      {/* 记忆卡片列表 */}
      <section className="memory-list-section">
        <div className="memory-list-meta">
          <div className="memory-list-title-wrap">
            <h2 className="memory-list-title">记忆卡片</h2>
            <span className="memory-list-count">{displayedMemories.length} 条</span>
          </div>

          <button
            type="button"
            className="memory-icon-btn"
            title="刷新数据"
            onClick={() => void loadMemories()}
          >
            <RefreshCw size={14} />
          </button>
        </div>

        {loading ? (
          <div className="memory-empty-state">
            <LoaderCircle size={24} className="settings-spin" style={{ margin: '0 auto', color: '#0131CD' }} />
            <p>正在读取记忆知识库与 512 维向量索引...</p>
          </div>
        ) : displayedMemories.length === 0 ? (
          <div className="memory-empty-state">
            <p>未找到符合条件的记忆记录</p>
            <p style={{ fontSize: '12px', color: 'rgba(8, 15, 53, 0.45)' }}>
              {filterTab === 'starred'
                ? '您还没有标星收藏任何记忆，点击卡片右上角五角星即可收藏'
                : '随时在上方快速记录您的商业决策、技术踩坑或思维原则'}
            </p>
          </div>
        ) : (
          <div className="memory-cards-grid">
            {displayedMemories.map(item => (
              <article key={item.id} className="memory-card">
                <div className="memory-card-header">
                  <div className="memory-card-title-group">
                    {/* 分类徽章 */}
                    <span className={`memory-domain-badge ${item.domain || 'business'}`}>
                      {domainLabels[item.domain] || item.domain || '综合'}
                    </span>

                    <h3 className="memory-card-title">{item.title}</h3>
                  </div>

                  <div className="memory-card-meta-badges">
                    {typeof item.relevanceScore === 'number' && (
                      <span className="memory-score-tag" title={`语义向量: ${item.vectorScore} 关键词: ${item.textScore}`}>
                        匹配度 {(item.relevanceScore * 100).toFixed(0)}%
                      </span>
                    )}

                    <div className="memory-card-tools">
                      <button
                        type="button"
                        className={`memory-icon-btn ${item.is_starred ? 'starred' : ''}`}
                        title={item.is_starred ? '取消收藏' : '收藏'}
                        onClick={() => void handleToggleStar(item.id)}
                      >
                        <Star size={15} fill={item.is_starred ? 'currentColor' : 'none'} />
                      </button>

                      <button
                        type="button"
                        className="memory-icon-btn"
                        title="编辑记忆"
                        onClick={() => setEditingItem(item)}
                      >
                        <Edit3 size={15} />
                      </button>

                      <button
                        type="button"
                        className="memory-icon-btn danger"
                        title="删除记忆"
                        onClick={() => void handleDelete(item.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>

                <p className="memory-card-body">{item.content}</p>

                <div className="memory-card-footer">
                  <div className="memory-tags-list">
                    {item.tags.map(tag => (
                      <span
                        key={tag}
                        className="memory-tag"
                        style={{ cursor: 'pointer' }}
                        onClick={() => setSelectedTag(tag === selectedTag ? null : tag)}
                        title="点击按此标签过滤"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>

                  <span className="memory-date">{formatDate(item.created_at)}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* AI 自动回忆演示弹窗 */}
      {showRecallModal && (
        <div className="ai-recall-modal-backdrop" onClick={() => setShowRecallModal(false)}>
          <div className="ai-recall-modal" onClick={e => e.stopPropagation()}>
            <div className="ai-recall-modal-header">
              <h3>
                <Bot size={18} style={{ color: '#0131CD' }} />
                <span>AI 决策与经验自动召回演示</span>
              </h3>
              <button
                type="button"
                className="ai-recall-modal-close"
                onClick={() => setShowRecallModal(false)}
              >
                ✕
              </button>
            </div>

            <div className="ai-recall-modal-body">
              <div className="ai-recall-input-group">
                <label>模拟向 AI 提问业务、技术架构或决策问题：</label>
                <div className="ai-recall-input-box">
                  <input
                    type="text"
                    value={recallQuestion}
                    onChange={e => setRecallQuestion(e.target.value)}
                    placeholder="输入问题，AI 将自动检索记忆库匹配相关经验..."
                    onKeyDown={e => {
                      if (e.key === 'Enter') void handleRunRecall();
                    }}
                  />
                  <button
                    type="button"
                    className="quick-record-submit-btn"
                    disabled={recalling || !recallQuestion.trim()}
                    onClick={() => void handleRunRecall()}
                  >
                    {recalling ? <LoaderCircle size={14} className="settings-spin" /> : null}
                    {recalling ? '检索中...' : '测试召回'}
                  </button>
                </div>

                <div className="ai-recall-sample-chips">
                  <span style={{ fontSize: '12px', color: 'rgba(8, 15, 53, 0.58)', alignSelf: 'center' }}>示例问法：</span>
                  {[
                    '我准备做一个面向企业的 AI 审计系统，应该注意什么？',
                    '生产环境数据库高并发访问，如何防止连接池打满和服务雪崩？',
                    '在做关键决策时，怎样运用逆向思维防范重大风险？',
                    '新产品 MVP 阶段应该如何小成本验证真实需求？'
                  ].map((sample, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="ai-recall-sample-chip"
                      onClick={() => {
                        setRecallQuestion(sample);
                        void handleRunRecall(sample);
                      }}
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>

              {recallResult && (
                <div className="ai-recall-result-card">
                  <div className="ai-recall-advice-box">
                    <strong>💡 AI 跨领域经验诊断与核查建议：</strong>
                    <p style={{ margin: '4px 0 0 0' }}>{recallResult.summary}</p>
                    <div style={{ marginTop: '8px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '11px', color: '#0131CD' }}>命中领域与标签：</span>
                      {recallResult.dimensions.map(d => (
                        <span key={d} className="memory-tag" style={{ background: '#E8EFFF', color: '#0131CD' }}>
                          #{d}
                        </span>
                      ))}
                    </div>
                  </div>

                  <h4 style={{ margin: '8px 0 0 0', fontSize: '13px', color: 'rgba(8, 15, 53, 0.86)' }}>
                    召回的历史经验与避坑记录 ({recallResult.matches.length} 条)：
                  </h4>

                  {recallResult.matches.map((m) => (
                    <div key={m.id} className="ai-recall-match-item">
                      <div className="ai-recall-match-head">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span className={`memory-domain-badge ${m.domain || 'business'}`} style={{ fontSize: '10px' }}>
                            {domainLabels[m.domain] || m.domain}
                          </span>
                          <span className="ai-recall-match-title">{m.title}</span>
                        </div>
                      </div>
                      <p className="ai-recall-match-content">{m.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 编辑模态框：统一机制（分类 - 标题 - 内容 - 标签） */}
      {editingItem && (
        <div className="ai-recall-modal-backdrop" onClick={() => setEditingItem(null)}>
          <div className="memory-edit-modal" onClick={e => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '18px', fontWeight: 700 }}>编辑记忆记录</h3>

            <div className="memory-edit-field">
              <label>所属分类</label>
              <select
                value={editingItem.domain || 'business'}
                onChange={e => setEditingItem({ ...editingItem, domain: e.target.value })}
              >
                {domains.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="memory-edit-field">
              <label>标题</label>
              <input
                type="text"
                value={editingItem.title}
                onChange={e => setEditingItem({ ...editingItem, title: e.target.value })}
              />
            </div>

            <div className="memory-edit-field">
              <label>记忆正文内容</label>
              <textarea
                value={editingItem.content}
                onChange={e => setEditingItem({ ...editingItem, content: e.target.value })}
              />
            </div>

            <div className="memory-edit-field">
              <label>标签（可自定义）</label>
              <div className="quick-tags-interactive-bar" style={{ marginBottom: 0 }}>
                {editingItem.tags.map(tag => (
                  <span key={tag} className="tag-capsule">
                    #{tag}
                    <span
                      className="tag-capsule-remove"
                      onClick={() => handleRemoveEditTag(tag)}
                      title="删除标签"
                    >
                      ✕
                    </span>
                  </span>
                ))}

                <input
                  type="text"
                  className="quick-tag-add-input"
                  placeholder="+ 输入标签按回车添加 (如 #爆款标题 #转化率 #沟通)"
                  value={editTagInput}
                  onChange={e => setEditTagInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
                      e.preventDefault();
                      handleAddEditTag();
                    }
                  }}
                  onBlur={handleAddEditTag}
                />
              </div>
            </div>

            <div className="memory-edit-actions">
              <button
                type="button"
                className="settings-secondary"
                onClick={() => setEditingItem(null)}
              >
                取消
              </button>
              <button
                type="button"
                className="settings-primary"
                onClick={() => void handleSaveEdit()}
              >
                保存修改
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
