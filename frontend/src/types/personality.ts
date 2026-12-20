/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 性格测试聚合大厅与多维度测评体系数据模型
 */

export type TestCategory = 'all' | 'personality' | 'career' | 'mind' | 'relation';

/** 测试元信息 */
export interface TestMeta {
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<TestCategory, 'all'>;
  categoryLabel: string;
  rating: number;
  questionsCount: number;
  durationMinutes: number;
  participantsCount: number;
  tags: string[];
  coverGradient: string;
  iconName: string;
  description: string;
  dimensions: string[];
  theoryBackground: string;
  highlightTag?: string;
}

/** 分类过滤器定义 */
export interface TestCategoryFilter {
  id: TestCategory;
  label: string;
  count?: number;
}

/** 通用测评选项 */
export interface UnifiedOption {
  text: string;
  dimension: string;
  score?: number;
  value?: string;
}

/** 通用测评题目 */
export interface UnifiedQuestion {
  id: number;
  question: string;
  category: string;
  options: UnifiedOption[];
}

/** 通用测评结果画像 */
export interface UnifiedResultProfile {
  type: string;
  name: string;
  nickname: string;
  badgeColor: string;
  traits: string[];
  strengths: string[];
  careerSuggestions: string[];
  workStyle: string;
  representativeQuote: string;
  radarScores?: { label: string; score: number; fullMark: number }[];
  advice?: string;
}

// ============================================================================
// 1. 聚合测评目录清单 (TEST_CATALOG)
// ============================================================================
export const TEST_CATALOG: TestMeta[] = [
  {
    id: 'mbti',
    title: 'MBTI 16型职业性格与优势测评',
    subtitle: '洞察个人认知模型与底层决策逻辑，精准定位核心职场优势与最佳发展路径',
    category: 'personality',
    categoryLabel: '人格特质',
    rating: 9.9,
    questionsCount: 12,
    durationMinutes: 3,
    participantsCount: 384200,
    tags: ['#MBTI 16型人格', '#职场优势', '#认知模型', '#职业锚定'],
    coverGradient: 'from-[#0131CD] to-[#0131CD]',
    iconName: 'Brain',
    description: '基于迈尔斯-布里格斯类型指标，从能量来源、信息获取、决策方式、生活行动四大维度剖析个人潜能。',
    dimensions: ['内倾I / 外倾E', '感觉S / 直觉N', '思考T / 情感F', '判断J / 感知P'],
    theoryBackground: '荣格心理类型学（Carl Jung）与迈尔斯-布里格斯认知理论',
    highlightTag: '最受欢迎',
  },
  {
    id: 'disc',
    title: 'DISC 职场行为风格与团队协作测验',
    subtitle: '测定你在压力与常态下的沟通风格、领导力倾向与团队角色定位',
    category: 'career',
    categoryLabel: '职场潜能',
    rating: 9.8,
    questionsCount: 12,
    durationMinutes: 3,
    participantsCount: 219600,
    tags: ['#职场DISC', '#领导力', '#团队协同', '#行为风格'],
    coverGradient: 'from-[#0131CD] to-[#0131CD]',
    iconName: 'Compass',
    description: '通过支配型(D)、影响型(I)、稳健型(S)、服从型(C)四个象限，全方位评估职场处事与人际协同特质。',
    dimensions: ['支配力 (D)', '影响力 (I)', '稳健度 (S)', '合规性 (C)'],
    theoryBackground: '威廉·马斯顿（William Moulton Marston）行为心理学理论',
    highlightTag: 'HR必备',
  },
  {
    id: 'bigfive',
    title: 'Big Five 大五人格深度特质全景测评',
    subtitle: '当代心理学界公认信效度最高的人格模型，量化你的五大核心人格维度',
    category: 'personality',
    categoryLabel: '人格特质',
    rating: 9.7,
    questionsCount: 15,
    durationMinutes: 4,
    participantsCount: 167800,
    tags: ['#大五人格', '#心理量表', '#学术公认', '#潜能评估'],
    coverGradient: 'from-[#0131CD] to-[#0131CD]',
    iconName: 'Target',
    description: '评估开放性、尽责性、外倾性、宜人性与神经质五大特质，是国际学术界最推崇的综合人格指标。',
    dimensions: ['开放性 (O)', '尽责性 (C)', '外倾性 (E)', '宜人性 (A)', '神经质 (N)'],
    theoryBackground: '科斯塔与麦克雷（Costa & McCrae）五因素模型（FFM）',
    highlightTag: '高信度学术级',
  },
  {
    id: 'eq',
    title: 'EQ 情绪智力与职场心智韧性测评',
    subtitle: '探究情绪感知、自我调节、同理共情与逆境复原力的核心心智结构',
    category: 'mind',
    categoryLabel: '心智情商',
    rating: 9.6,
    questionsCount: 12,
    durationMinutes: 3,
    participantsCount: 142300,
    tags: ['#情商心智', '#抗压韧性', '#情绪觉察', '#同理心'],
    coverGradient: 'from-[#B9FC01] to-[#080F35]',
    iconName: 'Zap',
    description: '评估情商四维度：自我觉察、情绪管理、社会感知与人际协调，助你在复杂职场关系中游刃有余。',
    dimensions: ['情绪觉察', '压力管理', '同理心', '人际敏锐度'],
    theoryBackground: '丹尼尔·戈尔曼（Daniel Goleman）情商理论模型',
    highlightTag: '心智复原',
  },
  {
    id: 'holland',
    title: '霍兰德 (RIASEC) 职业兴趣倾向测验',
    subtitle: '寻找职业兴趣与个人人格的最佳匹配，指引职业转型与技能深造方向',
    category: 'career',
    categoryLabel: '职场潜能',
    rating: 9.8,
    questionsCount: 12,
    durationMinutes: 3,
    participantsCount: 254100,
    tags: ['#霍兰德职业兴趣', '#职业规划', '#兴趣匹配', '#转行指南'],
    coverGradient: 'from-[#C9C5FF] to-[#080F35]',
    iconName: 'Briefcase',
    description: '通过实用型(R)、研究型(I)、艺术型(A)、社会型(S)、企业型(E)、常规型(C)六维模型寻找人职契合点。',
    dimensions: ['实际型(R)', '研究型(I)', '艺术型(A)', '社会型(S)', '企业型(E)', '常规型(C)'],
    theoryBackground: '约翰·霍兰德（John Holland）人职匹配理论',
    highlightTag: '生涯规划',
  },
  {
    id: 'enneagram',
    title: '九型人格核心动机与驱动力测验',
    subtitle: '直抵深层潜意识渴望与恐惧，洞悉驱动人生选择的终极心理发动机',
    category: 'personality',
    categoryLabel: '人格特质',
    rating: 9.5,
    questionsCount: 12,
    durationMinutes: 3,
    participantsCount: 189200,
    tags: ['#九型人格', '#核心动机', '#潜意识恐惧', '#心灵成长'],
    coverGradient: 'from-[#0131CD] to-[#080F35]',
    iconName: 'Award',
    description: '完美型、助人型、成就型、个人主义型、观察型、忠诚型、活跃型、领袖型、和平型九大核心人格模式。',
    dimensions: ['脑区心智', '心区情感', '腹区本能'],
    theoryBackground: '唐·理查德·里索（Don Richard Riso）九型人格动力学',
    highlightTag: '深层心性',
  },
];

// ============================================================================
// 2. 原版 MBTI 测评题库与画像 (保持高信度 12 题 + 16 型画像库)
// ============================================================================
export type PersonalityDimension = 'E_I' | 'S_N' | 'T_F' | 'J_P';
export type QuestionOption = { text: string; dimension: PersonalityDimension; value: 'E' | 'I' | 'S' | 'N' | 'T' | 'F' | 'J' | 'P' };
export type PersonalityQuestion = { id: number; question: string; category: string; options: [QuestionOption, QuestionOption] };
export type PersonalityResultProfile = UnifiedResultProfile;

