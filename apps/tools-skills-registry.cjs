'use strict';

/**
 * 太玄 · 统一工具与 Skill 技能中枢注册表
 * 集中管理系统内所有已开发的工具（Tools）与技能（Skills），为大模型规划模式提供动态知识注入与调用契约
 */

// 系统所有已开发核心与业务技能清单
const REGISTERED_SKILLS = [
  {
    identifier: 'brainstorming',
    name: '头脑风暴与需求澄清',
    category: '核心规划',
    description: '在进行任何功能开发、组件构建、行为修改或系统规划前使用。负责需求分析、疑问澄清与设计方案确认。',
    triggerCondition: '用户提出新需求、新功能、系统重构或方案探讨时作为第一步强制激活。',
    usage: '理解意图 → 定向单点澄清 → 提供备选方案对比 → 方案确认后流转至 writing-plans。',
    deliverables: '结构化设计方案（目标、约束、技术选型、拟采用的工具/技能）。'
  },
  {
    identifier: 'writing-plans',
    name: '编写可执行实施计划',
    category: '核心规划',
    description: '在设计方案确认后使用。将方案拆解为具体的任务清单、依赖顺序、工具调用契约、可测试步骤和验收标准。',
    triggerCondition: '设计方案达成共识后，在编写实际业务代码前作为第二步激活。',
    usage: '拆解独立可交付任务 → 标明调用的工具/Skill及入参 → 生成/更新至 .agent-state/plan.md 与 .agent-state/progress.json。',
    deliverables: '.agent-state/plan.md 任务清单与 .agent-state/progress.json 索引。'
  },
  {
    identifier: 'executing-plans',
    name: '执行计划与闭环验收',
    category: '核心规划',
    description: '在实施计划生成后使用。单 Agent 连续逐项执行任务、触发指定工具/Skill、测试验证、自动纠错并持久化记录。',
    triggerCondition: '计划文件生成完毕，进入实际代码开发与功能交付阶段时作为第三步激活。',
    usage: '单 Agent 连续执行 → 调用对应工具/命令 → 验证输出是否符合预期 → 失败自修 → 勾选进度 → 终验交付。',
    deliverables: '已实现且经过验证的代码成果、全量测试通过证据、最终验收交付报告。'
  },
  {
    identifier: 'generative_ui',
    name: '生成式富交互组件',
    category: '界面交互',
    description: '直接向视窗渲染高颜值、富交互的 HTML/SVG 部件、动态数据图表（折线/柱状/饼图/桑基图）与控制面板。',
    triggerCondition: '当任务需要向用户展示生动图表、数据对比卡片、交互式流程演进或超越纯文本的内容时调用。',
    usage: '在规划中将其列为前端交付步骤，生成自包含交互式 HTML 组件或 Markdown 可视化部件。',
    deliverables: '可交互的 HTML/SVG 代码片段或独立视图部件。'
  },
  {
    identifier: 'automation',
    name: '定时任务与自动化调度',
    category: '自动化',
    description: '设计并创建后台定时巡检、Cron 定期报告生成或一次性延时提醒任务，自动管理后台守护进程。',
    triggerCondition: '当用户表达定时/定期执行诉求（如“每天早晨总结”、“每周五下午生成待办盘点”）时在计划中引入。',
    usage: '编排 Cron 表达式（如 0 9 * * 1-5）、设定执行脚本与守护模式，结合 manage_task/schedule 调度。',
    deliverables: '注册并运行的定时调度任务与自动化执行脚本。'
  },
  {
    identifier: 'poster-generator',
    name: '专业级设计师海报生成',
    category: '设计创意',
    description: '遵循企业级设计规范生成专业设计师水准的海报、活动主视觉、产品宣传宣发图与营销 Key Visual。',
    triggerCondition: '当用户要求设计海报、活动宣传图、产品推广主图或视觉 Key Visual 时调用。',
    usage: '配置长宽比（AspectRatio）、主色调（StylePalette）与核心图文元素，生成宣发级设计成果。',
    deliverables: '高水准海报设计方案与视觉图片资产。'
  },
  {
    identifier: 'marketing-design',
    name: '品牌营销与多场景视觉演化',
    category: '设计创意',
    description: '基于 Style + Palette + Texture + Layout 系统化设计语言，实现统一视觉身份下的多场景构图演化。',
    triggerCondition: '品牌系列化活动推广、公司文化墙、多主题视觉设计场景中统一调用。',
    usage: '定义品牌设计令牌（BrandTokens）、确定场景矩阵，实现多尺寸、多载体的统一样式设计。',
    deliverables: '成套系列化视觉规范与多场景主图。'
  },
  {
    identifier: 'event-flow-agent',
    name: '事件跟踪与闭环推演智能体',
    category: '数据智能',
    description: '驱动以“事件”为单元的双库状态机流转，支持自然语言意图理解、事件索引、步骤创建与人工确认机制。',
    triggerCondition: '在智能事项中枢或对话中需要推进下一步、开辟新分支或执行全链路闭环时调用。',
    usage: '关联事件 ID，结合前序节点产出推演下一步可落地的交付物，生成待审阅草稿卡片。',
    deliverables: '事件流下一节点提案、分支推演图谱与状态流转记录。'
  },
  {
    identifier: 'agy-customizations',
    name: 'Antigravity 自定义与扩展引擎',
    category: '工程规范',
    description: '全景掌控系统技能扩展、规则（Rules）、MCP 服务与插件的加载机制、优先级排序与编写规范。',
    triggerCondition: '当涉及自定义技能编写、MCP 服务接入规范或项目规则定制时调用。',
    usage: '指导或自动创建符合规范的 SKILL.md、MCP 配置或全局规则约束。',
    deliverables: '规范化的扩展插件或工作区配置。'
  },
  {
    identifier: 'plugin',
    name: '插件系统生态管理器',
    category: '工程规范',
    description: '支持以命名空间为单位批量管理和打包 Skills、Agents、Rules、MCP Servers 及生命周期 Hooks。',
    triggerCondition: '安装、启用、停用或打包发布独立插件包时调用。',
    usage: '通过命令行或配置批量激活/卸载插件集。',
    deliverables: '打包插件文件与依赖元数据清单。'
  },
  {
    identifier: 'ui-extension',
    name: '侧边面板 UI 扩展运行环境',
    category: '界面交互',
    description: '为星图系统构建交互式 Web 侧边栏面板，由轻量 Node.js sidecar 与前端 SDK 驱动。',
    triggerCondition: '需要开发或调试常驻右侧面板的交互式小工具或数据监控台时调用。',
    usage: '启动 UI 插件并在右侧展开常驻数据看板面板。',
    deliverables: '常驻侧边栏交互面板组件。'
  }
];

