/**
 * 自媒体与小红书核心内容分类标签库与 Laya 语义匹配置信度引擎
 */

export interface ContentTag {
  id: string;
  name: string;
  icon: string;
  desc: string;
  keywords: string[];
}

export interface TagDefinition {
  minConfidence?: number;
  id: string;
  name: string;
  parent: string;
  description: string;
  exclude: string;
  examples: string;
}
export const tagPath = (tag: TagDefinition) => tag.parent ? `${tag.parent} / ${tag.name}` : tag.name;
const taxonomyKey = 'social_tag_definitions_v2';
export function loadTagDefinitions(): TagDefinition[] {
  try { const saved = JSON.parse(localStorage.getItem(taxonomyKey) || 'null'); if (Array.isArray(saved) && saved.every(t => t && typeof t.id === 'string' && typeof t.name === 'string' && typeof t.parent === 'string' && typeof t.description === 'string' && typeof t.exclude === 'string' && typeof t.examples === 'string')) return saved; } catch { /* use defaults */ }
  const children: Record<string, string[]> = {
    科技: ['AI', '前端开发', '后端开发', '移动开发', '游戏开发', '数据工程', '云原生与运维', '网络安全', '开源工具', '科技产业'],
    财经: ['投资理财', '股票市场', '商业与创业', '宏观经济'], 体育: ['健身训练', '球类运动', '户外运动', '体育赛事'],
    数码: ['手机平板', '电脑硬件', '摄影器材', '智能设备'], 职场: ['求职面试', '职业发展', '沟通管理', '职场权益'],
    美食: ['家常烹饪', '探店美食', '甜品烘焙', '地方风味'], 生活: ['家居收纳', '日常生活', '旅行', '宠物'],
    时尚: ['穿搭', '美妆', '护肤', '时尚趋势'], 汽车: ['新能源汽车', '汽车评测', '用车养护', '自驾出行'],
    教育: ['考试备考', '语言学习', '读书', '学习方法'],
  };
  const tech: Record<string, [string,string,string]> = {
    AI: ['以人工智能模型、智能体、生成式AI工具及其实际应用为核心。', '仅宣传带AI功能的硬件，或顺带提及AI而无实质内容。', '大模型部署；Agent工作流；AI辅助开发'],
    前端开发: ['Web页面、浏览器端应用、React/Vue、HTML/CSS、交互实现及前端性能。', '纯服务端接口、数据库管理，或只有工具使用没有前端实现。', 'React组件开发；Vue性能优化'],
    后端开发: ['服务端接口、业务逻辑、数据库访问、分布式服务与后端架构。', '纯页面样式或只介绍产品功能。', 'API设计；数据库事务'],
    移动开发: ['Android、iOS、Flutter及跨平台移动应用开发。', '仅手机购买、开箱和使用体验。', 'Flutter应用；Swift界面'],
    游戏开发: ['游戏引擎、玩法实现、渲染与游戏开发工具，包括LayaAir、Unity、Cocos。', '游戏攻略、赛事和纯游玩体验。', 'LayaAir场景开发；Unity脚本'],
    数据工程: ['数据采集处理、ETL、数据仓库、分析管道与数据平台。', '只展示结论而没有数据处理方法。', '数据清洗；数据管道'],
    云原生与运维: ['云部署、容器、Kubernetes、CI/CD、监控和系统运维。', '纯应用操作或消费电子评测。', 'Docker部署；故障排查'],
    网络安全: ['漏洞分析、攻防原理、身份认证、隐私与系统安全防护。', '只有安全新闻标题而缺少相关内容。', '漏洞修复；权限设计'],
    开源工具: ['开源项目介绍、安装、使用与技术分析，核心是工具本身。', '只附带GitHub链接或泛泛提及开源。', '开源项目实测；开发工具配置'],
    科技产业: ['科技企业、产业趋势、技术政策与行业发展。', '纯编程教程、单一产品开箱或股票买卖建议。', '芯片产业趋势；科技企业动态'],
  };
  const defaults = PRESET_TAGS.flatMap(p => children[p.name].map((name,i) => ({id:`${p.id}-${i}`,name,parent:p.name,description:tech[name]?.[0] || `以${name}为核心主题，属于${p.name}领域。应有具体事实、方法或经验。`,exclude:tech[name]?.[1] || '仅顺带提及名称、无实质相关内容不收录。',examples:tech[name]?.[2] || ''})));
  try {
    const legacy=JSON.parse(localStorage.getItem('social_active_tags_v1')||'[]');
    if(Array.isArray(legacy)) for(const name of legacy) if(typeof name==='string'&&!PRESET_TAGS.some(t=>t.name===name)&&!defaults.some(t=>tagPath(t)===name)) defaults.push({id:`legacy-${defaults.length}`,name,parent:'',description:`以${name}为核心主题。`,exclude:'仅顺带提及不收录。',examples:''});
  } catch { /* keep preset definitions */ }
  return defaults;
}
export function saveTagDefinitions(tags: TagDefinition[]) { localStorage.setItem(taxonomyKey, JSON.stringify(tags)); }
export function expandTagSelection(names: string[], definitions: TagDefinition[]): string[] {
  return [...new Set(names.flatMap(name => definitions.some(d=>tagPath(d)===name) ? [name] : definitions.some(d=>d.parent===name) ? definitions.filter(d=>d.parent===name).map(tagPath) : [name]))];
}