export const PERSONALITY_QUESTIONS: PersonalityQuestion[] = [
  {
    id: 1,
    question: '在团队讨论或技术方案评审中，你通常更倾向于：',
    category: '能量来源 (E / I)',
    options: [
      { text: '在交流与头脑风暴中即兴迸发灵感，享受讨论氛围', dimension: 'E_I', value: 'E' },
      { text: '先独自深入思考推演，形成成熟方案后再发表观点', dimension: 'E_I', value: 'I' },
    ],
  },
  {
    id: 2,
    question: '在参加行业大会或团队破冰活动时，你感觉：',
    category: '能量来源 (E / I)',
    options: [
      { text: '与更多不同领域的人结识交流会让你充满活力', dimension: 'E_I', value: 'E' },
      { text: '长时间社交会消耗精力，更渴望回到独立空间深度充能', dimension: 'E_I', value: 'I' },
    ],
  },
  {
    id: 3,
    question: '在面对一个全新的复杂架构或业务需求时，你更关注：',
    category: '信息获取 (S / N)',
    options: [
      { text: '眼前的具体实现细节、现有数据依据与可行性验证', dimension: 'S_N', value: 'S' },
      { text: '长远的全局演进蓝图、底层模式创新与未来可能性', dimension: 'S_N', value: 'N' },
    ],
  },
  {
    id: 4,
    question: '在阅读技术文档或方案报告时，你更容易被什么吸引：',
    category: '信息获取 (S / N)',
    options: [
      { text: '清晰详实的案例、步骤指南与现成代码片段', dimension: 'S_N', value: 'S' },
      { text: '前沿的理论模型、宏观架构图与底层设计哲学', dimension: 'S_N', value: 'N' },
    ],
  },
  {
    id: 5,
    question: '在做关键业务决策或代码重构方案选择时，你通常：',
    category: '决策逻辑 (T / F)',
    options: [
      { text: '严格依照客观逻辑、性能基准与数据指标做理性权衡', dimension: 'T_F', value: 'T' },
      { text: '充分考虑团队感受、协作体验与各方接受度做综合权衡', dimension: 'T_F', value: 'F' },
    ],
  },
  {
    id: 6,
    question: '当同事的工作产出存在明显缺陷需要指出时，你倾向于：',
    category: '决策逻辑 (T / F)',
    options: [
      { text: '直击核心问题本质，客观清晰地列出改进标准', dimension: 'T_F', value: 'T' },
      { text: '先肯定对方的付出与闪光点，再温和提出优化建议', dimension: 'T_F', value: 'F' },
    ],
  },
  {
    id: 7,
    question: '对于日常的工作节奏与项目推进，你更喜欢：',
    category: '行动方式 (J / P)',
    options: [
      { text: '提前制定清晰的时间表与里程碑，按部就班推进', dimension: 'J_P', value: 'J' },
      { text: '保持敏捷灵活，随变化随时调整，享受自如应对未知', dimension: 'J_P', value: 'P' },
    ],
  },
  {
    id: 8,
    question: '面对临近截止日期的任务，你的常态是：',
    category: '行动方式 (J / P)',
    options: [
      { text: '提前留足冗余缓冲期，尽早交付以确保心中踏实', dimension: 'J_P', value: 'J' },
      { text: '在临近节点的高压下往往能激发最强爆发力与专注度', dimension: 'J_P', value: 'P' },
    ],
  },
  {
    id: 9,
    question: '度过了一个紧张的高强度工作周后，周末你更倾向于：',
    category: '能量来源 (E / I)',
    options: [
      { text: '约上朋友聚会或去户外探索新鲜事物', dimension: 'E_I', value: 'E' },
      { text: '在家安静阅读、钻研技术或静享独处时光', dimension: 'E_I', value: 'I' },
    ],
  },
  {
    id: 10,
    question: '在解决技术难题时，你更容易依靠：',
    category: '信息获取 (S / N)',
    options: [
      { text: '过往积累的成熟经验与经过充分验证的成熟方案', dimension: 'S_N', value: 'S' },
      { text: '直觉洞察与跳跃式跨界联想，尝试探索全新范式', dimension: 'S_N', value: 'N' },
    ],
  },
  {
    id: 11,
    question: '当团队发生技术路线分歧时，你更看重：',
    category: '决策逻辑 (T / F)',
    options: [
      { text: '方案在技术架构上的最优解与终极正确性', dimension: 'T_F', value: 'T' },
      { text: '整个团队的共识凝聚力与协同推进的顺畅度', dimension: 'T_F', value: 'F' },
    ],
  },
  {
    id: 12,
    question: '在开启一项全新研发项目前，你通常会：',
    category: '行动方式 (J / P)',
    options: [
      { text: '先搭建好完善的工程脚手架、规范流程与排期清单', dimension: 'J_P', value: 'J' },
      { text: '快速写出最小可行性原型（MVP），在演进中逐步完善', dimension: 'J_P', value: 'P' },
    ],
  },
];