// 系统所有已开发核心与自研工具清单
const REGISTERED_TOOLS = [
  {
    identifier: 'starmap_search_web_run',
    name: '联网实时深度检索 (SearXNG MCP)',
    category: '网络检索',
    language: 'mcp',
    description: '通过本地/私有 SearXNG 引擎发起互联网实时搜索并抓取网页证据，用于检索最新新闻、文档、事实核验与技术资料。',
    triggerCondition: '当需要了解实时资讯、外部第三方技术库最新版本、验证未知事实或用户明确要求联网时调用。',
    parametersSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '高密度搜索关键词或自然语言查询' },
        limit: { type: 'number', description: '返回结果数量上限，默认 5' }
      },
      required: ['query']
    },
    usage: '在计划的任务步骤中指定为“调用联网搜索工具获取最新事实/正文证据”。'
  },
  {
    identifier: 'run_python_interpreter',
    name: 'Python 数据分析沙箱执行器',
    category: '脚本运算',
    language: 'python',
    description: '在隔离沙箱环境中执行 Python 代码，支持数学计算、Pandas 数据切片与复杂统计算法处理。',
    triggerCondition: '需要处理数值计算、复杂公式演算、大批量数据排序切片或算法验证时调用。',
    parametersSchema: {
      type: 'object',
      properties: {
        code: { type: 'string', description: '待执行的完整 Python 代码片段' },
        timeout_seconds: { type: 'number', description: '最大超时时间（秒），默认 10' }
      },
      required: ['code']
    },
    usage: '编写 Python 代码并在执行步骤中运行，获取标准输出结果作为计算证据。'
  },
  {
    identifier: 'fetch_and_clean_webpage',
    name: '网页内容爬取与纯净清洗器',
    category: '网络检索',
    language: 'typescript',
    description: '抓取指定网页 URL 内容，自动剔除广告、样式标签与冗余脚本，提炼为高密度纯净 Markdown 文本。',
    triggerCondition: '已获得目标网页 URL，需要提取正文详细材料或深度研读特定长文时调用。',
    parametersSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: '目标网页的有效 HTTP/HTTPS 链接' },
        max_length: { type: 'number', description: '最大保留文本字符数，默认 8000' }
      },
      required: ['url']
    },
    usage: '传入已知的目标 URL，提取纯净文本供大模型进一步分析或归纳。'
  },
  {
    identifier: 'json_schema_validator',
    name: 'LLM 结构化 JSON 校验与自愈器',
    category: '结构校验',
    language: 'typescript',
    description: '校验大模型吐出的 JSON 文本是否完全满足业务 Schema，自动剔除代码块标记并修复常见格式截断。',
    triggerCondition: '大模型生成结构化数据（如配置、表单、图谱节点），需要保证 100% 符合 JSON 格式要求时调用。',
    parametersSchema: {
      type: 'object',
      properties: {
        raw_text: { type: 'string', description: '大模型返回的原始字符串（可能带有 markdown 代码块）' },
        required_keys: { type: 'array', items: { type: 'string' }, description: '必须包含的核心字段列表' }
      },
      required: ['raw_text']
    },
    usage: '对模型生成的 JSON 进行语法校验与缺失字段自愈，保证系统消费稳定。'
  },
  {
    identifier: 'csv_to_markdown_converter',
    name: 'CSV / TSV 表格数据 Markdown 对齐器',
    category: '数据处理',
    language: 'python',
    description: '将逗号分隔或制表符分隔的多行文本表格转换为格式严密、对齐美观的 GitHub Markdown 表格。',
    triggerCondition: '用户提供表格数据、数据导出或日志整理需要美化呈现为标准 Markdown 表格时调用。',
    parametersSchema: {
      type: 'object',
      properties: {
        csv_data: { type: 'string', description: '多行 CSV 原始文本' },
        delimiter: { type: 'string', description: '分隔符，默认逗号 (,)' }
      },
      required: ['csv_data']
    },
    usage: '将结构化行列文本转为美观的 Markdown 表格输出。'
  },
  {
    identifier: 'cron_expression_evaluator',
    name: '自动化 Cron 表达式推演器',
    category: '脚本运算',
    language: 'typescript',
    description: '解析标准 5 字段 Cron 表达式（分 时 日 月 周），推演接下来的触发时刻与自然语言人类可读说明。',
    triggerCondition: '在自动化计划中需要设定调度周期、校验 Cron 语法正确性与推演触发时刻时调用。',
    parametersSchema: {
      type: 'object',
      properties: {
        cron_expr: { type: 'string', description: '如 "*/5 * * * *" 或 "0 9 * * 1"' },
        iterations: { type: 'number', description: '推演后续触发次数，默认 3' }
      },
      required: ['cron_expr']
    },
    usage: '验证 Cron 表达式并输出人类可读释义与下三次执行时间，防止调度失控。'
  }
];