/** 预设 10 大核心垂类标签库（数量适配 Laya 快速判定最佳置信度） */
export const PRESET_TAGS: ContentTag[] = [
  {
    id: 'tech',
    name: '科技',
    icon: '💻',
    desc: 'AI前沿、编程开发、算法架构、开源工具、效率软件',
    keywords: [
      'ai', '人工智能', '大模型', '编程', '代码', 'python', '算法', '开源', 'github',
      'agent', 'chatgpt', 'claude', 'deepseek', '软件', '研发', '前端', '后端', '科技',
      '开发者', '自动化', '算力', '系统', '极客'
    ],
  },
  {
    id: 'finance',
    name: '财经',
    icon: '📈',
    desc: '商业模式、投资理财、副业搞钱、A股财报、创业思维',
    keywords: [
      '商业', '理财', '搞钱', '副业', '投资', '股票', 'a股', '大盘', '基金', '资产',
      '创业', '赚钱', '大佬', '年化', '收益', '利润', '商业模式', '金融', '上市',
      '暴富', '财富', '买卖', '估值', '现金流', '同行思维', '为自己工作', '副业思维'
    ],
  },
  {
    id: 'sports',
    name: '体育',
    icon: '⚽',
    desc: '健身塑形、户外运动、球类竞速、跑步骑行、体能训练',
    keywords: [
      '健身', '运动', '减脂', '增肌', '跑步', '球', '足球', '篮球', '网球', '羽毛球',
      '马拉松', '骑行', '徒步', '登山', '力量训练', '瑜伽', '普拉提', '体能', '核心',
      '运动装备', '赛事', '训练营'
    ],
  },
  {
    id: 'digital',
    name: '数码',
    icon: '📱',
    desc: '手机电脑、智能外设、摄影相机、极客硬件测评',
    keywords: [
      '手机', '电脑', '显卡', '笔记本', '相机', '外设', '数码', '测评', '开箱', 'ipad',
      'mac', '屏幕', '耳机', '音响', '芯片', '旗舰', '配置', '体验', '摄影器材', '镜头'
    ],
  },
  {
    id: 'career',
    name: '职场',
    icon: '💼',
    desc: '求职简历、晋升认知、沟通汇报、面试技巧、管理心得',
    keywords: [
      '职场', '求职', '面试', '工作', '薪资', '简历', '打工', '升职', '汇报', '管理',
      '跳槽', '转行', 'hr', '沟通', '职场认知', '复盘', '项目管理', '离职', '劳动法'
    ],
  },
  {
    id: 'food',
    name: '美食',
    icon: '🍳',
    desc: '探店寻味、家常烹饪、甜品烘焙、地方风味美食',
    keywords: [
      '美食', '做饭', '好吃', '菜谱', '做菜', '烹饪', '小吃', '餐厅', '味道', '早餐',
      '午餐', '晚餐', '烘焙', '蛋糕', '下饭菜', '探店', '火锅', '奶茶', '调料', '厨房'
    ],
  },
  {
    id: 'life',
    name: '生活',
    icon: '🏡',
    desc: '家居好物、空间收纳、日常生活随笔、极简生活',
    keywords: [
      '生活', '日常', '家里', '好物', '家居', '收纳', '房间', '幸福感', '断舍离',
      '租房', '日记', '周末', '独居', '治愈', '绿植', '摆件', '生活美学'
    ],
  },
  {
    id: 'fashion',
    name: '时尚',
    icon: '✨',
    desc: '穿搭指南、美妆护肤、风格搭配、流行趋势',
    keywords: [
      '穿搭', '护肤', '美妆', '口红', '衣服', '显瘦', '发型', '搭配', '时尚', 'OOTD',
      '高级感', '首饰', '包包', '复古', '彩妆', '防晒', '抗老', '香水'
    ],
  },
  {
    id: 'auto',
    name: '汽车',
    icon: '🚗',
    desc: '新能源汽车、驾控评测、自驾出行、汽车科技',
    keywords: [
      '汽车', '车', '新能源', '续航', 'suv', '试驾', '提车', '驾驶', '智驾', '车机',
      '自驾游', '底盘', '动力', '电车', '比亚迪', '特斯拉', '内饰', '保养'
    ],
  },
  {
    id: 'edu',
    name: '教育',
    icon: '📚',
    desc: '考研考公、自我精进、深度读书、高效学习干货',
    keywords: [
      '学习', '读书', '考研', '考公', '知识', '干货', '笔记', '英语', '备考', '教育',
      '思维模型', '自律', '效率', '书单', '认知', '上岸', '方法论', '时间管理'
    ],
  },
];