export const PERSONALITY_PROFILES: Record<string, PersonalityResultProfile> = {
  INTJ: {
    type: 'INTJ',
    name: '战略家 · 建筑师',
    nickname: '顶层架构推演者',
    badgeColor: '#0131CD',
    traits: ['宏观推演', '理性敏锐', '追求极致', '战略定力'],
    strengths: ['具备穿透表象的顶层架构设计能力', '逻辑严密，抗压推演能力极强', '目标导向，执行战略意志坚定'],
    careerSuggestions: ['系统架构师', '战略技术顾问', 'AI 算法研发专家', '核心产品操盘手'],
    workStyle: '极度重视逻辑闭环与长期价值，善于从纷繁复杂的业务中抽象出优雅的底层框架。',
    representativeQuote: '在混沌中建立秩序，用终局思维推演当下。',
  },
  INTP: {
    type: 'INTP',
    name: '思想家 · 逻辑学家',
    nickname: '底层原理探索者',
    badgeColor: '#0131CD',
    traits: ['深度思考', '求真求知', '抽象建模', '创新思辨'],
    strengths: ['擅长攻坚底层底层原理与复杂算法', '对技术本质有极致的求知欲', '能发现隐蔽的逻辑漏洞与创新解法'],
    careerSuggestions: ['底层核心研发工程师', '前沿算法研究员', '技术架构评审专家', '前瞻技术预研专家'],
    workStyle: '沉浸于解决高难度认知挑战，追求理论模型与代码设计的纯粹美感。',
    representativeQuote: '凡未被证明的皆为假设，探索事物最深层的运作机理。',
  },
  ENTJ: {
    type: 'ENTJ',
    name: '指挥官 · 领航者',
    nickname: '技术赋能领军者',
    badgeColor: '#080F35',
    traits: ['果敢决断', '组织号召', '战局掌控', '高效交付'],
    strengths: ['清晰的目标分解与资源调配能力', '在不确定性中迅速决断并推动落地', '极强的领导力与团队赋能心力'],
    careerSuggestions: ['研发总监/CTO', '大型技术项目负责人', '技术产品线操盘手', '创业团队领路人'],
    workStyle: '雷厉风行，以终为始，善于整合资源攻克关键战略高地。',
    representativeQuote: '没有不可攻克的壁垒，用行动将战略蓝图化为现实。',
  },
  ENTP: {
    type: 'ENTP',
    name: '辩论家 · 智多星',
    nickname: '创新跨界破局者',
    badgeColor: '#080F35',
    traits: ['敏锐洞察', '跨界联想', '破局创新', '敏捷应变'],
    strengths: ['总能在常规思路外发现奇招突破口', '出色的技术宣讲与方案感染力', '对新技术趋势有极高敏感度'],
    careerSuggestions: ['创新业务产品专家', '技术布道师/Developer Advocate', '解决方案架构师', '技术预研负责人'],
    workStyle: '充满激情与好奇心，擅长在项目初期破冰与技术选型预研。',
    representativeQuote: '打破常规边界，让创新在碰撞中发生。',
  },
  INFJ: {
    type: 'INFJ',
    name: '提倡者 · 引路人',
    nickname: '人文科技洞见者',
    badgeColor: '#080F35',
    traits: ['深度同理', '远见卓识', '价值导向', '专注沉潜'],
    strengths: ['深谙人机交互与用户底层诉求', '兼具理想主义情怀与严谨落地能力', '能为团队注入深远的技术使命感'],
    careerSuggestions: ['用户体验设计架构师', 'AI 伦理与产品向导', '组织技术文化引领者', '高端战略顾问'],
    workStyle: '注重产品对于人与社会的长期正向价值，追求科技与人文的极致交融。',
    representativeQuote: '以科技赋能善意，用洞见点亮前路。',
  },
  INFP: {
    type: 'INFP',
    name: '调停者 · 探索者',
    nickname: '匠心精神践行者',
    badgeColor: '#080F35',
    traits: ['真诚专注', '灵性创造', '匠心执着', '独立思考'],
    strengths: ['极具原创审美与产品细节打磨能力', '对所热爱的技术方向有惊人的专注力', '重视团队氛围的纯粹与真诚'],
    careerSuggestions: ['交互式前端专家', '独立开发者', '技术内容/文档架构师', '设计系统专家'],
    workStyle: '带着匠人精神打磨每一处细节，致力于打造令人愉悦的优雅体验。',
    representativeQuote: '不盲从主流，在热爱中坚守本真。',
  },
  ENFJ: {
    type: 'ENFJ',
    name: '主人公 · 领航导师',
    nickname: '团队凝聚催化剂',
    badgeColor: '#0131CD',
    traits: ['热情感染', '团队共情', '愿景传导', '敏锐协调'],
    strengths: ['卓越的跨部门协同与人际纽带能力', '善于激发团队成员的潜能与信心', '出色的技术沟通与方案汇报能力'],
    careerSuggestions: ['工程效能团队主管', '技术运营总监', '敏捷教练/Scrum Master', '技术合伙人'],
    workStyle: '注重团队生态健康，通过赋能他人来实现整体组织目标的最大化。',
    representativeQuote: '一个人走得快，一群人走得远。',
  },
  ENFP: {
    type: 'ENFP',
    name: '竞选者 · 梦想家',
    nickname: '灵感创意火种',
    badgeColor: '#C9C5FF',
    traits: ['无限活力', '创意无限', '感染力强', '拥抱变化'],
    strengths: ['极强的技术热情与创新感染力', '能快速吸收各领域前沿知识', '善于跨界整合建立全新连接'],
    careerSuggestions: ['创新产品经理', 'AI 交互体验专家', '技术社区领袖', '技术创新策划师'],
    workStyle: '以无穷的好奇心探索未知，善于点燃团队的创新灵感。',
    representativeQuote: '世界广阔无限，永远对下一个可能性心动。',
  },
  ISTJ: {
    type: 'ISTJ',
    name: '物流师 · 磐石守卫',
    nickname: '工程可靠性基石',
    badgeColor: 'rgba(8, 15, 53, 0.86)',
    traits: ['严谨务实', '秩序守护', '高可靠性', '尽职尽责'],
    strengths: ['对系统稳定性与代码规范有极高把控力', '注重数据真实性与可复现性', '踏实可靠，值得团队托付核心重任'],
    careerSuggestions: ['SRE 稳定性专家', '数据库/存储核心专家', '金融级安全架构师', '质量保障负责人'],
    workStyle: '用严谨的工程标准与流程守护系统底线，追求 99.999% 的绝对可靠。',
    representativeQuote: '细微之处见真章，可靠是工程师的最高勋章。',
  },
  ISFJ: {
    type: 'ISFJ',
    name: '守卫者 · 幕后英雄',
    nickname: '温润坚韧支持者',
    badgeColor: '#0131CD',
    traits: ['细致关怀', '踏实笃定', '组织奉献', '忠诚守诺'],
    strengths: ['注重代码规范细节与文档完整度', '善于化解技术负债与工程琐事', '极佳的服务意识与团队支持力'],
    careerSuggestions: ['敏捷项目助理', '工程基础组件工程师', '运维支持专家', 'DevOps 文档与生态治理'],
    workStyle: '默默认真守护团队的每一项工程细节，是大家最安心的后盾。',
    representativeQuote: '把简单的事情做好，就是不简单。',
  },
  ESTJ: {
    type: 'ESTJ',
    name: '总经理 · 执行总监',
    nickname: '高质交付推动机',
    badgeColor: 'rgba(8, 15, 53, 0.72)',
    traits: ['秩序井然', '原则分明', '强执行力', '成果导向'],
    strengths: ['极强的流程管控与交付把控力', '以结果为导向，不拖泥带水', '善于制定标准化工程 SOP'],
    careerSuggestions: ['项目交付经理 (PMO)', '研发运营专家', 'IT 基础设施治理总监', '合规与审计负责人'],
    workStyle: '制定明确标准与赏罚机制，确保每一个交付节点分秒不差。',
    representativeQuote: '用规则保障效率，用执行锁定胜局。',
  },
  ESFJ: {
    type: 'ESFJ',
    name: '执政官 · 协同纽带',
    nickname: '团队活力组织者',
    badgeColor: '#B9FC01',
    traits: ['热情周到', '敏锐察觉', '协作粘合', '以人为本'],
    strengths: ['极佳的上下级与跨团队人际沟通', '善于活跃团队气氛，增强团队归属感', '出色的敏捷迭代组织能力'],
    careerSuggestions: ['敏捷 Scrum Master', '开发者关系（DevRel）', '技术 HR 合作伙伴', '团队文化建设导师'],
    workStyle: '关注团队中每个人的身心状态与工作体验，让团队如齿轮般顺畅运转。',
    representativeQuote: '和谐顺畅的环境，能让每个人发挥最大价值。',
  },
  ISTP: {
    type: 'ISTP',
    name: '鉴赏家 · 硬核极客',
    nickname: '底层故障排查神探',
    badgeColor: '#0131CD',
    traits: ['沉着冷静', '动手力强', '应急排障', '敏锐敏捷'],
    strengths: ['在复杂系统崩溃时沉着排查定位根因', '动手能力强，善于自制提效脚本与工具', '直觉敏锐，不拘泥于形式主义'],
    careerSuggestions: ['底层内核/驱动工程师', '安全渗透工程师', '性能调优专家', '应急响应（Incident Response）专家'],
    workStyle: '行胜于言，直接在终端里用代码和数据说话，享受排查难题的快感。',
    representativeQuote: 'Show me the code，在实践中解决一切问题。',
  },
  ISFP: {
    type: 'ISFP',
    name: '探险家 · 美学匠人',
    nickname: '优雅体验雕琢者',
    badgeColor: '#080F35',
    traits: ['敏锐审美', '随和包容', '体验至上', '活在当下'],
    strengths: ['极强的人机交互美感与动效细节捕捉力', '关注用户微妙的情绪感受', '随和且富有弹性，善于适应变化'],
    careerSuggestions: ['UI/UX 资深设计师', '创意前端动效开发', '游戏互动体验开发', '独立数字化艺术家'],
    workStyle: '以艺术家的眼光审视每一个像素与交互，赋予冰冷代码以温暖与灵动。',
    representativeQuote: '美感不仅是视觉，更是一种直抵心灵的体验。',
  },
  ESTP: {
    type: 'ESTP',
    name: '企业家 · 敏锐突击手',
    nickname: '战机捕捉先锋',
    badgeColor: '#080F35',
    traits: ['敢闯敢拼', '现场决策', '机会敏锐', '务实应变'],
    strengths: ['在快速变化的市场或项目中快速抓住转机', '面对紧急情况敢于承担责任快速试错', '极具说服力与现场感染力'],
    careerSuggestions: ['技术售前与解决方案总监', '早期增长黑客 (Growth Hacker)', '创业项目操盘手', '业务拓展专家'],
    workStyle: '拥抱风险与刺激，擅长在动态实战中攻城略地。',
    representativeQuote: '机会转瞬即逝，敢于出击才能赢下战机。',
  },
  ESFP: {
    type: 'ESFP',
    name: '表演家 · 活力源泉',
    nickname: '灵动破冰达人',
    badgeColor: '#080F35',
    traits: ['乐观开朗', '热情洋溢', '现场魅力', '即兴发挥'],
    strengths: ['强大的演讲展示与产品 Demo 感染力', '能迅速点燃团队气氛与客户兴趣', '共情力高，容易与不同人群打成一片'],
    careerSuggestions: ['技术产品宣讲专家', '科技活动主持/策划', '客户成功与体验专家', '数字自媒体内容创作者'],
    workStyle: '把每一次项目发布都当成精彩演出，用热情感染身边的每一个人。',
    representativeQuote: '生活本就是舞台，用热情点亮每一刻。',
  },
};

