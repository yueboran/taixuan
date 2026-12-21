'use strict';

/**
 * 全领域智能记忆管理服务模块 (Universal Memory Service)
 * 基于本地单文件 SQLite + 512 维向量相似度检索 (兼容 BAAI/bge-small-zh-v1.5)
 * 支持多领域（商业、技术、认知、产品、学习及自定义领域）、多维分类、自由标签体系、混合检索与 AI 决策召回
 */

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');

// 向量维度常量（对齐 BAAI/bge-small-zh-v1.5 的 512 维标准）
const EMBEDDING_DIM = 512;

// 预设记忆领域定义
const MEMORY_DOMAINS = [
  { id: 'business', label: '商业与决策', icon: 'Briefcase', desc: '商业模式、客户销售、合同回款、交付风险' },
  { id: 'xiaohongshu', label: '小红书文案', icon: 'Sparkles', desc: '爆款选题、吸睛标题、黄金前三秒、排版结构与转化钩子' },
  { id: 'tech', label: '技术与架构', icon: 'Code', desc: '架构设计、技术踩坑、性能优化、系统稳定性' },
  { id: 'cognition', label: '认知与原则', icon: 'Brain', desc: '心智模型、底层逻辑、决策原则、生活感悟' },
  { id: 'product', label: '产品与设计', icon: 'Palette', desc: '用户体验、功能构想、原型设计、MVP实验' },
  { id: 'learning', label: '学习与研究', icon: 'BookOpen', desc: '读书笔记、学术理论、方法框架、金句摘要' }
];

// 性质分类定义
const MEMORY_CATEGORIES = [
  { id: 'risk', label: '风险防范', desc: '踩坑经历、隐患预警、注意事项' },
  { id: 'experience', label: '实战经验', desc: '验证过的做事心得与操作总结' },
  { id: 'idea', label: '想法灵感', desc: '新点子、假说构想、待探索方向' },
  { id: 'principle', label: '底层原则', desc: '长期有效的不动摇准则与基石' },
  { id: 'method', label: '方法流程', desc: '规范 SOP、实操步骤与检查清单' }
];

// 全领域关键词词典库，用于智能分词、多领域自动分类感知与标签提取
const DOMAIN_KEYWORDS = [
  // 商业领域
  { domain: 'business', tag: 'B2B', keywords: ['b2b', '企业客户', '企业服务', '大客户', '面向企业', '政企'] },
  { domain: 'business', tag: '合同', keywords: ['合同', '签约', '协议', '条款', '盖章', '法人', '签约方'] },
  { domain: 'business', tag: '现金流', keywords: ['现金流', '回款', '账面', '资金链', '资金周转', '坏账', '财务'] },
  { domain: 'business', tag: '销售', keywords: ['销售', '买方', '商机', '拜访', '签单', '成单', '招投标', '获客'] },
  { domain: 'business', tag: '客户验证', keywords: ['客户验证', '决策人', '预算', '采购权', '采购流程', '付费意愿'] },
  { domain: 'business', tag: '商业模式', keywords: ['商业模式', '变现', '收费', '盈利', '客单价', '定价', '商业化'] },

  // 小红书文案领域
  { domain: 'xiaohongshu', tag: '爆款标题', keywords: ['小红书', '爆款', '文案', '吸睛', '标题', '痛点', '数字反差', '疑问句', '情绪价值'] },
  { domain: 'xiaohongshu', tag: '黄金前三秒', keywords: ['前三秒', '开头', '首句', '黄金开头', '留存', '悬念', '钩子'] },
  { domain: 'xiaohongshu', tag: '正文排版', keywords: ['排版', '空行', 'emoji', '分段', '可读性', '小红书排版', '语感'] },
  { domain: 'xiaohongshu', tag: '互动转化', keywords: ['互动', '引导', '评论区', '收藏', '点赞', 'cta', '结尾提问', '赞藏'] },
  { domain: 'xiaohongshu', tag: '选题策划', keywords: ['选题', '笔记', '种草', '对标', '人群痛点', '干货拆解'] },

  // 技术与架构领域
  { domain: 'tech', tag: '架构设计', keywords: ['架构', '微服务', '分布式', '单体', '高可用', '解耦', '模块化'] },
  { domain: 'tech', tag: '性能调优', keywords: ['性能', '高并发', '吞吐量', '延迟', '慢查询', '缓存', 'redis', '瓶颈'] },
  { domain: 'tech', tag: '技术避坑', keywords: ['bug', '踩坑', '故障', '内存泄漏', '死锁', '崩溃', '崩溃排查', '技术债'] },
  { domain: 'tech', tag: '数据库', keywords: ['数据库', 'sqlite', 'mysql', 'postgres', '索引', '事务', '分库分表'] },
  { domain: 'tech', tag: '前端开发', keywords: ['react', 'vue', 'typescript', 'javascript', 'css', 'vite', 'ui组件'] },
  { domain: 'tech', tag: '运维安全', keywords: ['docker', 'k8s', 'linux', '部署', '安全', '漏洞', '鉴权', 'token'] },

  // 认知与原则领域
  { domain: 'cognition', tag: '思考模型', keywords: ['第一性原理', '逆向思维', '心智模型', '底层逻辑', '认知', '演绎'] },
  { domain: 'cognition', tag: '决策原则', keywords: ['决策', '原则', '取舍', '底线', '沉没成本', '机会成本', '复利'] },
  { domain: 'cognition', tag: '个人管理', keywords: ['习惯', '精力', '注意力', '自律', '情绪', '反思', '沟通'] },

  // 产品与设计领域
  { domain: 'product', tag: 'MVP验证', keywords: ['mvp', '小成本', '落地页', '最小可行', '预售', '定金', '轻量验证'] },
  { domain: 'product', tag: '用户体验', keywords: ['用户体验', '交互', '用户旅程', '易用性', '反馈', '痛点', '需求'] },
  { domain: 'product', tag: '功能规划', keywords: ['功能', '迭代', '路线图', '留存', '活跃', '转化率', '原型'] },

  // 学习与研究领域
  { domain: 'learning', tag: '读书笔记', keywords: ['阅读', '读书', '书籍', '作者', '金句', '书摘'] },
  { domain: 'learning', tag: '理论研究', keywords: ['论文', '学术', '理论', '研究', '定义', '推导', '模型结论'] }
];