export interface TagConfidenceResult {
  bestTag: ContentTag;
  confidence: number; // 0 ~ 100
  rankings: { tag: ContentTag; confidence: number }[];
  summary: string;
}

const STORAGE_KEY = 'social_active_tags_v1';

/** 读取本地选中的标签列表（默认勾选全部预设标签） */
export function loadActiveTagNames(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.every(n=>typeof n==='string')) {
        return parsed;
      }
    }
  } catch {
    // 忽略异常
  }
  return PRESET_TAGS.map((t) => t.name);
}

/** 持久化选中的标签列表 */
export function saveActiveTagNames(tags: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tags));
  } catch {
    // 忽略异常
  }
}

/** 只读取后台已保存的 Laya 结果；渲染和轮询不触发计算。 */
export function matchBestTag(
  note: { title?: string; preview?: string; tags?: string[]; match?: any },
  activeTagNames: string[] = []
): TagConfidenceResult | null {
  if (!['native-label-v1','hierarchical-label-v2','hierarchical-label-v3'].includes(note.match?.rubricVersion)) return null;
  const topics = note.match?.topics;
  if (!Array.isArray(topics)) return null;
  const rankings = topics.filter((t: any) =>
    typeof t.topic === 'string' && Number.isFinite(t.confidence) && t.confidence >= 0 && t.confidence <= 1 &&
    (activeTagNames.length === 0 || activeTagNames.includes(t.topic))
  ).map((t: any) => ({
    tag: PRESET_TAGS.find(tag => tag.name === t.topic) || {id:t.id||t.topic,name:t.topic,icon:'🏷️',desc:t.description||'',keywords:[]},
    confidence: Math.round(t.confidence * 1000) / 10,
  })).sort((a: any,b: any) => b.confidence - a.confidence);
  const best = rankings[0];
  return best ? { bestTag:best.tag,confidence:best.confidence,rankings,summary:'已保存的 Laya 标签匹配结果' } : null;
}

/** 判断是否已完成 Laya 语义研判，但内容与预设候选标签均不契合 */
export function isTagMatchEvaluatedNone(note?: { match?: any } | null): boolean {
  if (!note?.match) return false;
  return Boolean(
    ['native-label-v1','hierarchical-label-v2','hierarchical-label-v3'].includes(note.match.rubricVersion) && note.match.choice !== 'uncertain' &&
    (note.match.choice === 'none' ||
      note.match.bestTopic === null ||
      (note.match.status === 'matched' && (!note.match.topics || note.match.topics.length === 0)) ||
      (note.match.reason && String(note.match.reason).includes('未选择任何候选标签')))
  );
}