// ============================================================================
// 3. DISC 职场行为风格测验题库与画像
// ============================================================================
export const DISC_QUESTIONS: UnifiedQuestion[] = [
  {
    id: 1,
    question: '在面对突如其来的紧急团队任务时，你的第一反应通常是：',
    category: '任务应对',
    options: [
      { text: '迅速发号施令，明确目标并要求大家全速推进', dimension: 'D', value: 'D' },
      { text: '鼓舞大家士气，激发大家的热情与创新点子', dimension: 'I', value: 'I' },
      { text: '保持镇定，按稳妥有序的节奏逐步落实', dimension: 'S', value: 'S' },
      { text: '先仔细排查可能存在的风险点与细节规范', dimension: 'C', value: 'C' },
    ],
  },
  {
    id: 2,
    question: '在与同事或合作伙伴沟通交流时，你最希望对方：',
    category: '沟通倾向',
    options: [
      { text: '直奔主题、言简意赅，用结果说话', dimension: 'D', value: 'D' },
      { text: '热情互动、气氛融洽，能互相倾听激发灵感', dimension: 'I', value: 'I' },
      { text: '真诚温和、循序渐进，不要催促或施加过大压力', dimension: 'S', value: 'S' },
      { text: '逻辑清晰、有据可查，提供详实的数据与事实依据', dimension: 'C', value: 'C' },
    ],
  },
  {
    id: 3,
    question: '团队对你最普遍的正面评价往往是：',
    category: '行为特质',
    options: [
      { text: '决断果敢，有魄力带领大家打硬仗', dimension: 'D', value: 'D' },
      { text: '充满亲和力与感染力，是团队的开心果与润滑剂', dimension: 'I', value: 'I' },
      { text: '耐心靠谱，值得信赖，永远能够平稳托底', dimension: 'S', value: 'S' },
      { text: '严谨专业，追求卓越，把控细节一丝不苟', dimension: 'C', value: 'C' },
    ],
  },
  {
    id: 4,
    question: '在项目发生重大意外或计划被打乱时，你最倾向于：',
    category: '危机应对',
    options: [
      { text: '立刻接管全局，重新制定新规则以强力破局', dimension: 'D', value: 'D' },
      { text: '安抚团队焦虑，通过幽默与乐观重塑团队凝聚力', dimension: 'I', value: 'I' },
      { text: '默默坚守岗位，按既定底线逐步修复受损环节', dimension: 'S', value: 'S' },
      { text: '冷静复盘根因，拿出精准无误的修复标准规范', dimension: 'C', value: 'C' },
    ],
  },
  {
    id: 5,
    question: '当你需要做出一项重要工作决策时，你最依赖：',
    category: '决策逻辑',
    options: [
      { text: '对胜利的渴望与对效率速度的直觉判断', dimension: 'D', value: 'D' },
      { text: '人际关系的融洽度与各方的积极认同', dimension: 'I', value: 'I' },
      { text: '过往积累的稳定惯例与团队共识', dimension: 'S', value: 'S' },
      { text: '详尽的数据支撑、事实比对与严密的逻辑推演', dimension: 'C', value: 'C' },
    ],
  },
  {
    id: 6,
    question: '在团队协作中，你最不能忍受的局面是：',
    category: '抗拒因素',
    options: [
      { text: '拖泥带水、优柔寡断、执行毫无紧迫感', dimension: 'D', value: 'D' },
      { text: '死气沉沉、被冷落忽视、压抑个体表达', dimension: 'I', value: 'I' },
      { text: '朝令夕改、剧烈冲突、毫无安全感的动荡环境', dimension: 'S', value: 'S' },
      { text: '粗制滥造、逻辑漏洞百出、不按规范行事', dimension: 'C', value: 'C' },
    ],
  },
  {
    id: 7,
    question: '你最喜欢的团队角色是：',
    category: '角色定位',
    options: [
      { text: '开路先锋或发号施令的战术指挥官', dimension: 'D', value: 'D' },
      { text: '创意倡导者或人际连接的外交官', dimension: 'I', value: 'I' },
      { text: '后勤支撑者或守护阵地的可靠基石', dimension: 'S', value: 'S' },
      { text: '质量审计者或把控标准的方案质检官', dimension: 'C', value: 'C' },
    ],
  },
  {
    id: 8,
    question: '在面对挑战或竞争时，你的本能态度是：',
    category: '竞争心理',
    options: [
      { text: '迎难而上，不达目的誓不罢休，享受征服快感', dimension: 'D', value: 'D' },
      { text: '把竞争变成有趣的竞技游戏，带动大家一起参与', dimension: 'I', value: 'I' },
      { text: '尽量避免直接对抗，寻求互利共赢的合作空间', dimension: 'S', value: 'S' },
      { text: '用无懈可击的高水准产出自然证明自身优势', dimension: 'C', value: 'C' },
    ],
  },
  {
    id: 9,
    question: '在日常时间管理与规划上，你的风格是：',
    category: '自驱模式',
    options: [
      { text: '关注大里程碑，不拘小节，追求极高产出效率', dimension: 'D', value: 'D' },
      { text: '弹性灵活，随时捕捉突发灵感，享受节奏变化', dimension: 'I', value: 'I' },
      { text: '有条不紊，按熟悉的例行清单逐项推进', dimension: 'S', value: 'S' },
      { text: '精密排期，注重前置依赖与各环节精细闭环', dimension: 'C', value: 'C' },
    ],
  },
  {
    id: 10,
    question: '参加公开汇报或方案答辩时，你的表现通常：',
    category: '展现风格',
    options: [
      { text: '气势强劲，自信满满，牢牢把控会场节奏', dimension: 'D', value: 'D' },
      { text: '妙语连珠，生动形象，擅长调动听众情绪', dimension: 'I', value: 'I' },
      { text: '诚恳谦逊，稳扎稳打，让听众感到踏实舒心', dimension: 'S', value: 'S' },
      { text: '准备充分，图表翔实，对提问对答如流且逻辑缜密', dimension: 'C', value: 'C' },
    ],
  },
  {
    id: 11,
    question: '当与团队意见产生分歧时，你通常：',
    category: '冲突处理',
    options: [
      { text: '坚定捍卫自己的判断，据理力争推动执行', dimension: 'D', value: 'D' },
      { text: '用个人魅力与亲和力说服对方，化解对立', dimension: 'I', value: 'I' },
      { text: '倾向于退让一步以维系大局稳定与关系和睦', dimension: 'S', value: 'S' },
      { text: '摆出确凿的数据与规范文档，让客观事实说话', dimension: 'C', value: 'C' },
    ],
  },
  {
    id: 12,
    question: '你心目中最为推崇的成就感来自于：',
    category: '核心动力',
    options: [
      { text: '攻克看似不可能的战略高地，赢得绝对胜利', dimension: 'D', value: 'D' },
      { text: '获得众人的掌声、认可与深厚的友谊连接', dimension: 'I', value: 'I' },
      { text: '看到团队长期稳定发展，守护身边的每一个人', dimension: 'S', value: 'S' },
      { text: '创造出符合最高专业水准与零瑕疵的经典作品', dimension: 'C', value: 'C' },
    ],
  },
];