/**
 * 获取当前已注册的全部工具与技能结构化数据（包含自定义工具）
 */
function getToolsAndSkillsCatalog(customTools = []) {
  const mergedTools = [...REGISTERED_TOOLS];
  if (Array.isArray(customTools) && customTools.length > 0) {
    for (const ct of customTools) {
      if (ct && ct.identifier && !mergedTools.some(t => t.identifier === ct.identifier)) {
        mergedTools.push({
          identifier: ct.identifier,
          name: ct.name || ct.identifier,
          category: ct.category || '自定义扩展',
          language: ct.language || 'typescript',
          description: ct.description || '用户二次开发的自定义扩展工具',
          triggerCondition: '当匹配该自研工具的业务场景时在计划中调用',
          parametersSchema: ct.parametersSchema ? (typeof ct.parametersSchema === 'string' ? JSON.parse(ct.parametersSchema) : ct.parametersSchema) : {},
          usage: '用户自定义工具，按照参数定义传入并执行',
          isCustom: true
        });
      }
    }
  }
  return {
    skills: REGISTERED_SKILLS,
    tools: mergedTools
  };
}

/**
 * 生成大模型专用的工具与 Skill 规划知识提示词
 */
function generateToolsSkillsPrompt(customTools = [], search = true) {
  const catalog = getToolsAndSkillsCatalog(customTools);
  
  const skillLines = catalog.skills.map(s => 
    `- **${s.name}** (\`${s.identifier}\`) [${s.category}]：\n` +
    `  * **功能**：${s.description}\n` +
    `  * **触发时机**：${s.triggerCondition}\n` +
    `  * **工作流交付物**：${s.deliverables}`
  ).join('\n');

  const toolLines = catalog.tools.map(t => {
    const isSearchTool = t.identifier === 'starmap_search_web_run';
    let statusNotice = '';
    if (isSearchTool) {
      statusNotice = search ? ' [当前已开启可用]' : ' [当前已禁用 · 用户未开启联网搜索开关]';
    }
    const params = t.parametersSchema?.properties ? Object.keys(t.parametersSchema.properties).join(', ') : '无入参';
    let usageDesc = t.usage;
    if (isSearchTool && !search) {
      usageDesc = '【警告：联网开关已关闭】当前轮次不可直接调用！若需求需要联网搜索，必须在头脑风暴中提示用户点亮输入框下方的【联网搜索】按钮，绝不可擅自尝试调用或伪造调用代码。';
    }
    return `- **${t.name}** (\`${t.identifier}\`) [${t.category} · ${t.language}]${t.isCustom ? ' (用户二次开发工具)' : ''}${statusNotice}：\n` +
      `  * **功能**：${t.description}\n` +
      `  * **触发时机**：${t.triggerCondition}\n` +
      `  * **入参参数**：\`{ ${params} }\`\n` +
      `  * **使用方式**：${usageDesc}`;
  }).join('\n');

  return `\n\n════════════════════════════════════════════════════════════════════════════════\n` +
    `【星图全景工具 (Tools) 与技能 (Skills) 知识库 · 规划模式联动规范】\n` +
    `系统已装载并开放以下全量工具与技能，大模型在规划模式下必须主动将其融入三阶段闭环中：\n\n` +
    `### 一、当前已装载的业务与核心技能 (Skills):\n${skillLines}\n\n` +
    `### 二、当前已装载的核心与自研工具 (Tools):\n${toolLines}\n\n` +
    `### 三、大模型在三阶段中联动工具与技能的执行守则：\n` +
    `1. **第一阶段【头脑风暴 (brainstorming)】**：\n` +
    `   - 在分析需求与澄清疑问时，必须主动对照上方工具与技能清单，判断哪些环节可以通过系统已有工具/技能完成。\n` +
    `   - 在向用户提交的设计方案中，**必须明确列出拟调用的工具与技能标识符**，说明它们如何分工协同。\n` +
    `   - **权限缺位引导**：若需求需要某种未授权的工具（如需要实时搜索但联网开关未开启），必须在第一阶段回复中以自然语言明确告知用户：“检测到该需求需要联网获取最新资讯，请在下方点亮【联网搜索】按钮”，并提供基于离线知识的规划建议，不可直接跳步。\n` +
    `2. **第二阶段【编写计划 (writing-plans)】**：\n` +
    `   - 在拆解各任务时，必须将工具与技能的调用精确落地到具体步骤中。\n` +
    `   - 每个任务如果调用了工具/Skill，必须在任务说明中写出：\`调用工具: <identifier>\`、\`传入参数: <JSON>\` 与 \`预期返回: <描述>\`，作为可检验的验收标准。\n` +
    `3. **第三阶段【执行计划 (executing-plans)】**：\n` +
    `   - 单 Agent 严格按照计划中指定的工具标识符与参数发起调用，验证返回结果是否符合预期。\n` +
    `   - 若工具调用失败，利用自修机制纠正入参重试，最终在交付报告中列出各工具/技能的实际调用情况与成效。\n\n` +
    `### 四、重要输出禁则（防止格式泄漏与伪造调用）：\n` +
    `1. 绝对严禁在回答正文中直接输出任何底层的伪造工具调用标签（包括但不限于 \`< | DSML | function_calls>\`、\`< | DSML | invoke>\`、\`<｜tool calls｜>\`、\`<tool_call>\` 等）。\n` +
    `2. 所有工具调用必须完全依赖系统底层的原生 Function Calling 机制执行。若某工具未被系统挂载或权限被关闭，绝对不得用文本形式输出调用标记；必须以自然中文告知用户并进行方案探讨。\n\n` +
    `### 五、输出排版与交付物格式规范（前端富交互协同）：\n` +
    `1. **结构化计划先行**：在执行多步骤任务前，先以编号清晰列出各步骤清单（如“我需要分两步来完成这个任务：1. [步骤一] 2. [步骤二]。首先，让我执行第 1 步...”），前端会自动将其解析渲染为带有执行进度的可视化看板卡片。\n` +
    `2. **完整文件输出规范**：当交付成果为具体文件（如 HTML 网页、Python 脚本、JSON 配置、Markdown 报告、CSV 等）时，必须使用对应语言的三反引号代码块包裹完整代码，并在代码首行以注释指明推荐文件名（例如 \`<!-- filename: ai_news_report.html -->\` 或 \`# filename: analysis.py\`），前端将直接为其生成【📥 下载文件】与【👁️ 在线网页预览】按钮，严禁把代码截断或与杂乱文字混排。\n` +
    `════════════════════════════════════════════════════════════════════════════════\n`;
}

module.exports = {
  REGISTERED_SKILLS,
  REGISTERED_TOOLS,
  getToolsAndSkillsCatalog,
  generateToolsSkillsPrompt
};