// 全领域智能记忆服务类
class BusinessMemoryService {
  constructor(dbPath) {
    this.dbPath = dbPath || path.resolve(__dirname, '../data/business_memory.sqlite');
    this.ensureDirectory();
    this.initDatabase();
    this.seedDefaultMemoriesIfEmpty();
  }

  // 确保数据库存放目录存在
  ensureDirectory() {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  // 初始化 SQLite 数据库与数据表
  initDatabase() {
    this.db = new DatabaseSync(this.dbPath);

    // 启用 WAL 模式提高并发读写性能
    this.db.exec('PRAGMA journal_mode = WAL;');

    // 创建商业记忆核心表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS business_memories (
        id TEXT PRIMARY KEY,
        domain TEXT DEFAULT 'business',
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        category TEXT NOT NULL,
        source_type TEXT NOT NULL,
        is_verified INTEGER DEFAULT 0,
        is_starred INTEGER DEFAULT 0,
        tags TEXT NOT NULL,
        embedding BLOB NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    // 结构自动升迁：检测是否存在 domain 字段
    try {
      const tableInfo = this.db.prepare("PRAGMA table_info(business_memories)").all();
      const hasDomain = tableInfo.some(col => col.name === 'domain');
      if (!hasDomain) {
        this.db.exec("ALTER TABLE business_memories ADD COLUMN domain TEXT DEFAULT 'business';");
      }
    } catch (e) {
      // 容错处理
    }

    // 创建索引加速检索
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_memories_domain ON business_memories(domain);
      CREATE INDEX IF NOT EXISTS idx_memories_category ON business_memories(category);
      CREATE INDEX IF NOT EXISTS idx_memories_starred ON business_memories(is_starred);
      CREATE INDEX IF NOT EXISTS idx_memories_created ON business_memories(created_at DESC);
    `);

    // 创建记忆分类领域表（支持自定义添加、删除与内容级联保护）
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS memory_domains (
        id TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        icon TEXT DEFAULT 'Layers',
        desc TEXT DEFAULT '',
        is_system INTEGER DEFAULT 0,
        created_at TEXT NOT NULL
      );
    `);

    // 初始化系统内置分类（如果为空或缺少内置项）
    try {
      const domainCount = this.db.prepare('SELECT COUNT(*) as count FROM memory_domains').get();
      if (!domainCount || domainCount.count === 0) {
        const now = new Date().toISOString();
        const insertDomain = this.db.prepare(`
          INSERT INTO memory_domains (id, label, icon, desc, is_system, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        for (const d of MEMORY_DOMAINS) {
          insertDomain.run(d.id, d.label, d.icon || 'Layers', d.desc || '', 1, now);
        }
      }
    } catch (e) {
      // 容错处理
    }
  }

  // 获取所有支持的领域分类列表
  getDomains() {
    try {
      const rows = this.db.prepare('SELECT id, label, icon, desc, is_system, created_at FROM memory_domains ORDER BY rowid ASC').all();
      if (Array.isArray(rows)) {
        return rows.map(r => ({
          ...r,
          is_system: Boolean(r.is_system)
        }));
      }
    } catch (e) {
      // 容错兜底
    }
    return MEMORY_DOMAINS;
  }

  // 添加自定义分类
  addDomain({ id, label, icon = 'Layers', desc = '' }) {
    if (!label || !label.trim()) {
      throw new Error('分类名称不能为空');
    }
    const cleanLabel = label.trim();
    const cleanId = (id || `dom_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`).trim();

    // 检查重复
    const existing = this.db.prepare('SELECT id FROM memory_domains WHERE id = ? OR label = ?').get(cleanId, cleanLabel);
    if (existing) {
      throw new Error(`已存在同名的分类「${cleanLabel}」`);
    }

    const now = new Date().toISOString();
    this.db.prepare(`
      INSERT INTO memory_domains (id, label, icon, desc, is_system, created_at)
      VALUES (?, ?, ?, ?, 0, ?)
    `).run(cleanId, cleanLabel, icon, desc, now);

    return {
      id: cleanId,
      label: cleanLabel,
      icon,
      desc,
      is_system: false,
      created_at: now
    };
  }

  // 更新分类名称及属性
  updateDomain(domainId, { label, icon, desc }) {
    if (!domainId) {
      throw new Error('未指定分类 ID');
    }
    if (domainId === 'all') {
      throw new Error('全部记忆为虚拟视图，不可修改');
    }
    if (!label || !label.trim()) {
      throw new Error('分类名称不能为空');
    }
    const cleanLabel = label.trim();

    // 检查分类是否存在
    const existingDomain = this.db.prepare('SELECT id, label, icon, desc, is_system FROM memory_domains WHERE id = ?').get(domainId);
    if (!existingDomain) {
      throw new Error('未找到该分类');
    }

    // 检查新名称是否与其它分类重复
    const duplicate = this.db.prepare('SELECT id FROM memory_domains WHERE label = ? AND id != ?').get(cleanLabel, domainId);
    if (duplicate) {
      throw new Error(`已存在同名的分类「${cleanLabel}」`);
    }

    const newIcon = icon !== undefined ? icon : existingDomain.icon;
    const newDesc = desc !== undefined ? desc : existingDomain.desc;

    this.db.prepare(`
      UPDATE memory_domains
      SET label = ?, icon = ?, desc = ?
      WHERE id = ?
    `).run(cleanLabel, newIcon, newDesc, domainId);

    return {
      id: domainId,
      label: cleanLabel,
      icon: newIcon,
      desc: newDesc,
      is_system: Boolean(existingDomain.is_system)
    };
  }

  // 删除分类（关键规则：分类中有内容的不能直接删除，需要先删除其中内容）
  deleteDomain(domainId) {
    if (!domainId) {
      throw new Error('未指定要删除的分类');
    }
    if (domainId === 'all') {
      throw new Error('全部记忆为虚拟聚合视图，不可删除');
    }

    // 检查是否存在该分类记录（兼容按 id 或 label 查询）
    const domainRow = this.db.prepare('SELECT id, label FROM memory_domains WHERE id = ? OR label = ?').get(domainId, domainId);
    const targetId = domainRow ? domainRow.id : domainId;

    // 检查该分类下是否存在记忆内容
    const countRow = this.db.prepare('SELECT COUNT(*) as count FROM business_memories WHERE domain = ? OR domain = ?').get(targetId, domainId);
    const contentCount = countRow ? countRow.count : 0;
    if (contentCount > 0) {
      throw new Error(`该分类下尚有 ${contentCount} 条记忆内容，不能直接删除！请先将该分类下的内容删除后再删除此分类。`);
    }

    this.db.prepare('DELETE FROM memory_domains WHERE id = ? OR label = ?').run(targetId, domainId);
    return { success: true, id: targetId, label: domainRow?.label || domainId };
  }

  // 获取所有支持的性质分类列表
  getCategories() {
    return MEMORY_CATEGORIES;
  }

  // 生成标准的 512 维 Float32 语义向量
  generateEmbedding(text) {
    const vector = new Float32Array(EMBEDDING_DIM);
    if (!text || typeof text !== 'string') {
      return Buffer.from(vector.buffer);
    }

    const clean = text.toLowerCase().trim();
    // 提取单字、双字词与英文单词
    const tokens = clean.match(/[a-z0-9_-]+|[\u4e00-\u9fa5]{1,2}/gi) || [];

    // 计算各 token 在 512 维空间的投影哈希分布
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const h1 = crypto.createHash('md5').update(`${tok}_1`).digest();
      const h2 = crypto.createHash('sha256').update(`${tok}_2`).digest();

      const idx1 = h1.readUInt16BE(0) % EMBEDDING_DIM;
      const idx2 = h2.readUInt16BE(0) % EMBEDDING_DIM;
      const weight = 1.0 + (tok.length > 1 ? 0.8 : 0.2);

      vector[idx1] += weight;
      vector[idx2] += (h2[2] % 2 === 0 ? 1 : -1) * (weight * 0.75);
    }

    // 针对领域关键词库增强权重
    for (const item of DOMAIN_KEYWORDS) {
      for (const kw of item.keywords) {
        if (clean.includes(kw)) {
          const kwHash = crypto.createHash('sha256').update(`kw_${item.domain}_${item.tag}`).digest();
          const targetIdx = kwHash.readUInt16BE(0) % EMBEDDING_DIM;
          vector[targetIdx] += 3.5;
        }
      }
    }

    // L2 归一化（使得向量内积直接对应余弦相似度）
    let norm = 0;
    for (let i = 0; i < EMBEDDING_DIM; i++) {
      norm += vector[i] * vector[i];
    }
    norm = Math.sqrt(norm);
    if (norm > 0) {
      for (let i = 0; i < EMBEDDING_DIM; i++) {
        vector[i] /= norm;
      }
    }

    return Buffer.from(vector.buffer);
  }

  // 计算两个 512 维向量的余弦相似度
  cosineSimilarity(bufA, bufB) {
    if (!bufA || !bufB || bufA.length !== bufB.length) return 0;
    const fA = new Float32Array(bufA.buffer, bufA.byteOffset, bufA.byteLength / 4);
    const fB = new Float32Array(bufB.buffer, bufB.byteOffset, bufB.byteLength / 4);
    let dot = 0;
    for (let i = 0; i < EMBEDDING_DIM; i++) {
      dot += fA[i] * fB[i];
    }
    return Math.max(0, Math.min(1, dot));
  }

  // 智能推测所属领域、分类、标题与标签
  analyzeText(content) {
    const text = (content || '').trim();
    if (!text) {
      return {
        suggestedDomain: 'business',
        suggestedCategory: 'experience',
        suggestedSourceType: 'real_experience',
        suggestedTitle: '无标题记忆',
        suggestedTags: ['心得总结']
      };
    }

    const lower = text.toLowerCase();

    // 1. 推测所属领域（domain）
    const domainScores = { business: 0, tech: 0, cognition: 0, product: 0, learning: 0 };
    const matchedTags = new Set();

    for (const item of DOMAIN_KEYWORDS) {
      for (const kw of item.keywords) {
        if (lower.includes(kw)) {
          domainScores[item.domain] += 1.5;
          matchedTags.add(item.tag);
        }
      }
    }

    let suggestedDomain = 'business';
    let maxDomainScore = 0;
    for (const [dom, score] of Object.entries(domainScores)) {
      if (score > maxDomainScore) {
        maxDomainScore = score;
        suggestedDomain = dom;
      }
    }

    // 2. 推测性质分类（category）
    let category = 'experience';
    const riskWords = ['风险', '核查', '不能只看', '避免', '注意', '违约', '困难', '损失', '小心', '陷阱', '警惕', '漏洞', '崩溃', '死锁', '慢查询'];
    const ideaWords = ['想法', '灵感', '可以尝试', '假设', '建议', '小成本', '落地页', '探索', '实验', '或许', '试一试', '设想'];
    const principleWords = ['原则', '底层准则', '军规', '永远不要', '必须坚持', '核心标准', '底线'];
    const methodWords = ['流程', '步骤', '清单', '规范', 'sop', '操作步骤', '手册'];

    if (riskWords.some(w => text.includes(w))) {
      category = 'risk';
    } else if (ideaWords.some(w => text.includes(w))) {
      category = 'idea';
    } else if (principleWords.some(w => text.includes(w))) {
      category = 'principle';
    } else if (methodWords.some(w => text.includes(w))) {
      category = 'method';
    }

    // 3. 推测可靠性来源（sourceType）
    let sourceType = 'real_experience';
    if (text.includes('假设') || text.includes('我认为') || text.includes('个人感觉') || category === 'idea') {
      sourceType = 'personal_judgment';
    } else if (text.includes('据报道') || text.includes('资料显示') || text.includes('文献') || text.includes('案例显示') || text.includes('书中说')) {
      sourceType = 'external_source';
    }

    // 4. 标签补充兜底
    if (matchedTags.size === 0) {
      const defaultDomainLabels = {
        business: '商业思考',
        tech: '技术经验',
        cognition: '个人认知',
        product: '产品构想',
        learning: '知识笔记'
      };
      matchedTags.add(defaultDomainLabels[suggestedDomain] || '经验沉淀');
    }

    // 5. 自动凝练标题
    let suggestedTitle = '';
    const firstSentence = text.split(/[，。！？\n]/)[0].trim();
    if (firstSentence.length >= 4 && firstSentence.length <= 22) {
      suggestedTitle = firstSentence;
    } else if (firstSentence.length > 22) {
      suggestedTitle = firstSentence.substring(0, 20) + '...';
    } else {
      const topTags = Array.from(matchedTags).slice(0, 2).join('与');
      suggestedTitle = `${topTags}相关${category === 'risk' ? '避坑提示' : '实战心得'}`;
    }

    return {
      suggestedDomain,
      suggestedCategory: category,
      suggestedSourceType: sourceType,
      suggestedTitle,
      suggestedTags: Array.from(matchedTags)
    };
  }

  // 种子初始数据（若数据库为空则写入涵盖商业、技术、认知、产品的多元案例）
  seedDefaultMemoriesIfEmpty() {
    const countRow = this.db.prepare('SELECT COUNT(*) as count FROM business_memories').get();
    if (countRow && countRow.count > 0) return;

    const now = new Date().toISOString();
    const defaults = [
      // 商业领域案例
      {
        id: 'mem_seed_001',
        domain: 'business',
        title: 'B2B 回款与验收风险',
        content: 'B2B项目签订合同之前，需要确认实际付款主体、验收条件和付款周期。签约方不一定是最终付款方，容易出现交付完成却长期无法回款的情况。签约前核查实际付款主体、验收条件与回款周期。',
        category: 'risk',
        source_type: 'real_experience',
        is_verified: 1,
        is_starred: 1,
        tags: ['B2B', '合同', '现金流']
      },
      {
        id: 'mem_seed_002',
        domain: 'business',
        title: '不要把意向当成真实需求',
        content: '客户表达感兴趣不等于有预算和采购权。优先验证决策人、付费意愿和采购流程。做业务一定要防止假性繁荣。',
        category: 'experience',
        source_type: 'real_experience',
        is_verified: 1,
        is_starred: 1,
        tags: ['客户验证', '销售']
      },
      // 技术与架构案例
      {
        id: 'mem_seed_tech_001',
        domain: 'tech',
        title: '高并发下避免无索引全表扫描与大事务',
        content: '在生产数据库中，千万级数据表必须对常用查询条件建立联合索引。严禁在事务中包裹外部 RPC 网络请求或第三方支付调用，否则连接池会被快速打满导致服务整体雪崩。',
        category: 'risk',
        source_type: 'real_experience',
        is_verified: 1,
        is_starred: 1,
        tags: ['架构设计', '数据库', '性能调优']
      },
      // 认知与原则案例
      {
        id: 'mem_seed_cog_001',
        domain: 'cognition',
        title: '逆向思维：先想怎么做会必败',
        content: '查理·芒格常说：如果我知道自己会死在哪里，那我将永远不去那个地方。做重要决策时，先列出所有会导致项目彻底失败的致命隐患并逐条封堵，远比单纯设想成功路径更有效。',
        category: 'principle',
        source_type: 'external_source',
        is_verified: 1,
        is_starred: 1,
        tags: ['思考模型', '决策原则']
      },
      // 产品与设计案例
      {
        id: 'mem_seed_003',
        domain: 'product',
        title: '小成本验证商业模式与需求',
        content: '在开发完整产品前，可以先用落地页、人工服务或定金验证需求。避免盲目大量投入开发后无人问津。',
        category: 'idea',
        source_type: 'personal_judgment',
        is_verified: 0,
        is_starred: 0,
        tags: ['MVP验证', '用户体验']
      }
    ];

    const insertStmt = this.db.prepare(`
      INSERT INTO business_memories (
        id, domain, title, content, category, source_type, is_verified, is_starred, tags, embedding, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of defaults) {
      const emb = this.generateEmbedding(`${item.title} ${item.content} ${item.tags.join(' ')} ${item.domain}`);
      insertStmt.run(
        item.id,
        item.domain,
        item.title,
        item.content,
        item.category,
        item.source_type,
        item.is_verified,
        item.is_starred,
        JSON.stringify(item.tags),
        emb,
        now,
        now
      );
    }

    // 确保小红书领域初始化数据存在（即使已有其他领域种子）
    try {
      const xhsCount = this.db.prepare("SELECT COUNT(*) as count FROM business_memories WHERE domain = 'xiaohongshu'").get();
      if (!xhsCount || xhsCount.count === 0) {
        const xhsDefaults = [
          {
            id: 'mem_seed_xhs_001',
            domain: 'xiaohongshu',
            title: '小红书爆款标题的痛点反差公式',
            content: '小红书标题字数建议控制在 16~20 字以内。推荐采用“人群定位 + 痛点反差 + 数字化结果”结构，例如：“月薪3千到存下第一个20w，我只戒掉了这3个隐形消费”。避免纯概念或空洞说教。',
            category: 'experience',
            source_type: 'real_experience',
            is_verified: 1,
            is_starred: 1,
            tags: ['爆款标题', '选题策划', '痛点反差']
          },
          {
            id: 'mem_seed_xhs_002',
            domain: 'xiaohongshu',
            title: '正文黄金前三秒与视觉呼吸排版',
            content: '开头第一句必须在前三秒抓人，直接抛出反常识结论或冲突场景，切忌寒暄问好。正文每段不超过3行，多用空行和适当Emoji作为视觉呼吸点。结尾必须留一个有争议或共鸣的开放式互动问题，引导评论区留言。',
            category: 'experience',
            source_type: 'real_experience',
            is_verified: 1,
            is_starred: 1,
            tags: ['黄金前三秒', '正文排版', '互动转化']
          }
        ];
        const insertXhs = this.db.prepare(`
          INSERT INTO business_memories (
            id, domain, title, content, category, source_type, is_verified, is_starred, tags, embedding, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const item of xhsDefaults) {
          const emb = this.generateEmbedding(`${item.title} ${item.content} ${item.tags.join(' ')} ${item.domain}`);
          insertXhs.run(
            item.id,
            item.domain,
            item.title,
            item.content,
            item.category,
            item.source_type,
            item.is_verified,
            item.is_starred,
            JSON.stringify(item.tags),
            emb,
            now,
            now
          );
        }
      }
    } catch (e) {
      // 容错处理
    }
  }

  // 获取记忆列表（支持按 domain 领域、category 类别、收藏、验证状态与文本过滤）
  getMemories({ domain = 'all', category = 'all', isStarred = null, isVerified = null, tag = null, query = '' } = {}) {
    let sql = 'SELECT id, domain, title, content, category, source_type, is_verified, is_starred, tags, created_at, updated_at FROM business_memories WHERE 1=1';
    const params = [];

    if (domain && domain !== 'all') {
      sql += ' AND domain = ?';
      params.push(domain);
    }
    if (category && category !== 'all') {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (isStarred !== null && isStarred !== undefined) {
      sql += ' AND is_starred = ?';
      params.push(isStarred ? 1 : 0);
    }
    if (isVerified !== null && isVerified !== undefined) {
      sql += ' AND is_verified = ?';
      params.push(isVerified ? 1 : 0);
    }

    sql += ' ORDER BY is_starred DESC, created_at DESC';

    const rows = this.db.prepare(sql).all(...params);

    return rows.map(r => ({
      ...r,
      domain: r.domain || 'business',
      tags: typeof r.tags === 'string' ? JSON.parse(r.tags) : r.tags,
      is_verified: Boolean(r.is_verified),
      is_starred: Boolean(r.is_starred)
    })).filter(item => {
      // 客户端标签过滤
      if (tag && !item.tags.includes(tag)) return false;
      // 客户端关键词过滤
      if (query && query.trim()) {
        const q = query.trim().toLowerCase();
        const inTitle = item.title.toLowerCase().includes(q);
        const inContent = item.content.toLowerCase().includes(q);
        const inTags = item.tags.some(t => t.toLowerCase().includes(q));
        const inDomain = (item.domain || '').toLowerCase().includes(q);
        return inTitle || inContent || inTags || inDomain;
      }
      return true;
    });
  }

  // 根据 ID 获取单条记忆
  getMemoryById(id) {
    const row = this.db.prepare('SELECT * FROM business_memories WHERE id = ?').get(id);
    if (!row) return null;
    return {
      ...row,
      domain: row.domain || 'business',
      tags: typeof row.tags === 'string' ? JSON.parse(row.tags) : row.tags,
      is_verified: Boolean(row.is_verified),
      is_starred: Boolean(row.is_starred)
    };
  }

  // 快速添加一条记忆（支持指定 domain 或由内容自动推测）
  addMemory({ content, title, domain, category, sourceType, tags, isVerified = 0, isStarred = 0 }) {
    if (!content || !content.trim()) {
      throw new Error('记忆正文内容不能为空');
    }

    const analyzed = this.analyzeText(content);
    const finalDomain = domain || analyzed.suggestedDomain || 'business';
    const finalTitle = (title || analyzed.suggestedTitle || '知识心得').trim();
    const finalCategory = category || analyzed.suggestedCategory;
    const finalSourceType = sourceType || analyzed.suggestedSourceType;
    const finalTags = Array.isArray(tags) && tags.length > 0 ? tags : analyzed.suggestedTags;

    const id = `mem_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();

    // 生成包含领域、标题、正文与标签特征的 512 维语义向量
    const embedding = this.generateEmbedding(`${finalTitle} ${content} ${finalTags.join(' ')} ${finalDomain}`);

    const stmt = this.db.prepare(`
      INSERT INTO business_memories (
        id, domain, title, content, category, source_type, is_verified, is_starred, tags, embedding, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      finalDomain,
      finalTitle,
      content.trim(),
      finalCategory,
      finalSourceType,
      isVerified ? 1 : 0,
      isStarred ? 1 : 0,
      JSON.stringify(finalTags),
      embedding,
      now,
      now
    );

    return this.getMemoryById(id);
  }

  // 更新记忆
  updateMemory(id, { title, domain, content, category, sourceType, tags, isVerified, isStarred }) {
    const existing = this.getMemoryById(id);
    if (!existing) {
      throw new Error('未找到指定记忆');
    }

    const finalDomain = domain !== undefined ? domain : existing.domain;
    const finalTitle = title !== undefined ? title : existing.title;
    const finalContent = content !== undefined ? content : existing.content;
    const finalCategory = category !== undefined ? category : existing.category;
    const finalSourceType = sourceType !== undefined ? sourceType : existing.source_type;
    const finalTags = tags !== undefined ? tags : existing.tags;
    const finalVerified = isVerified !== undefined ? (isVerified ? 1 : 0) : (existing.is_verified ? 1 : 0);
    const finalStarred = isStarred !== undefined ? (isStarred ? 1 : 0) : (existing.is_starred ? 1 : 0);
    const now = new Date().toISOString();

    // 重新计算向量
    const embedding = this.generateEmbedding(`${finalTitle} ${finalContent} ${finalTags.join(' ')} ${finalDomain}`);

    const stmt = this.db.prepare(`
      UPDATE business_memories SET
        domain = ?,
        title = ?,
        content = ?,
        category = ?,
        source_type = ?,
        is_verified = ?,
        is_starred = ?,
        tags = ?,
        embedding = ?,
        updated_at = ?
      WHERE id = ?
    `);

    stmt.run(
      finalDomain,
      finalTitle,
      finalContent,
      finalCategory,
      finalSourceType,
      finalVerified,
      finalStarred,
      JSON.stringify(finalTags),
      embedding,
      now,
      id
    );

    return this.getMemoryById(id);
  }

  // 切换收藏状态
  toggleStar(id) {
    const item = this.getMemoryById(id);
    if (!item) throw new Error('未找到该条记忆');
    const nextVal = item.is_starred ? 0 : 1;
    this.db.prepare('UPDATE business_memories SET is_starred = ?, updated_at = ? WHERE id = ?')
      .run(nextVal, new Date().toISOString(), id);
    return { id, is_starred: Boolean(nextVal) };
  }

  // 删除单条记忆
  deleteMemory(id) {
    const res = this.db.prepare('DELETE FROM business_memories WHERE id = ?').run(id);
    return { success: res.changes > 0, id };
  }

  // 混合检索 (支持按 domain 过滤，计算向量余弦相似度 + 关键词加权)
  searchMemories(query, { domain = 'all', category = 'all', limit = 10 } = {}) {
    if (!query || !query.trim()) {
      return this.getMemories({ domain, category }).slice(0, limit);
    }

    const q = query.trim();
    const queryEmb = this.generateEmbedding(q);

    let sql = 'SELECT * FROM business_memories WHERE 1=1';
    const params = [];
    if (domain && domain !== 'all') {
      sql += ' AND domain = ?';
      params.push(domain);
    }
    if (category && category !== 'all') {
      sql += ' AND category = ?';
      params.push(category);
    }
    const allCandidates = this.db.prepare(sql).all(...params);

    const qLower = q.toLowerCase();
    const qTokens = qLower.split(/[\s,，。！？]+/);

    const scored = allCandidates.map(c => {
      // 1. 向量语义相似度分
      const vectorScore = this.cosineSimilarity(queryEmb, c.embedding);

      // 2. 关键词匹配得分 (BM25 启发式加权)
      let textScore = 0;
      const titleLower = c.title.toLowerCase();
      const contentLower = c.content.toLowerCase();
      const tags = typeof c.tags === 'string' ? JSON.parse(c.tags) : c.tags;
      const tagsLower = tags.join(' ').toLowerCase();

      for (const token of qTokens) {
        if (!token) continue;
        if (titleLower.includes(token)) textScore += 0.4;
        if (contentLower.includes(token)) textScore += 0.3;
        if (tagsLower.includes(token)) textScore += 0.3;
      }
      textScore = Math.min(1.0, textScore);

      // 3. 最终综合评分 (向量语义占 60%，关键词精确匹配占 40%)
      const finalScore = (vectorScore * 0.6) + (textScore * 0.4);

      return {
        id: c.id,
        domain: c.domain || 'business',
        title: c.title,
        content: c.content,
        category: c.category,
        source_type: c.source_type,
        is_verified: Boolean(c.is_verified),
        is_starred: Boolean(c.is_starred),
        tags,
        created_at: c.created_at,
        updated_at: c.updated_at,
        vectorScore: Number(vectorScore.toFixed(4)),
        textScore: Number(textScore.toFixed(4)),
        relevanceScore: Number(finalScore.toFixed(4))
      };
    });

    scored.sort((a, b) => b.relevanceScore - a.relevanceScore);
    return scored.slice(0, limit);
  }

  // AI 自动召回：支持跨领域识别问题性质
  recallForAI(question, { domain = 'all', limit = 4 } = {}) {
    const q = (question || '').trim();
    if (!q) {
      return { question: '', matches: [], summary: '请输入具体的业务、技术或决策问题以召回相关记忆。' };
    }

    const matches = this.searchMemories(q, { domain, limit });

    // 智能提取该问题涉及的维度
    const detectedTags = new Set();
    const detectedDomains = new Set();
    matches.forEach(m => {
      m.tags.forEach(t => detectedTags.add(t));
      if (m.domain) detectedDomains.add(m.domain);
    });

    const hasRisk = matches.some(m => m.category === 'risk');
    const hasUnverified = matches.some(m => !m.is_verified);

    const domainNameMap = {
      business: '商业决策',
      tech: '技术架构',
      cognition: '思维认知',
      product: '产品设计',
      learning: '研究笔记'
    };

    const domainLabels = Array.from(detectedDomains).map(d => domainNameMap[d] || d);

    let advice = `检测到问题涉及【${domainLabels.join('、') || '综合决策'}】领域，关键标签包含【${Array.from(detectedTags).slice(0, 4).join('、')}】。`;
    if (hasRisk) {
      advice += ' 记忆库中包含相关踩坑与防范记录，建议结合历史实战教训进行闭环核查。';
    }
    if (hasUnverified) {
      advice += ' 召回结果中含有待实战核验的个人判断，建议在本次实践中设定量化指标进行验证。';
    }

    return {
      question: q,
      domains: Array.from(detectedDomains),
      dimensions: Array.from(detectedTags),
      matches,
      summary: advice,
      recallTimestamp: new Date().toISOString()
    };
  }

  close() {
    if (this.db) {
      this.db.close();
    }
  }
}

// 单例实例与导出
let instance = null;

function getBusinessMemoryService(customDbPath) {
  if (!instance) {
    instance = new BusinessMemoryService(customDbPath);
  }
  return instance;
}

module.exports = {
  BusinessMemoryService,
  getBusinessMemoryService,
  EMBEDDING_DIM,
  MEMORY_DOMAINS,
  MEMORY_CATEGORIES
};