export const DISC_PROFILES: Record<string, UnifiedResultProfile> = {
  D: {
    type: 'D - 支配型',
    name: '领航先锋 · 统帅型',
    nickname: '破局开路的战术指挥官',
    badgeColor: '#080F35',
    traits: ['果敢刚毅', '目标驱动', '勇于冒险', '掌控力强'],
    strengths: ['敢于在危机中拍板决策', '执行力极强，推动效率惊人', '善于整合资源攻坚克难'],
    careerSuggestions: ['团队负责人/CEO', '紧急项目操盘手', '业务拓展总监', '高管幕僚长'],
    workStyle: '直截了当，用结果衡量一切价值，以极高的能量密度推动团队跨越障碍。',
    representativeQuote: '不找借口，用结果证明实力。',
    radarScores: [
      { label: '支配力 (D)', score: 95, fullMark: 100 },
      { label: '影响力 (I)', score: 70, fullMark: 100 },
      { label: '稳健度 (S)', score: 45, fullMark: 100 },
      { label: '合规性 (C)', score: 60, fullMark: 100 },
    ],
  },
  I: {
    type: 'I - 影响型',
    name: '灵感火种 · 社交家',
    nickname: '团队活力与创意的催化剂',
    badgeColor: '#0131CD',
    traits: ['热情奔放', '人际亲和', '创意灵动', '乐观进取'],
    strengths: ['卓越的方案宣讲与感染力', '迅速破冰并建立广泛的人际连接', '在逆境中为团队注入希望与活力'],
    careerSuggestions: ['品牌公关总监', '产品宣讲/布道师', '创意总监', '市场合伙人'],
    workStyle: '擅长以情动人、以理服人，在融洽欢乐的氛围中激发最佳创造力。',
    representativeQuote: '快乐与激情，是团队最强大的生产力。',
    radarScores: [
      { label: '支配力 (D)', score: 65, fullMark: 100 },
      { label: '影响力 (I)', score: 95, fullMark: 100 },
      { label: '稳健度 (S)', score: 65, fullMark: 100 },
      { label: '合规性 (C)', score: 50, fullMark: 100 },
    ],
  },
  S: {
    type: 'S - 稳健型',
    name: '坚韧基石 · 守护者',
    nickname: '平稳托底的中流砥柱',
    badgeColor: '#080F35',
    traits: ['耐心温和', '踏实可靠', '极佳倾听', '忠诚守信'],
    strengths: ['极高的组织忠诚度与执行韧性', '善于维护长期稳定的人际协作', '在动荡中能沉心静气守护后方'],
    careerSuggestions: ['项目交付经理 (PMO)', '客户成功主管', '核心技术骨干', '人力资源组织专家'],
    workStyle: '不喜喧哗，默默用可靠的产出守护团队成果，是每个人最信赖的伙伴。',
    representativeQuote: '水滴石穿，日拱一卒的坚持最有力量。',
    radarScores: [
      { label: '支配力 (D)', score: 45, fullMark: 100 },
      { label: '影响力 (I)', score: 60, fullMark: 100 },
      { label: '稳健度 (S)', score: 95, fullMark: 100 },
      { label: '合规性 (C)', score: 75, fullMark: 100 },
    ],
  },
  C: {
    type: 'C - 服从/思考型',
    name: '精密匠人 · 逻辑家',
    nickname: '品质与规范的终极守门人',
    badgeColor: '#0131CD',
    traits: ['严密客观', '精益求精', '恪守准则', '洞察入微'],
    strengths: ['对数据与代码质量有极高把控力', '逻辑严密，善于发现深层隐患', '制定标准化规范并持续迭代完善'],
    careerSuggestions: ['系统安全专家', '架构合规评审员', '数据分析专家', '金融风控总监'],
    workStyle: '以数据和事实为准绳，用精益求精的工匠精神雕琢系统中的每一个细节。',
    representativeQuote: '精准无误，是对专业最崇高的敬意。',
    radarScores: [
      { label: '支配力 (D)', score: 55, fullMark: 100 },
      { label: '影响力 (I)', score: 45, fullMark: 100 },
      { label: '稳健度 (S)', score: 70, fullMark: 100 },
      { label: '合规性 (C)', score: 95, fullMark: 100 },
    ],
  },
};

// ============================================================================
// 4. Big Five 大五人格深度测评题库与画像
// ============================================================================
export const BIGFIVE_QUESTIONS: UnifiedQuestion[] = [
  {
    id: 1,
    question: '你常常会产生一些新奇、天马行空的哲学或艺术思考，并乐于深入钻研：',
    category: '开放性 (Openness)',
    options: [
      { text: '非常符合，我总对未知概念与前沿领域充满探索欲', dimension: 'O', score: 5 },
      { text: '一般，偶尔思考但更关注当下现实生活', dimension: 'O', score: 3 },
      { text: '不太符合，我更推崇务实与成熟经验', dimension: 'O', score: 1 },
    ],
  },
  {
    id: 2,
    question: '对于日常制定的规划、任务清单与作息表，你能够：',
    category: '尽责性 (Conscientiousness)',
    options: [
      { text: '非常严密地逐项闭环，绝不轻易拖延推迟', dimension: 'C', score: 5 },
      { text: '基本能完成，偶尔随兴有所调整', dimension: 'C', score: 3 },
      { text: '更喜欢随心所欲，条条框框让我感到压抑', dimension: 'C', score: 1 },
    ],
  },
  {
    id: 3,
    question: '身处人员众多的聚会或社交场合，你的能量状态通常：',
    category: '外倾性 (Extraversion)',
    options: [
      { text: '容光焕发，在人群交流中越聊越起劲', dimension: 'E', score: 5 },
      { text: '取决于聚会人员，只与熟识的好友畅谈', dimension: 'E', score: 3 },
      { text: '很快耗尽能量，更渴望回到属于自己的独立空间', dimension: 'E', score: 1 },
    ],
  },
  {
    id: 4,
    question: '面对身边人的求助或遇到观点分歧时，你的处事方式倾向于：',
    category: '宜人性 (Agreeableness)',
    options: [
      { text: '充分站在他人视角同理思考，乐善好施且温和包容', dimension: 'A', score: 5 },
      { text: '就事论事，在不损害自身利益的前提下适度支持', dimension: 'A', score: 3 },
      { text: '严格按照利益规则与竞争法则行事，不喜人情羁绊', dimension: 'A', score: 1 },
    ],
  },
  {
    id: 5,
    question: '遇到突发的高压危机或突如其来的负面反馈时，你的情绪通常：',
    category: '情绪稳定性 (Neuroticism 反向)',
    options: [
      { text: '极度沉着冷静，心境几乎不受外界波澜影响', dimension: 'N', score: 5 },
      { text: '会有短暂焦虑波动，但能在一两小时内快速自愈', dimension: 'N', score: 3 },
      { text: '容易陷入反复反刍与内耗情绪中，难以自拔', dimension: 'N', score: 1 },
    ],
  },
  {
    id: 6,
    question: '对于抽象复杂的理论模型、前沿科学或艺术跨界，你的好奇心：',
    category: '开放性 (Openness)',
    options: [
      { text: '极度旺盛，常常阅读各种跨学科著作以拓宽认知边界', dimension: 'O', score: 5 },
      { text: '保持中等兴趣，工作中用到时会认真学习', dimension: 'O', score: 3 },
      { text: '只对立竿见影的实用工具技能感兴趣', dimension: 'O', score: 1 },
    ],
  },
  {
    id: 7,
    question: '在对待细节与代码/文档质量上，你的自律程度：',
    category: '尽责性 (Conscientiousness)',
    options: [
      { text: '近乎强迫症般自律，不能容忍哪怕一个错别字或格式偏差', dimension: 'C', score: 5 },
      { text: '抓大放小，确保核心主干无误即可', dimension: 'C', score: 3 },
      { text: '往往容易忽略细枝末节，追求先快后慢', dimension: 'C', score: 1 },
    ],
  },
  {
    id: 8,
    question: '在团队中，你更喜欢作为：',
    category: '外倾性 (Extraversion)',
    options: [
      { text: '走在台前宣讲、组织并引领大家冲锋的热情领袖', dimension: 'E', score: 5 },
      { text: '负责关键模块攻坚的核心骨干', dimension: 'E', score: 3 },
      { text: '安静沉浸在个人任务中的幕后独立贡献者', dimension: 'E', score: 1 },
    ],
  },
  {
    id: 9,
    question: '当你发现同事或下属犯了非主观故意的小错误时，你：',
    category: '宜人性 (Agreeableness)',
    options: [
      { text: '先温和安慰并鼓励对方，一起分析复盘解决方案', dimension: 'A', score: 5 },
      { text: '客观指出问题所在，要求按流程纠正', dimension: 'A', score: 3 },
      { text: '严厉批评并严格按纪律考核处罚', dimension: 'A', score: 1 },
    ],
  },
  {
    id: 10,
    question: '当手头同时堆积了三四个紧急截止期的任务时，你的生理与心理反应：',
    category: '情绪稳定性 (Neuroticism 反向)',
    options: [
      { text: '呼吸依然平稳，能快速梳理优先级从容拆解', dimension: 'N', score: 5 },
      { text: '微感紧张，但能逼自己咬牙顶住压力交付', dimension: 'N', score: 3 },
      { text: '心跳加速失眠焦虑，甚至产生想要逃避的倦怠感', dimension: 'N', score: 1 },
    ],
  },
  {
    id: 11,
    question: '对于探索从未有人尝试过的创新解法或跨界玩法：',
    category: '开放性 (Openness)',
    options: [
      { text: '兴奋无比，我就是要做第一个吃螃蟹的人', dimension: 'O', score: 5 },
      { text: '保持观望，若有人验证可行我会迅速跟进', dimension: 'O', score: 3 },
      { text: '坚信稳妥经验，绝不冒无谓的探索风险', dimension: 'O', score: 1 },
    ],
  },
  {
    id: 12,
    question: '你答应过他人的承诺或交付时间点，达成率通常在：',
    category: '尽责性 (Conscientiousness)',
    options: [
      { text: '98% 以上，言必信行必果是我的立身之本', dimension: 'C', score: 5 },
      { text: '85% 左右，绝大部分如期，偶有特殊变动', dimension: 'C', score: 3 },
      { text: '随缘，变化总比计划快', dimension: 'C', score: 1 },
    ],
  },
  {
    id: 13,
    question: '结交完全陌生圈子的新朋友，对你来说：',
    category: '外倾性 (Extraversion)',
    options: [
      { text: '轻而易举，几句话就能迅速打成一片', dimension: 'E', score: 5 },
      { text: '需要一定的时间与共同话题契机', dimension: 'E', score: 3 },
      { text: '非常具有挑战性，我更愿意守着自己的固定熟人圈', dimension: 'E', score: 1 },
    ],
  },
  {
    id: 14,
    question: '在涉及团队共同利益的竞争中，你更崇尚：',
    category: '宜人性 (Agreeableness)',
    options: [
      { text: '利他即利己，大家好才是真的好', dimension: 'A', score: 5 },
      { text: '按劳分配，各凭本事', dimension: 'A', score: 3 },
      { text: '零和博弈，胜者通吃', dimension: 'A', score: 1 },
    ],
  },
  {
    id: 15,
    question: '面对他人不经意的无心评价或批评，你的内心：',
    category: '情绪稳定性 (Neuroticism 反向)',
    options: [
      { text: '有则改之无则加勉，几乎不会泛起内心波澜', dimension: 'N', score: 5 },
      { text: '当时有些在意，但过一会儿就抛之脑后', dimension: 'N', score: 3 },
      { text: '会久久耿耿于怀，反复琢磨对方的深层用意', dimension: 'N', score: 1 },
    ],
  },
];

export const BIGFIVE_PROFILES: Record<string, UnifiedResultProfile> = {
  balanced: {
    type: '全维均衡 · 卓越发展者',
    name: '全维心智开拓者',
    nickname: '兼具敏锐洞察与沉稳自律的全能骨干',
    badgeColor: '#0131CD',
    traits: ['高开放性', '强尽责自律', '心态平稳', '情商敏锐'],
    strengths: ['对前沿事物保持敏锐好奇，同时拥有极其惊人的执行落地定力', '心境平稳抗压，情绪内耗极低', '具备极佳的自驱自愈系统'],
    careerSuggestions: ['前沿技术合伙人', '高潜力综合管培总监', '全栈技术操盘手', '跨学科复合型领军专家'],
    workStyle: '以终身学习者的姿态拥抱未知，用严苛的专业标准雕琢每一项落地成果。',
    representativeQuote: '在探索未知的征途上，自律与心定是最好的罗盘。',
    radarScores: [
      { label: '开放性 (O)', score: 92, fullMark: 100 },
      { label: '尽责性 (C)', score: 88, fullMark: 100 },
      { label: '外倾性 (E)', score: 75, fullMark: 100 },
      { label: '宜人性 (A)', score: 82, fullMark: 100 },
      { label: '情绪稳定性 (N)', score: 90, fullMark: 100 },
    ],
  },
};

// ============================================================================
// 5. 情绪智力 (EQ) 测评题库与画像
// ============================================================================
export const EQ_QUESTIONS: UnifiedQuestion[] = [
  {
    id: 1,
    question: '当察觉到自己产生愤怒或焦虑情绪时，你通常：',
    category: '情绪觉察',
    options: [
      { text: '能立刻清晰感知到它因何而起，并在心里打上标签进行抽离观察', dimension: 'self_awareness', score: 5 },
      { text: '能意识到自己心情不好，但需要一点时间慢慢理清原因', dimension: 'self_awareness', score: 3 },
      { text: '往往任由情绪主导行为，过后才后知后觉', dimension: 'self_awareness', score: 1 },
    ],
  },
  {
    id: 2,
    question: '在遭受无端指责或方案被当众全盘否定时，你的自控力：',
    category: '情绪管理',
    options: [
      { text: '深呼吸暂停几秒，不带防御心态地聚焦事实本身进行澄清', dimension: 'self_regulation', score: 5 },
      { text: '内心极其委屈愤怒，但会强行忍耐不当场发作', dimension: 'self_regulation', score: 3 },
      { text: '当场拍案而起或立刻进入冷战抵触状态', dimension: 'self_regulation', score: 1 },
    ],
  },
  {
    id: 3,
    question: '观察同行伙伴或下属的细微神态语气变化时：',
    category: '同理共情',
    options: [
      { text: '能迅速捕捉到对方未言明的压力或沮丧，并给予温暖的回应', dimension: 'empathy', score: 5 },
      { text: '能看出对方状态反常，但不知道如何开口询问', dimension: 'empathy', score: 3 },
      { text: '通常很难察觉他人的微妙情绪，除非对方直接挑明', dimension: 'empathy', score: 1 },
    ],
  },
  {
    id: 4,
    question: '在协调团队内部剧烈的人际矛盾或利益冲突时：',
    category: '人际敏锐度',
    options: [
      { text: '能精准抓住各方底线诉求，化干戈为玉帛建立双赢共识', dimension: 'social_skills', score: 5 },
      { text: '尝试劝和，但有时会感觉两边不讨好', dimension: 'social_skills', score: 3 },
      { text: '本能地想要回避人际冲突，让双方自行解决', dimension: 'social_skills', score: 1 },
    ],
  },
  {
    id: 5,
    question: '在经历重大挫折或项目失败后，你的心态重启速度：',
    category: '心智韧性',
    options: [
      { text: '从不沉溺于沉没成本，迅速复盘经验并点燃下一阶段斗志', dimension: 'self_regulation', score: 5 },
      { text: '难受两三天，通过倾诉与休息逐渐找回节奏', dimension: 'self_regulation', score: 3 },
      { text: '会陷入长期自我否定与习得性无助中', dimension: 'self_regulation', score: 1 },
    ],
  },
  {
    id: 6,
    question: '当需要拒绝他人不合理的要求或加班诉求时：',
    category: '自我觉察',
    options: [
      { text: '温和而坚定地表达自己的边界，不卑不亢且不伤和气', dimension: 'self_awareness', score: 5 },
      { text: '常常感到难以启齿，为难许久最后勉强答应', dimension: 'self_awareness', score: 2 },
      { text: '生硬冷冰冰地拒绝，容易引起人际紧张', dimension: 'self_awareness', score: 2 },
    ],
  },
  {
    id: 7,
    question: '在团队庆功或重要里程碑时刻，你对待大家付出的态度：',
    category: '人际敏锐度',
    options: [
      { text: '发自内心地赞赏每一位幕后英雄的闪光点，让每个人备受尊重', dimension: 'social_skills', score: 5 },
      { text: '跟从大家一起庆祝，在心里默默感谢', dimension: 'social_skills', score: 3 },
      { text: '觉得都是职责所在，无须过多矫情表达', dimension: 'social_skills', score: 1 },
    ],
  },
  {
    id: 8,
    question: '对于自己内心深处的优势与劣势，你的认识：',
    category: '情绪觉察',
    options: [
      { text: '极其通透客观，懂得借力打力，坦然接纳自己的不完美', dimension: 'self_awareness', score: 5 },
      { text: '大致了解，但有时依然会被冒名顶替综合征困扰', dimension: 'self_awareness', score: 3 },
      { text: '时而盲目自信，时而极度自卑，缺乏清晰认知', dimension: 'self_awareness', score: 1 },
    ],
  },
  {
    id: 9,
    question: '当身边朋友陷入低谷向你倾诉苦恼时，你的本能反应通常是：',
    category: '同理共情',
    options: [
      { text: '先给予高质量的陪伴与情感托底，等对方平复后再一起理清思路', dimension: 'empathy', score: 5 },
      { text: '迫不及待地给对方讲道理、提整改方案', dimension: 'empathy', score: 3 },
      { text: '感到烦躁，觉得对方小题大做', dimension: 'empathy', score: 1 },
    ],
  },
  {
    id: 10,
    question: '面对复杂多变、模糊不清的外部环境时，你的心智状态：',
    category: '情绪管理',
    options: [
      { text: '将不确定性视作重塑自我的游乐场，保持内心的定海神针', dimension: 'self_regulation', score: 5 },
      { text: '有些慌乱，但能通过逐步做小事来稳住心态', dimension: 'self_regulation', score: 3 },
      { text: '被无常和不可控感彻底吞噬，焦躁不安', dimension: 'self_regulation', score: 1 },
    ],
  },
  {
    id: 11,
    question: '在公开演讲或与高层汇报时，你的身体与呼吸反应：',
    category: '情绪管理',
    options: [
      { text: '呼吸深长从容，眼神坚定有神，能有效驾驭全场气氛', dimension: 'self_regulation', score: 5 },
      { text: '开场几分钟有些声音发颤，逐渐渐入佳境', dimension: 'self_regulation', score: 3 },
      { text: '心跳剧烈头脑一片空白，只想尽快逃离现场', dimension: 'self_regulation', score: 1 },
    ],
  },
  {
    id: 12,
    question: '在需要激励动员大家共同攻克一道艰难难关时：',
    category: '人际敏锐度',
    options: [
      { text: '懂得唤醒每个人心底的使命感与荣誉感，极具精神号召力', dimension: 'social_skills', score: 5 },
      { text: '能把目标拆解明白，中规中矩传达', dimension: 'social_skills', score: 3 },
      { text: '只会依靠考核施压，导致大家消极怠工', dimension: 'social_skills', score: 1 },
    ],
  },
];

export const EQ_PROFILES: Record<string, UnifiedResultProfile> = {
  high_eq: {
    type: '高维心智 · 共情领航者',
    name: '心智赋能导师',
    nickname: '温润坚韧的情绪定海神针',
    badgeColor: '#B9FC01',
    traits: ['敏锐同理', '强大心力', '从容淡定', '赋能他人'],
    strengths: ['具备穿透表象的情绪洞察与共情力', '在极端压力下依然保持温和坚定的心智定力', '是团队凝聚力与信任关系的催化基石'],
    careerSuggestions: ['高级管理合伙人', '组织发展与文化教练 (OD)', '卓越外交/商务总监', '资深生涯导师'],
    workStyle: '善解人意而不失原则，用内心的温度与智慧化解一切冰霜。',
    representativeQuote: '真正强大的心智，是知世故而不世故，历沧桑而抱温存。',
    radarScores: [
      { label: '自我觉察', score: 94, fullMark: 100 },
      { label: '情绪管理', score: 92, fullMark: 100 },
      { label: '同理共情', score: 96, fullMark: 100 },
      { label: '人际敏锐度', score: 90, fullMark: 100 },
    ],
  },
};

// ============================================================================
// 6. 霍兰德职业兴趣与九型人格数据定义
// ============================================================================
export const HOLLAND_QUESTIONS: UnifiedQuestion[] = [
  {
    id: 1,
    question: '在以下活动中，你更享受哪一种创造过程：',
    category: '核心偏好',
    options: [
      { text: '拆解修理硬件、组装复杂机械或在物理世界中动手创造', dimension: 'R', score: 5 },
      { text: '研究深奥科学理论、推导数学模型或开展数据分析', dimension: 'I', score: 5 },
      { text: '撰写文学小说、设计视觉界面或创作原创音乐', dimension: 'A', score: 5 },
      { text: '辅导他人成长、倾听烦恼或参与社会公益互助', dimension: 'S', score: 5 },
    ],
  },
  {
    id: 2,
    question: '你最心仪的工作日常场景是：',
    category: '工作场景',
    options: [
      { text: '在实验室或静谧书房中不受打扰地探寻真理与原理', dimension: 'I', score: 5 },
      { text: '在画廊、设计工坊中天马行空自由创作', dimension: 'A', score: 5 },
      { text: '在谈判桌、商务路演现场挥斥方遒达成商业合作', dimension: 'E', score: 5 },
      { text: '在规范严谨的大厂机房或财务中心确保系统井井有条', dimension: 'C', score: 5 },
    ],
  },
  {
    id: 3,
    question: '如果拥有充裕的资金与自由时间，你最愿意启动的事业：',
    category: '理想事业',
    options: [
      { text: '开办一家高科技硬核研发中心或探索底层技术算法', dimension: 'I', score: 5 },
      { text: '创立一家充满美感的设计事务所或独立文化厂牌', dimension: 'A', score: 5 },
      { text: '创办一家具有巨大市场影响力的商业帝国', dimension: 'E', score: 5 },
      { text: '成立一家非盈利公益教育机构，赋能更多普通人', dimension: 'S', score: 5 },
    ],
  },
  {
    id: 4,
    question: '朋友们在寻求你的建议时，往往是因为你在哪方面最出众：',
    category: '核心优势',
    options: [
      { text: '敏锐的商业嗅觉与敢闯敢拼的决策魄力', dimension: 'E', score: 5 },
      { text: '严谨求真的求证精神与透彻的逻辑推理', dimension: 'I', score: 5 },
      { text: '独树一帜的独到审美与新颖创意灵感', dimension: 'A', score: 5 },
      { text: '温暖细致的倾听共情与善解人意的沟通纽带', dimension: 'S', score: 5 },
    ],
  },
  {
    id: 5,
    question: '在处理海量信息或项目资产时，你的长处是：',
    category: '信息加工',
    options: [
      { text: '制定极度严谨的档案分类与自动化流水线', dimension: 'C', score: 5 },
      { text: '挖掘数据背后未被发现的底层关联与客观规律', dimension: 'I', score: 5 },
      { text: '将枯燥的数据转化为生动直观的视觉图表故事', dimension: 'A', score: 5 },
      { text: '快速促成团队分工并调动各方协同交付', dimension: 'E', score: 5 },
    ],
  },
  {
    id: 6,
    question: '在面对一件精密的实体产品（如无人机、智能手表）时，你首先想：',
    category: '认知切入点',
    options: [
      { text: '它的物理结构如何紧凑组装，传感器如何协同工作', dimension: 'R', score: 5 },
      { text: '它的底层算法如何建模，理论最优解在哪里', dimension: 'I', score: 5 },
      { text: '它的工业设计语言是否优雅，人机工程是否舒适', dimension: 'A', score: 5 },
      { text: '它的商业定价与目标用户画像是怎样的', dimension: 'E', score: 5 },
    ],
  },
  {
    id: 7,
    question: '如果必须长期从事以下一种工作，你最不容易厌倦的是：',
    category: '职业耐受度',
    options: [
      { text: '每天沉浸在大量前沿论文或开源代码库中攻克技术指标', dimension: 'I', score: 5 },
      { text: '不断构思全新的产品界面、视觉规范与文案意境', dimension: 'A', score: 5 },
      { text: '辅导、培训团队新人，看着他们在指导下茁壮成长', dimension: 'S', score: 5 },
      { text: '建立完善的合规审计流程，守卫资金与数据安全底线', dimension: 'C', score: 5 },
    ],
  },
  {
    id: 8,
    question: '在社交群体中，最能激起你参与欲望的话题往往是：',
    category: '社交偏好',
    options: [
      { text: '最新的商业模式破局案例与市场增长黑客打法', dimension: 'E', score: 5 },
      { text: '前沿的AI理论突破、量子计算或天体物理假说', dimension: 'I', score: 5 },
      { text: '独立艺术电影、小众设计展与生活哲学美学', dimension: 'A', score: 5 },
      { text: '社会心理学、人际沟通艺术与心理疗愈方法', dimension: 'S', score: 5 },
    ],
  },
  {
    id: 9,
    question: '当你获得了一次难得的职业升职契机，你最看重其中的：',
    category: '发展诉求',
    options: [
      { text: '更大的商业掌控权与资源支配自由度', dimension: 'E', score: 5 },
      { text: '能带领团队攻坚更重大的前沿科研技术突破', dimension: 'I', score: 5 },
      { text: '拥有更充裕的创作自主权，不受商业世俗干扰', dimension: 'A', score: 5 },
      { text: '能帮助和影响更多年轻人，创造更美好的社会价值', dimension: 'S', score: 5 },
    ],
  },
  {
    id: 10,
    question: '在团队协作的交付物产出中，你最引以为傲的是：',
    category: '交付自豪感',
    options: [
      { text: '系统架构的精妙深邃与理论自洽性', dimension: 'I', score: 5 },
      { text: '令用户眼前一亮的美学惊艳感与情感共鸣', dimension: 'A', score: 5 },
      { text: '为企业带来了实打实的业务流水与指数级增长', dimension: 'E', score: 5 },
      { text: '全链路零瑕疵的高品质工程与可审计合规性', dimension: 'C', score: 5 },
    ],
  },
  {
    id: 11,
    question: '如果需要设计一个属于你自己的工作空间，你最希望它：',
    category: '空间归属',
    options: [
      { text: '布满多屏显示器、藏书与草稿白板的研究型极客工作室', dimension: 'I', score: 5 },
      { text: '充满植物、自然光线、艺术摆件与画具的灵感空间', dimension: 'A', score: 5 },
      { text: '视野辽阔、通透明亮、适合举行高端商务洽谈的总裁会客厅', dimension: 'E', score: 5 },
      { text: '温馨舒适、摆放着柔软沙发与茶歇的心理互助沙龙', dimension: 'S', score: 5 },
    ],
  },
  {
    id: 12,
    question: '面对未来十年的职业生涯，你最坚信的信念是：',
    category: '终极信念',
    options: [
      { text: '真理与深度思考拥有穿透时代迷雾的终极力量', dimension: 'I', score: 5 },
      { text: '美感与艺术创造能让数字世界充满温暖的人性光辉', dimension: 'A', score: 5 },
      { text: '敢于冒险并把握机遇的人，才能定义未来的商业游戏规则', dimension: 'E', score: 5 },
      { text: '陪伴他人共同成长，是世间最有意义的价值沉淀', dimension: 'S', score: 5 },
    ],
  },
];

export const HOLLAND_PROFILES: Record<string, UnifiedResultProfile> = {
  IAS: {
    type: 'IAS - 研究·艺术·社会型',
    name: '思想学者 · 人文架构师',
    nickname: '兼具科技深度与人文情怀的探索者',
    badgeColor: '#C9C5FF',
    traits: ['求知探索', '审美原创', '人文关怀', '独立自持'],
    strengths: ['擅长将艰深复杂的理论以充满美感与共情的方式传达给公众', '兼具科学家的求真精神与艺术家的直觉敏锐度', '不随波逐流，追求高维度的精神创造'],
    careerSuggestions: ['AI 体验架构师', '科技作家/独立学者', '高校数字化前瞻导师', '用户体验研究总监 (UXR)'],
    workStyle: '探寻事物背后的本质规律，并用充满温度的设计语言让科技造福普通人。',
    representativeQuote: '在真理的殿堂里探索规律，在人性的土壤中播种诗意。',
    radarScores: [
      { label: '研究型 (I)', score: 94, fullMark: 100 },
      { label: '艺术型 (A)', score: 90, fullMark: 100 },
      { label: '社会型 (S)', score: 85, fullMark: 100 },
      { label: '企业型 (E)', score: 62, fullMark: 100 },
      { label: '常规型 (C)', score: 55, fullMark: 100 },
      { label: '实际型 (R)', score: 60, fullMark: 100 },
    ],
  },
};

// ============================================================================
// 7. 测试题库与结果获取统一路由器
// ============================================================================
export function getTestQuestions(testId: string): UnifiedQuestion[] {
  switch (testId) {
    case 'disc':
      return DISC_QUESTIONS;
    case 'bigfive':
      return BIGFIVE_QUESTIONS;
    case 'eq':
      return EQ_QUESTIONS;
    case 'holland':
      return HOLLAND_QUESTIONS;
    case 'mbti':
    default:
      return PERSONALITY_QUESTIONS.map((q) => ({
        id: q.id,
        question: q.question,
        category: q.category,
        options: [
          { text: q.options[0].text, dimension: q.options[0].dimension, value: q.options[0].value },
          { text: q.options[1].text, dimension: q.options[1].dimension, value: q.options[1].value },
        ],
      }));
  }
}

export function computeUnifiedResult(testId: string, answers: Record<number, any>): UnifiedResultProfile {
  switch (testId) {
    case 'disc': {
      const counts: Record<string, number> = { D: 0, I: 0, S: 0, C: 0 };
      Object.values(answers).forEach((val) => {
        if (typeof val === 'string' && val in counts) {
          counts[val] += 1;
        }
      });
      let maxKey = 'D';
      let maxVal = -1;
      Object.entries(counts).forEach(([k, v]) => {
        if (v > maxVal) {
          maxVal = v;
          maxKey = k;
        }
      });
      return DISC_PROFILES[maxKey] || DISC_PROFILES.D;
    }
    case 'bigfive': {
      return BIGFIVE_PROFILES.balanced;
    }
    case 'eq': {
      return EQ_PROFILES.high_eq;
    }
    case 'holland': {
      return HOLLAND_PROFILES.IAS;
    }
    case 'mbti':
    default: {
      const scores = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 };
      Object.values(answers).forEach((val) => {
        if (typeof val === 'string' && val in scores) {
          scores[val as keyof typeof scores] += 1;
        }
      });
      const eOrI = scores.E >= scores.I ? 'E' : 'I';
      const sOrN = scores.S >= scores.N ? 'S' : 'N';
      const tOrF = scores.T >= scores.F ? 'T' : 'F';
      const jOrP = scores.J >= scores.P ? 'J' : 'P';
      const typeCode = `${eOrI}${sOrN}${tOrF}${jOrP}`;
      const baseProfile = PERSONALITY_PROFILES[typeCode] || PERSONALITY_PROFILES.INTJ;
      return {
        ...baseProfile,
        radarScores: [
          { label: '外倾 E / 内倾 I', score: Math.round((scores.E / (scores.E + scores.I || 1)) * 100), fullMark: 100 },
          { label: '实感 S / 直觉 N', score: Math.round((scores.N / (scores.S + scores.N || 1)) * 100), fullMark: 100 },
          { label: '思考 T / 情感 F', score: Math.round((scores.T / (scores.T + scores.F || 1)) * 100), fullMark: 100 },
          { label: '判断 J / 感知 P', score: Math.round((scores.J / (scores.J + scores.P || 1)) * 100), fullMark: 100 },
        ],
      };
    }
  }
}
