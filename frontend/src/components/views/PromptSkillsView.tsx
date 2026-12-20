/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 提示词与 Skill 技能/工具集统一中枢视图组件 (PromptSkillsView)
 * 职责：
 * 1. 顶部单行 Tab 栏：支持「全部资源」、「提示词库」、「已装载技能」与新增的「工具集 (Tools · 支持二次开发)」
 * 2. 工具模块：展示大模型可直接调用的高价值自研/收集工具，并支持在线代码二次开发、入参 Schema 调整与沙箱模拟调试
 * 3. 提示词库：支持一键复制模版、跳转智能体对话框运行，以及创建自定义提示词
 * 4. 技能库：展示当前系统内已激活的 Agent 技能规范与触发时机
 */

import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Sparkles,
  Terminal,
  Cpu,
  Search,
  Copy,
  Check,
  Play,
  Plus,
  BookOpen,
  Layers,
  Wand2,
  X,
  Code2,
  ExternalLink,
  Tag,
  Trash2,
  Bot,
  Flame,
  CheckCircle2,
  Clock,
  SlidersHorizontal,
  Wrench,
  Settings2,
  FileCode,
  RotateCcw,
  FileJson,
  PlayCircle,
  CheckSquare,
  Boxes,
  Code,
  Zap,
  Bookmark,
  Camera,
  Share2,
  ChevronRight,
  MoreVertical,
  FolderPlus,
} from 'lucide-react';
import {
  DEFAULT_PROMPTS,
  DEFAULT_SKILLS,
  DEFAULT_TOOLS,
  type PromptItem,
  type SkillItem,
  type ToolItem,
} from '../../data/promptSkillsData';

const CUSTOM_PROMPTS_STORAGE_KEY = 'starmap_custom_prompts_v1';
const CUSTOM_TOOLS_STORAGE_KEY = 'starmap_custom_tools_v1';

const CUSTOM_PROMPT_IMAGES_KEY = 'starmap_custom_prompt_images_v1';
const CUSTOM_CARD_BOOKMARKS_KEY = 'starmap_card_bookmarks_v1';
const CUSTOM_CARD_COLLECTIONS_KEY = 'starmap_card_collections_v1';

// 图3与图4：麦肯锡风格前沿科技与商业洞察封面高清图集
const TECH_COVER_PRESETS = [
  'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80', // 赛博流体核心
  'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=80', // 科技芯片集成电路
  'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80', // 太空星轨与全球互联
  'https://images.unsplash.com/photo-1507499739999-097706ad8914?auto=format&fit=crop&w=800&q=80', // 神经网络与深度学习
  'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=800&q=80', // 现代晶体几何与极光
  'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=800&q=80', // 巍峨雪山与蔚蓝晴空
  'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=800&q=80', // 赛博网络安全与矩阵
  'https://images.unsplash.com/photo-1508739773434-c26b3d09e071?auto=format&fit=crop&w=800&q=80', // 未来光感科技都市
  'https://images.unsplash.com/photo-1532012164546-f432f2e3edd4?auto=format&fit=crop&w=800&q=80', // 智库图谱与智慧之光
  'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=800&q=80', // 现代代码与数据流
  'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80', // 商业摩天大厦与产业创新
  'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=800&q=80', // 开发者敏捷工作台
];

interface PromptSkillsViewProps {
  onNavigateToChat?: (initialPrompt?: string) => void;
}

export const PromptSkillsView: React.FC<PromptSkillsViewProps> = ({ onNavigateToChat }) => {
  // 核心激活的主 Tab：'prompts' | 'skills' | 'tools'
  const [activeTab, setActiveTab] = useState<'prompts' | 'skills' | 'tools'>('prompts');

  // 搜索关键字与分类筛选
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('全部');

  // 用户自定义提示词列表 (持久化存储)
  const [customPrompts, setCustomPrompts] = useState<PromptItem[]>(() => {
    try {
      const stored = localStorage.getItem(CUSTOM_PROMPTS_STORAGE_KEY);
      if (stored) {
        const parsed: PromptItem[] = JSON.parse(stored);
        const mockPromptIds = new Set([
          'prompt-01', 'prompt-02', 'prompt-03', 'prompt-04',
          'prompt-05', 'prompt-06', 'prompt-07', 'prompt-08'
        ]);
        return parsed.filter((p) => !p.isBuiltIn && !mockPromptIds.has(p.id));
      }
      return [];
    } catch {
      return [];
    }
  });

  // 工具集状态（内置工具 + 用户已修改/新增的工具，本地持久化）
  const [toolsList, setToolsList] = useState<ToolItem[]>(() => {
    try {
      const stored = localStorage.getItem(CUSTOM_TOOLS_STORAGE_KEY);
      if (stored) {
        const savedTools: ToolItem[] = JSON.parse(stored);
        const mockToolIds = new Set([
          'tool-py-interpreter', 'tool-fetch-clean-web', 'tool-json-validator',
          'tool-csv-to-markdown', 'tool-cron-evaluator'
        ]);
        return savedTools.filter((t) => t.isCustom || !mockToolIds.has(t.id));
      }
      return [];
    } catch {
      return [];
    }
  });

  // Toast 轻提示
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // 复制状态缓存
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 书签收藏状态持久化
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem(CUSTOM_CARD_BOOKMARKS_KEY);
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch {
      return new Set();
    }
  });

  // 合集状态持久化
  const [collectionIds, setCollectionIds] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem(CUSTOM_CARD_COLLECTIONS_KEY);
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch {
      return new Set();
    }
  });

  // 自定义卡牌封面图片持久化
  const [promptImages, setPromptImages] = useState<Record<string, string>>(() => {
    try {
      const stored = localStorage.getItem(CUSTOM_PROMPT_IMAGES_KEY);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  // 更换封面弹窗状态
  const [imageModalItem, setImageModalItem] = useState<{ id: string; title: string; customImage?: string } | null>(null);
  const [currentImagePreview, setCurrentImagePreview] = useState<string>('');
  const [imageInputUrl, setImageInputUrl] = useState<string>('');
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // 切换收藏状态
  const handleToggleBookmark = (id: string, name: string) => {
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      const isBookmarked = next.has(id);
      if (isBookmarked) {
        next.delete(id);
        showToast(`已取消对《${name}》的书签标记`);
      } else {
        next.add(id);
        showToast(`已将《${name}》添加至书签收藏！`);
      }
      try {
        localStorage.setItem(CUSTOM_CARD_BOOKMARKS_KEY, JSON.stringify([...next]));
      } catch {}
      return next;
    });
    setActiveMenuId(null);
  };

  // 加入知识合集
  const handleAddToCollection = (id: string, name: string) => {
    setCollectionIds((prev) => {
      const next = new Set(prev);
      const inColl = next.has(id);
      if (inColl) {
        next.delete(id);
        showToast(`已从合集中移除《${name}》`);
      } else {
        next.add(id);
        showToast(`已将《${name}》添加至知识合集！`);
      }
      try {
        localStorage.setItem(CUSTOM_CARD_COLLECTIONS_KEY, JSON.stringify([...next]));
      } catch {}
      return next;
    });
    setActiveMenuId(null);
  };

  // 打开卡牌换图弹窗
  const handleOpenImageModal = (item: { id: string; title: string; customImage?: string }) => {
    setImageModalItem(item);
    const existing = promptImages[item.id] || item.customImage || '';
    setCurrentImagePreview(existing);
    setImageInputUrl(existing);
  };

  // 获取麦肯锡风格前沿科技卡片封面
  const getCardCoverUrl = (id: string, index: number, customImg?: string) => {
    if (promptImages[id]) return promptImages[id];
    if (customImg) return customImg;
    return TECH_COVER_PRESETS[index % TECH_COVER_PRESETS.length];
  };

  // 保存自定义封面
  const handleSaveCustomImage = () => {
    if (!imageModalItem) return;
    const finalUrl = currentImagePreview.trim() || imageInputUrl.trim();
    if (!finalUrl) {
      showToast('请先选择或输入图片');
      return;
    }
    setPromptImages((prev) => {
      const next = { ...prev, [imageModalItem.id]: finalUrl };
      try {
        localStorage.setItem(CUSTOM_PROMPT_IMAGES_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    showToast(`已成功更换《${imageModalItem.title}》的封面！`);
    setImageModalItem(null);
  };

  // 恢复默认图片
  const handleResetDefaultImage = () => {
    if (!imageModalItem) return;
    setPromptImages((prev) => {
      const next = { ...prev };
      delete next[imageModalItem.id];
      try {
        localStorage.setItem(CUSTOM_PROMPT_IMAGES_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    showToast(`已恢复《${imageModalItem.title}》的默认立绘`);
    setImageModalItem(null);
  };

  // 本地文件上传图片 (转换为 Base64)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('请选择有效的图片文件 (PNG/JPG/WEBP)');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setCurrentImagePreview(dataUrl);
      setImageInputUrl('');
    };
    reader.readAsDataURL(file);
  };

  // 查看 Skill 详细规格的弹窗
  const [activeSkillModal, setActiveSkillModal] = useState<SkillItem | null>(null);

  // 新建自定义提示词模态框
  const [isCreatePromptModalOpen, setIsCreatePromptModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<PromptItem['category']>('工作复盘');
  const [newRole, setNewRole] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newContent, setNewContent] = useState('');

  // 二次开发 / 新建工具模态框状态
  const [isToolEditorOpen, setIsToolEditorOpen] = useState(false);
  const [editingTool, setEditingTool] = useState<ToolItem | null>(null);
  const [toolModalSubTab, setToolModalSubTab] = useState<'code' | 'schema' | 'sandbox'>('code');

  // 编辑工具表单字段
  const [formToolName, setFormToolName] = useState('');
  const [formToolIdentifier, setFormToolIdentifier] = useState('');
  const [formToolCategory, setFormToolCategory] = useState<ToolItem['category']>('脚本运算');
  const [formToolLanguage, setFormToolLanguage] = useState<ToolItem['language']>('python');
  const [formToolDescription, setFormToolDescription] = useState('');
  const [formToolSchema, setFormToolSchema] = useState('');
  const [formToolSourceCode, setFormToolSourceCode] = useState('');
  const [formToolVersion, setFormToolVersion] = useState('v1.0.0');

  // 在线调试模拟状态
  const [sandboxInputArgs, setSandboxInputArgs] = useState('{\n  "code": "print(2 ** 10)"\n}');
  const [sandboxRunning, setSandboxRunning] = useState(false);
  const [sandboxOutput, setSandboxOutput] = useState<any | null>(null);

  // 复制文本至剪贴板
  const handleCopyText = (text: string, id: string, tip: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      showToast(tip);
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  // 持久化用户自定义提示词
  const handleSaveCustomPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;

    const newPrompt: PromptItem = {
      id: `prompt-custom-${Date.now()}`,
      title: newTitle.trim(),
      category: newCategory,
      role: newRole.trim() || '自定义智能助手',
      description: newDesc.trim() || '用户自定义专享提示词',
      promptTemplate: newContent.trim(),
      tags: ['用户自定义'],
      isBuiltIn: false,
      usageCount: 1,
    };

    const updated = [newPrompt, ...customPrompts];
    setCustomPrompts(updated);
    try {
      localStorage.setItem(CUSTOM_PROMPTS_STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {}

    setNewTitle('');
    setNewRole('');
    setNewDesc('');
    setNewContent('');
    setIsCreatePromptModalOpen(false);
    showToast(`已成功创建自定义提示词《${newPrompt.title}》！`);
  };

  // 删除自定义提示词
  const handleDeleteCustomPrompt = (id: string, title: string) => {
    if (confirm(`确定要删除提示词《${title}》吗？`)) {
      const updated = customPrompts.filter((p) => p.id !== id);
      setCustomPrompts(updated);
      try {
        localStorage.setItem(CUSTOM_PROMPTS_STORAGE_KEY, JSON.stringify(updated));
      } catch (e) {}
      showToast('已删除提示词');
    }
  };

  // 打开工具二次开发编辑器
  const handleOpenToolEditor = (tool?: ToolItem) => {
    if (tool) {
      setEditingTool(tool);
      setFormToolName(tool.name);
      setFormToolIdentifier(tool.identifier);
      setFormToolCategory(tool.category);
      setFormToolLanguage(tool.language);
      setFormToolDescription(tool.description);
      setFormToolSchema(tool.parametersSchema);
      setFormToolSourceCode(tool.sourceCode);
      setFormToolVersion(tool.version);

      // 根据工具初始化示例测试入参
      if (tool.identifier === 'run_python_interpreter') {
        setSandboxInputArgs(JSON.stringify({ code: "import math\nresult = [math.sqrt(i) for i in [4, 9, 16, 25]]\nprint('计算完成:', result)", timeout_seconds: 5 }, null, 2));
      } else if (tool.identifier === 'fetch_and_clean_webpage') {
        setSandboxInputArgs(JSON.stringify({ url: "https://news.ycombinator.com", max_length: 2000 }, null, 2));
      } else if (tool.identifier === 'json_schema_validator') {
        setSandboxInputArgs(JSON.stringify({ raw_text: "```json\n{\"title\": \"示例任务\", \"status\": \"done\"}\n```", required_keys: ["title", "status"] }, null, 2));
      } else if (tool.identifier === 'csv_to_markdown_converter') {
        setSandboxInputArgs(JSON.stringify({ csv_data: "姓名,角色,当前阶段\n张三,架构师,需求评审\n李四,算法工程师,模型调优", delimiter: "," }, null, 2));
      } else if (tool.identifier === 'cron_expression_evaluator') {
        setSandboxInputArgs(JSON.stringify({ cron_expr: "*/10 * * * *", iterations: 3 }, null, 2));
      } else {
        setSandboxInputArgs('{\n  "query": "测试输入"\n}');
      }
    } else {
      // 新建空白工具
      setEditingTool(null);
      setFormToolName('');
      setFormToolIdentifier('');
      setFormToolCategory('脚本运算');
      setFormToolLanguage('python');
      setFormToolDescription('');
      setFormToolSchema(JSON.stringify({ type: 'object', properties: { input: { type: 'string', description: '输入文本' } }, required: ['input'] }, null, 2));
      setFormToolSourceCode(`def custom_tool(input: str) -> dict:\n    """\n    自定义业务工具核心入口\n    """\n    return {\n        "status": "success",\n        "message": f"处理完成: {input}"\n    }\n`);
      setFormToolVersion('v1.0.0');
      setSandboxInputArgs(JSON.stringify({ input: "Hello World" }, null, 2));
    }
    setToolModalSubTab('code');
    setSandboxOutput(null);
    setIsToolEditorOpen(true);
  };

  // 保存工具二次开发结果
  const handleSaveTool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formToolName.trim() || !formToolIdentifier.trim()) {
      alert('请填写工具名称与函数唯一标识符');
      return;
    }

    // 校验 JSON Schema 是否合法
    try {
      JSON.parse(formToolSchema);
    } catch (err: any) {
      alert('参数 JSON Schema 格式不合法，请检查 JSON 语法：' + err.message);
      setToolModalSubTab('schema');
      return;
    }

    const isNew = !editingTool;
    const nowStr = new Date().toISOString().split('T')[0];

    const updatedItem: ToolItem = {
      id: editingTool ? editingTool.id : `tool-custom-${Date.now()}`,
      name: formToolName.trim(),
      identifier: formToolIdentifier.trim().replace(/[^a-zA-Z0-9_]/g, '_'),
      category: formToolCategory,
      language: formToolLanguage,
      description: formToolDescription.trim(),
      parametersSchema: formToolSchema.trim(),
      sourceCode: formToolSourceCode.trim(),
      author: editingTool ? editingTool.author : '开发者专享',
      version: formToolVersion.trim() || 'v1.0.0',
      isCustom: true,
      updatedAt: nowStr,
    };

    let updatedList: ToolItem[];
    if (isNew) {
      updatedList = [updatedItem, ...toolsList];
    } else {
      updatedList = toolsList.map((t) => (t.id === updatedItem.id ? updatedItem : t));
    }

    setToolsList(updatedList);
    try {
      localStorage.setItem(CUSTOM_TOOLS_STORAGE_KEY, JSON.stringify(updatedList));
    } catch (e) {}

    setIsToolEditorOpen(false);
    showToast(isNew ? `已创建并装载工具《${updatedItem.name}》！` : `工具《${updatedItem.name}》二次开发代码已保存并生效！`);
  };

  // 重置内置工具为系统初始代码
  const handleResetTool = (toolId: string) => {
    const defaultOne = DEFAULT_TOOLS.find((t) => t.id === toolId);
    if (!defaultOne) return;
    if (confirm(`确定要将工具《${defaultOne.name}》还原为系统预置版本吗？您的二次开发修改将被重置。`)) {
      const updatedList = toolsList.map((t) => (t.id === toolId ? defaultOne : t));
      setToolsList(updatedList);
      try {
        localStorage.setItem(CUSTOM_TOOLS_STORAGE_KEY, JSON.stringify(updatedList));
      } catch (e) {}
      setIsToolEditorOpen(false);
      showToast(`已还原《${defaultOne.name}》为初始预置版本`);
    }
  };

  // 删除自定义工具
  const handleDeleteTool = (toolId: string, toolName: string) => {
    if (confirm(`确定要删除工具《${toolName}》吗？`)) {
      const updated = toolsList.filter((t) => t.id !== toolId);
      setToolsList(updated);
      try {
        localStorage.setItem(CUSTOM_TOOLS_STORAGE_KEY, JSON.stringify(updated));
      } catch (e) {}
      showToast(`已删除工具《${toolName}》`);
    }
  };

  // 模拟沙箱调试运行
  const handleRunSandboxTest = () => {
    let parsedArgs: any = {};
    try {
      parsedArgs = JSON.parse(sandboxInputArgs);
    } catch (err: any) {
      alert('测试入参必须是合法 JSON 格式！' + err.message);
      return;
    }

    setSandboxRunning(true);
    setSandboxOutput(null);

    setTimeout(() => {
      setSandboxRunning(false);
      // 简单根据工具与入参生成真实感仿真响应
      const id = formToolIdentifier;
      if (id === 'run_python_interpreter') {
        const codeText = parsedArgs.code || '';
        setSandboxOutput({
          status: 'success',
          execution_time_ms: 38,
          sandbox_engine: 'Python 3.11 Isolated Subprocess (UV)',
          stdout: codeText.includes('print') ? '执行输出: [2.0, 3.0, 4.0, 5.0]' : '',
          return_value: {
            result: '代码安全沙箱运行完成，内存占用 14.2 MB',
            variables_captured: { result: '[2.0, 3.0, 4.0, 5.0]' },
          },
        });
      } else if (id === 'fetch_and_clean_webpage') {
        setSandboxOutput({
          status: 'success',
          execution_time_ms: 124,
          url: parsedArgs.url || 'https://news.ycombinator.com',
          markdown_content: '### Hacker News Top Stories\n1. Show HN: Antigravity Code Agent\n2. Open-source LLM Reasoning Benchmarks (Score: 320)\n3. Python 3.14 Free-threading Speedup',
          truncated: false,
          char_count: 148,
        });
      } else if (id === 'json_schema_validator') {
        setSandboxOutput({
          status: 'success',
          execution_time_ms: 12,
          valid: true,
          repaired: true,
          cleaned_data: { title: '示例任务', status: 'done' },
          missing_keys: [],
        });
      } else if (id === 'csv_to_markdown_converter') {
        setSandboxOutput({
          status: 'success',
          execution_time_ms: 15,
          markdown_table: '| 姓名 | 角色 | 当前阶段 |\n| --- | --- | --- |\n| 张三 | 架构师 | 需求评审 |\n| 李四 | 算法工程师 | 模型调优 |',
        });
      } else if (id === 'cron_expression_evaluator') {
        setSandboxOutput({
          status: 'success',
          execution_time_ms: 8,
          expression: parsedArgs.cron_expr || '*/10 * * * *',
          human_readable: '每隔 10 分钟自动调度执行一次',
          next_runs_estimate: [
            new Date(Date.now() + 600000).toLocaleString(),
            new Date(Date.now() + 1200000).toLocaleString(),
            new Date(Date.now() + 1800000).toLocaleString(),
          ],
        });
      } else {
        setSandboxOutput({
          status: 'success',
          execution_time_ms: 22,
          echo_input: parsedArgs,
          response: `自定义工具 [${id}] 执行成功，返回模拟响应。`,
        });
      }
    }, 450);
  };

  // 综合提示词列表（内置 + 自定义）
  const allPrompts = useMemo(() => {
    return [...customPrompts, ...DEFAULT_PROMPTS];
  }, [customPrompts]);

  // 根据当前激活的 3 个 Tab 智能提供专属分类选项
  const categoryOptions = useMemo(() => {
    if (activeTab === 'tools') {
      return ['全部', '脚本运算', '网络检索', '结构校验', '数据处理', '图表生成'];
    }
    if (activeTab === 'skills') {
      return ['全部', '界面交互', '自动化', '设计创意', '工程规范', '数据智能'];
    }
    return ['全部', '工作复盘', '事件推进', '知识加工', '代码架构', '商业洞察'];
  }, [activeTab]);

  // 重置选中的分类当不在可用分类时
  useEffect(() => {
    if (!categoryOptions.includes(selectedCategory)) {
      setSelectedCategory('全部');
    }
  }, [activeTab, categoryOptions, selectedCategory]);

  // 筛选后的提示词列表
  const filteredPrompts = useMemo(() => {
    return allPrompts.filter((p) => {
      const matchSearch =
        !searchKeyword.trim() ||
        p.title.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        p.description.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        p.promptTemplate.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        p.tags.some((t) => t.toLowerCase().includes(searchKeyword.toLowerCase()));

      const matchCat = selectedCategory === '全部' || p.category === selectedCategory;
      return matchSearch && matchCat;
    });
  }, [allPrompts, searchKeyword, selectedCategory]);

  // 筛选后的 Skills 列表
  const filteredSkills = useMemo(() => {
    return DEFAULT_SKILLS.filter((s) => {
      const matchSearch =
        !searchKeyword.trim() ||
        s.name.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        s.identifier.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        s.description.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        s.tools.some((t) => t.toLowerCase().includes(searchKeyword.toLowerCase()));

      const matchCat = selectedCategory === '全部' || s.category === selectedCategory;
      return matchSearch && matchCat;
    });
  }, [searchKeyword, selectedCategory]);

  // 筛选后的 Tools 列表
  const filteredTools = useMemo(() => {
    return toolsList.filter((t) => {
      const matchSearch =
        !searchKeyword.trim() ||
        t.name.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        t.identifier.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        t.description.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        t.sourceCode.toLowerCase().includes(searchKeyword.toLowerCase());

      const matchCat = selectedCategory === '全部' || t.category === selectedCategory;
      return matchSearch && matchCat;
    });
  }, [toolsList, searchKeyword, selectedCategory]);

  // 语言图标与背景徽章辅助函数
  const getLanguageBadge = (lang: ToolItem['language']) => {
    switch (lang) {
      case 'python':
        return {
          label: 'Python',
          bg: 'bg-[#C9C5FF] text-[#080F35] border-[#C9C5FF]',
          dot: 'bg-[#C9C5FF]',
        };
      case 'typescript':
        return {
          label: 'TypeScript',
          bg: 'bg-[#E8EFFF] text-[#0131CD] border-[#C9C5FF]',
          dot: 'bg-[#0131CD]',
        };
      case 'javascript':
        return {
          label: 'JavaScript',
          bg: 'bg-[#C9C5FF] text-[#080F35] border-[#C9C5FF]',
          dot: 'bg-[#C9C5FF]',
        };
      default:
        return {
          label: 'Code',
          bg: 'bg-slate-50 text-slate-700 border-slate-200',
          dot: 'bg-slate-400',
        };
    }
  };

  // 麦肯锡高端科技风格卡片渲染函数 (配色与系统浅色整体一致，悬停触发麦肯锡经典宝蓝下划线与浮起投影)
  const renderMckinseyCard = (opts: {
    id: string;
    index: number;
    badgeText: string;
    subLabel: string;
    category: string;
    title: string;
    description: string;
    customImage?: string;
    actionLabel: string;
    actionIcon: React.ReactNode;
    actionTitle: string;
    onAction: () => void;
    onCopy: () => void;
    copyTip: string;
    onCardClick: () => void;
    metaInfo: string;
    menuContent: React.ReactNode;
  }) => {
    const isBookmarked = bookmarkedIds.has(opts.id);
    const coverUrl = getCardCoverUrl(opts.id, opts.index, opts.customImage);

    // 瀑布流中提供不同卡片封面比例变化 (部分 16:9，部分 4:3 纵深大图，上下自适应咬合)
    const isTallVariant = opts.index % 3 === 1;

    return (
      <div
        key={opts.id}
        onClick={opts.onCardClick}
        className="group break-inside-avoid inline-block w-full mb-5 bg-white rounded-xl border border-slate-200/90 hover:border-[#0131CD]/50 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer select-none overflow-hidden"
      >
        {/* 1. 顶部科技摄影封面图 (纯粹无遮挡，1:1 图1瀑布流与图2/图3原版) */}
        <div className={`relative w-full overflow-hidden bg-slate-100 shrink-0 ${
          isTallVariant ? 'h-52' : 'h-40'
        }`}>
          <img
            src={coverUrl}
            alt={opts.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
          />

          {/* 悬停微型三点菜单 */}
          <div className="absolute top-2.5 left-2.5 z-20" data-kaggle-menu>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveMenuId(activeMenuId === opts.id ? null : opts.id);
              }}
              className="p-1 text-white/90 hover:text-white bg-black/50 hover:bg-black/80 backdrop-blur-md rounded-md opacity-0 group-hover:opacity-100 transition-all cursor-pointer shadow-xs"
              title="更多操作"
            >
              <MoreVertical size={13} />
            </button>
            {activeMenuId === opts.id && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute left-0 top-8 z-40 bg-white text-slate-800 rounded-xl shadow-2xl border border-slate-200 py-1.5 min-w-[175px] animate-in fade-in zoom-in-95 duration-100 text-xs"
              >
                {opts.menuContent}
              </div>
            )}
          </div>

          {/* 悬停更换封面相机按钮 */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenImageModal({ id: opts.id, title: opts.title, customImage: opts.customImage });
            }}
            className="absolute bottom-2.5 right-2.5 z-20 px-2 py-1 rounded-md bg-black/60 hover:bg-black/85 text-white text-[10px] font-medium backdrop-blur-md opacity-0 group-hover:opacity-100 transition-all duration-200 flex items-center gap-1 cursor-pointer shadow-md"
            title="更换封面图片"
          >
            <Camera size={12} />
            <span>换图</span>
          </button>
        </div>

        {/* 2. 下半部麦肯锡经典卡片排版内容区 */}
        <div className="p-4 sm:p-5 flex flex-col bg-white">
          {/* 小分类标签 (Case Study 规范，悬停变蓝) */}
          <div className="text-[11.5px] font-medium text-slate-400 group-hover:text-[#0131CD] transition-colors tracking-wide">
            {opts.badgeText === 'PROMPT' ? 'Prompt Template' : opts.badgeText === 'SKILL' ? 'Agent Skill' : 'Tool Function'} · {opts.category}
          </div>

          {/* 核心粗体大标题 + 标志性向右粗箭头 › (悬停时标题变为经典麦肯锡宝蓝加下划线) */}
          <h3
            className="text-[16px] sm:text-[17px] font-bold text-slate-900 group-hover:text-[#080F35] group-hover:underline underline-offset-4 decoration-2 leading-snug tracking-tight transition-colors mt-2"
            title={opts.title}
          >
            <span>{opts.title}</span>
            <span className="inline-block ml-1.5 text-lg font-bold leading-none text-slate-300 group-hover:text-[#080F35] group-hover:translate-x-1 transition-all">
              ›
            </span>
          </h3>

          {/* 描述文本 (柔和深灰) */}
          <p className="text-[12px] text-slate-600 leading-relaxed font-normal mt-2.5 transition-colors line-clamp-3">
            {opts.description}
          </p>

          {/* 底部麦肯锡 1:1 原版 Save & Share 操作栏 */}
          <div className="pt-3.5 mt-4 border-t border-slate-100 flex items-center justify-between text-xs transition-colors">
            {/* 左侧 Save & Share 操作组 */}
            <div className="flex items-center gap-4 text-[12px]">
              {/* Save 收藏 (1:1 麦肯锡原版) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleBookmark(opts.id, opts.title);
                }}
                className={`flex items-center gap-1.5 font-medium transition-colors cursor-pointer ${
                  isBookmarked
                    ? 'text-[#080F35] font-semibold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
                title="收藏本卡片 (Save)"
              >
                <Bookmark size={13} className={isBookmarked ? 'fill-[#0131CD] text-[#080F35]' : ''} />
                <span>{isBookmarked ? 'Saved' : 'Save'}</span>
              </button>

              {/* Share / Run 运行或分享 */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  opts.onAction();
                }}
                className="flex items-center gap-1.5 font-medium text-slate-500 hover:text-[#0131CD] transition-colors cursor-pointer"
                title={opts.actionTitle}
              >
                <Share2 size={13} />
                <span>Share</span>
              </button>

              {/* 快捷复制 */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  opts.onCopy();
                }}
                className="p-1 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                title={opts.copyTip}
              >
                {copiedId === opts.id ? <Check size={13} className="text-[#080F35]" /> : <Copy size={13} />}
              </button>
            </div>

            {/* 右侧指标或时间戳 */}
            <div className="text-[11px] text-slate-400 transition-colors">
              {opts.metaInfo}
            </div>
          </div>
        </div>
      </div>
    );
  };


  const [headerPortal, setHeaderPortal] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setHeaderPortal(document.getElementById('daozang-header-portal'));
  }, []);

  // 顶部蓝色标题栏融合视图：嵌入式 Tab 导航 + 右侧动态操作按钮
  const portalHeaderBar = (
    <>
      <nav className="flex items-center gap-1.5 h-full" role="tablist" aria-label="太玄道藏导航">
        {(
          [
            { key: 'prompts', label: '提示词库', count: allPrompts.length, icon: Wand2 },
            { key: 'skills', label: '已装载技能', count: DEFAULT_SKILLS.length, icon: Cpu },
            { key: 'tools', label: '工具集', count: toolsList.length, icon: Wrench },
          ] as const
        ).map((item) => {
          const active = activeTab === item.key;
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(item.key)}
              className={`relative h-[38px] px-3.5 rounded-lg text-[13.5px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                active
                  ? 'bg-white/18 text-white font-bold shadow-2xs'
                  : 'text-white/75 hover:text-white hover:bg-white/10 font-medium'
              }`}
            >
              <Icon size={14} className={active ? 'text-[#B9FC01]' : ''} />
              <span>{item.label}</span>
              <span
                className={`text-[10.5px] px-1.5 py-0.2 rounded-full font-bold tabular-nums ${
                  active ? 'bg-white/25 text-white' : 'bg-white/12 text-white/80'
                }`}
              >
                {item.count}
              </span>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute left-3 right-3 -bottom-[11px] h-[2.5px] rounded-full bg-gradient-to-r from-[#38BDF8] to-[#B9FC01]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* 右侧动态操作按钮 */}
      <div className="flex items-center gap-2 shrink-0">
        {activeTab === 'tools' ? (
          <button
            type="button"
            onClick={() => handleOpenToolEditor()}
            className="h-[34px] px-3.5 rounded-xl bg-white/18 hover:bg-white/28 border border-white/25 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} className="text-[#B9FC01]" />
            <span>新建工具</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsCreatePromptModalOpen(true)}
            className="h-[34px] px-3.5 rounded-xl bg-white/18 hover:bg-white/28 border border-white/25 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} className="text-[#B9FC01]" />
            <span>新建提示词</span>
          </button>
        )}
      </div>
    </>
  );

  return (
    <div className="w-full h-full min-h-[calc(100vh-60px)] flex flex-col bg-[#E8EFFF] p-4 sm:p-5 space-y-4 text-slate-900">
      {/* Toast 提示浮窗 */}
      {toastMessage && (
        <div className="fixed top-5 right-8 z-50 px-4 py-2 rounded-xl bg-slate-900/95 text-white text-xs font-medium shadow-2xl backdrop-blur-md flex items-center gap-2 animate-in fade-in slide-in-from-top-3">
          <CheckCircle2 size={14} className="text-[#080F35]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 将 Tab 导航与新建操作直接融入顶部蓝色标题栏 */}
      {headerPortal && createPortal(portalHeaderBar, headerPortal)}

      {/* 顶部精简控制栏：统一全站白色圆角 Tab 栏尺寸、边框、配色与字体大小 */}
      <div className="min-h-[54px] bg-white/96 rounded-2xl border border-[#C9C5FF] shadow-[0_4px_20px_-4px_rgba(8,15,53,0.05)] px-4 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[#080F35]/55 font-semibold mr-1 text-[13px]">频道:</span>
          {categoryOptions.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`h-[38px] px-3.5 rounded-xl text-[14px] transition-all cursor-pointer flex items-center whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-[#0131CD] text-white border border-[#0131CD] font-bold shadow-[0_4px_12px_rgba(1,49,205,0.22)]'
                  : 'text-[#080F35]/72 hover:text-[#0131CD] hover:bg-[#E8EFFF] border border-transparent hover:border-[#C9C5FF] font-semibold'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* 搜索框 */}
        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 w-full sm:w-64 focus-within:bg-white focus-within:border-[#0131CD] focus-within:ring-2 focus-within:ring-[#C9C5FF] transition-all">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            placeholder="搜索资产、技能、工具..."
            className="w-full text-xs bg-transparent outline-none placeholder:text-slate-400 text-slate-800"
          />
          {searchKeyword && (
            <button onClick={() => setSearchKeyword('')} className="text-slate-400 hover:text-slate-600">
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      {/* 主体卡片瀑布流展示区 (1:1 图 1 瀑布流布局: columns-1 sm:columns-2 lg:columns-3 xl:columns-4) */}
      <div className="space-y-6">
        {/* ========================================================= */}
        {/* 1. 工具集 (Tools · 支持二次开发) 瀑布流 (activeTab 为 tools) */}
        {/* ========================================================= */}
        {activeTab === 'tools' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <Wrench size={14} className="text-[#0131CD]" />
                <span>可被大模型调用并支持二次开发的工具库 (Tools · {filteredTools.length})</span>
              </span>
              <span>可复制标准 Function Calling Schema 注入对话，或在线编辑源码调试</span>
            </div>

            {filteredTools.length === 0 ? (
              toolsList.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center flex flex-col items-center justify-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#C9C5FF] text-[#080F35] flex items-center justify-center shadow-xs">
                    <Wrench size={26} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-slate-800">暂无二次开发工具</h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      已清空初始 mock 工具。您可以点击下方按钮在线编写支持大模型调用的自研工具，支持多语言与沙箱模拟调试。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenToolEditor()}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>新建自研工具</span>
                  </button>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center text-slate-400 text-xs">
                  未找到匹配的工具
                </div>
              )
            ) : (
              <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 2xl:columns-4 gap-5">
                {filteredTools.map((tool, index) =>
                  renderMckinseyCard({
                    id: tool.id,
                    index,
                    badgeText: 'TOOL',
                    subLabel: tool.author || '系统内置',
                    category: tool.category,
                    title: tool.name,
                    description: tool.description,
                    actionLabel: '二次开发',
                    actionIcon: <Code2 size={13} />,
                    actionTitle: '打开工具二次开发工作台',
                    onAction: () => handleOpenToolEditor(tool),
                    onCopy: () =>
                      handleCopyText(
                        JSON.stringify(
                          {
                            name: tool.identifier,
                            description: tool.description,
                            parameters: JSON.parse(tool.parametersSchema || '{}'),
                          },
                          null,
                          2
                        ),
                        tool.id,
                        `已复制工具《${tool.name}》的 Function Calling Schema！`
                      ),
                    copyTip: '复制 Function Schema',
                    onCardClick: () => handleOpenToolEditor(tool),
                    metaInfo: tool.updatedAt || '最新',
                    menuContent: (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveMenuId(null);
                            handleOpenImageModal({ id: tool.id, title: tool.name });
                          }}
                          className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer font-medium"
                        >
                          <Camera size={14} className="text-[#0131CD]" />
                          <span>更换卡牌封面图片</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddToCollection(tool.id, tool.name)}
                          className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                        >
                          <FolderPlus size={14} className="text-slate-500" />
                          <span>{collectionIds.has(tool.id) ? '从合集中移除' : '加入知识合集'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleBookmark(tool.id, tool.name)}
                          className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                        >
                          <Bookmark size={14} className={bookmarkedIds.has(tool.id) ? 'text-[#080F35] fill-[#0131CD]' : 'text-slate-500'} />
                          <span>{bookmarkedIds.has(tool.id) ? '已收藏 (Bookmarked)' : '收藏工具'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveMenuId(null);
                            handleOpenToolEditor(tool);
                          }}
                          className="w-full px-3 py-2 text-left text-[#0131CD] font-semibold hover:bg-[#E8EFFF] flex items-center gap-2 cursor-pointer"
                        >
                          <Code2 size={14} />
                          <span>二次开发 / 调试工作台</span>
                        </button>
                        {tool.isCustom && !DEFAULT_TOOLS.some((d) => d.id === tool.id) && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuId(null);
                              handleDeleteTool(tool.id, tool.name);
                            }}
                            className="w-full px-3 py-2 text-left text-[#080F35] hover:bg-[#E8EFFF] flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 size={14} />
                            <span>删除自定义工具</span>
                          </button>
                        )}
                      </>
                    ),
                  })
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* 2. Skill 技能卡片区块 瀑布流 (activeTab 为 skills) */}
        {/* ========================================================= */}
        {activeTab === 'skills' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <Cpu size={14} className="text-[#0131CD]" />
                <span>当前环境已加载的核心技能 (Skills · {filteredSkills.length})</span>
              </span>
              <span>大模型可通过自然语言或 @skill 自动调度</span>
            </div>

            {filteredSkills.length === 0 ? (
              DEFAULT_SKILLS.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center flex flex-col items-center justify-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#E8EFFF] text-[#0131CD] flex items-center justify-center shadow-xs">
                    <Cpu size={26} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-slate-800">暂无装载的 Agent 技能</h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      当前环境暂未装载外部 Skill 扩展规范。系统支持后续动态接入技能规范与智能体工作流。
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center text-slate-400 text-xs">
                  未找到匹配的 Skill 技能
                </div>
              )
            ) : (
              <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 2xl:columns-4 gap-5">
                {filteredSkills.map((skill, index) =>
                  renderMckinseyCard({
                    id: skill.id,
                    index,
                    badgeText: 'SKILL',
                    subLabel: skill.source || '核心技能',
                    category: skill.category,
                    title: skill.name,
                    description: skill.description,
                    actionLabel: '规范详情',
                    actionIcon: <ExternalLink size={13} />,
                    actionTitle: '查看完整规范与触发时机',
                    onAction: () => setActiveSkillModal(skill),
                    onCopy: () =>
                      handleCopyText(
                        skill.exampleInstruction,
                        skill.id,
                        `已复制技能《${skill.name}》的触发指令！`
                      ),
                    copyTip: '复制触发指令',
                    onCardClick: () => setActiveSkillModal(skill),
                    metaInfo: skill.version,
                    menuContent: (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveMenuId(null);
                            handleOpenImageModal({ id: skill.id, title: skill.name });
                          }}
                          className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer font-medium"
                        >
                          <Camera size={14} className="text-[#0131CD]" />
                          <span>更换卡牌封面图片</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddToCollection(skill.id, skill.name)}
                          className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                        >
                          <FolderPlus size={14} className="text-slate-500" />
                          <span>{collectionIds.has(skill.id) ? '从合集中移除' : '加入知识合集'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleBookmark(skill.id, skill.name)}
                          className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                        >
                          <Bookmark size={14} className={bookmarkedIds.has(skill.id) ? 'text-[#080F35] fill-[#0131CD]' : 'text-slate-500'} />
                          <span>{bookmarkedIds.has(skill.id) ? '已收藏 (Bookmarked)' : '收藏技能'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveMenuId(null);
                            setActiveSkillModal(skill);
                          }}
                          className="w-full px-3 py-2 text-left text-[#0131CD] font-semibold hover:bg-[#E8EFFF] flex items-center gap-2 cursor-pointer"
                        >
                          <ExternalLink size={14} />
                          <span>查看完整规范详情</span>
                        </button>
                      </>
                    ),
                  })
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* 3. Prompts 提示词卡片区块 瀑布流 (activeTab 为 prompts) */}
        {/* ========================================================= */}
        {activeTab === 'prompts' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <Wand2 size={14} className="text-[#0131CD]" />
                <span>高品质业务提示词资产库 (Prompts · {filteredPrompts.length})</span>
              </span>
              <span>支持一键复制或直接在智能体中运行体验</span>
            </div>

            {filteredPrompts.length === 0 ? (
              allPrompts.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center flex flex-col items-center justify-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#E8EFFF] text-[#0131CD] flex items-center justify-center shadow-xs">
                    <Wand2 size={26} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-slate-800">暂无提示词资产</h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      已清空所有初始 mock 假数据。您可以点击下方按钮创建您专属的业务提示词与思考模版，支持在智能体中一键运行。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsCreatePromptModalOpen(true)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0131CD] hover:bg-[#0131CD] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>新建第一个提示词</span>
                  </button>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center text-slate-400 text-xs">
                  未找到匹配的提示词模版
                </div>
              )
            ) : (
              <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 2xl:columns-4 gap-5">
                {filteredPrompts.map((prompt, index) =>
                  renderMckinseyCard({
                    id: prompt.id,
                    index,
                    badgeText: 'PROMPT',
                    subLabel: prompt.role || '提示词专家',
                    category: prompt.category,
                    title: prompt.title,
                    description: prompt.description,
                    customImage: prompt.customImage,
                    actionLabel: '运行体验',
                    actionIcon: <Play size={13} fill="currentColor" />,
                    actionTitle: '在智能体对话框中直接运行',
                    onAction: () => {
                      if (onNavigateToChat) {
                        onNavigateToChat(prompt.promptTemplate);
                      } else {
                        handleCopyText(prompt.promptTemplate, prompt.id, '已复制提示词！');
                      }
                    },
                    onCopy: () =>
                      handleCopyText(
                        prompt.promptTemplate,
                        prompt.id,
                        `已复制提示词《${prompt.title}》！`
                      ),
                    copyTip: '复制 Prompt 模版',
                    onCardClick: () => {
                      if (onNavigateToChat) {
                        onNavigateToChat(prompt.promptTemplate);
                      } else {
                        handleCopyText(prompt.promptTemplate, prompt.id, `已复制提示词《${prompt.title}》！`);
                      }
                    },
                    metaInfo: prompt.usageCount ? `${prompt.usageCount} 次使用` : '自定义资产',
                    menuContent: (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveMenuId(null);
                            handleOpenImageModal({ id: prompt.id, title: prompt.title, customImage: prompt.customImage });
                          }}
                          className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer font-medium"
                        >
                          <Camera size={14} className="text-[#0131CD]" />
                          <span>更换卡牌封面图片</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddToCollection(prompt.id, prompt.title)}
                          className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                        >
                          <FolderPlus size={14} className="text-slate-500" />
                          <span>{collectionIds.has(prompt.id) ? '从合集中移除' : '加入知识合集'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleBookmark(prompt.id, prompt.title)}
                          className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                        >
                          <Bookmark size={14} className={bookmarkedIds.has(prompt.id) ? 'text-[#080F35] fill-[#0131CD]' : 'text-slate-500'} />
                          <span>{bookmarkedIds.has(prompt.id) ? '已收藏 (Bookmarked)' : '收藏提示词'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveMenuId(null);
                            if (onNavigateToChat) {
                              onNavigateToChat(prompt.promptTemplate);
                            } else {
                              handleCopyText(prompt.promptTemplate, prompt.id, '已复制提示词！');
                            }
                          }}
                          className="w-full px-3 py-2 text-left text-[#0131CD] font-semibold hover:bg-[#E8EFFF] flex items-center gap-2 cursor-pointer"
                        >
                          <Play size={13} fill="currentColor" />
                          <span>在智能体对话中运行</span>
                        </button>
                        {!prompt.isBuiltIn && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuId(null);
                              handleDeleteCustomPrompt(prompt.id, prompt.title);
                            }}
                            className="w-full px-3 py-2 text-left text-[#080F35] hover:bg-[#E8EFFF] flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 size={14} />
                            <span>删除此提示词</span>
                          </button>
                        )}
                      </>
                    ),
                  })
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* 工具二次开发与在线沙箱调试工作台弹窗 (ToolEditorModal) */}
      {/* ========================================================= */}
      {isToolEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 w-full max-w-3xl max-h-[92vh] flex flex-col space-y-4 animate-in zoom-in-95 duration-150 text-left overflow-hidden">
            {/* 弹窗头部 */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#E8EFFF] text-[#0131CD] flex items-center justify-center font-bold">
                  <Code2 size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {editingTool ? `二次开发工具：《${editingTool.name}》` : '新建自定义大模型扩展工具'}
                  </h3>
                  <span className="text-[11px] font-mono text-slate-500">
                    支持实时修改源码、重构入参 Schema 并进行沙箱模拟调试
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsToolEditorOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* 表单与编辑主体区域 (带纵向滚动) */}
            <form onSubmit={handleSaveTool} className="flex-1 overflow-y-auto space-y-3.5 pr-1 text-xs">
              {/* 基础元数据配置 */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    工具名称 <span className="text-[#080F35]">*</span>
                  </label>
                  <input
                    type="text"
                    value={formToolName}
                    onChange={(e) => setFormToolName(e.target.value)}
                    placeholder="如：Python 沙箱代码执行器"
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20 text-slate-800 text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    函数标识符 (Function Calling ID) <span className="text-[#080F35]">*</span>
                  </label>
                  <input
                    type="text"
                    value={formToolIdentifier}
                    onChange={(e) => setFormToolIdentifier(e.target.value)}
                    placeholder="如：run_python_interpreter"
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white font-mono focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20 text-[#0131CD] text-xs font-semibold"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">实现语言</label>
                    <select
                      value={formToolLanguage}
                      onChange={(e) => setFormToolLanguage(e.target.value as any)}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20 text-slate-800 text-xs"
                    >
                      <option value="python">Python 3</option>
                      <option value="typescript">TypeScript</option>
                      <option value="javascript">JavaScript</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">业务分类</label>
                    <select
                      value={formToolCategory}
                      onChange={(e) => setFormToolCategory(e.target.value as any)}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20 text-slate-800 text-xs"
                    >
                      <option value="脚本运算">脚本运算</option>
                      <option value="网络检索">网络检索</option>
                      <option value="结构校验">结构校验</option>
                      <option value="数据处理">数据处理</option>
                      <option value="图表生成">图表生成</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 工具 Docstring 提示词 (决定大模型何时调用该工具) */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  大模型调用描述 (Docstring / Description){' '}
                  <span className="text-slate-400 font-normal">（大模型理解该工具核心用途的关键提示词）</span>
                </label>
                <textarea
                  value={formToolDescription}
                  onChange={(e) => setFormToolDescription(e.target.value)}
                  placeholder="详细说明该工具的适用范围、入参含义与注意事项..."
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20 text-slate-800 text-xs resize-none leading-relaxed"
                  required
                />
              </div>

              {/* 工作台子 Tab 切换：源码编辑 / Schema 规范 / 沙箱调试 */}
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                <div className="bg-slate-100/80 px-3 py-2 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setToolModalSubTab('code')}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        toolModalSubTab === 'code'
                          ? 'bg-white text-[#0131CD] shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <FileCode size={13} />
                      <span>源码实现 ({formToolLanguage})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setToolModalSubTab('schema')}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        toolModalSubTab === 'schema'
                          ? 'bg-white text-[#0131CD] shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <FileJson size={13} />
                      <span>入参 JSON Schema</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setToolModalSubTab('sandbox')}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        toolModalSubTab === 'sandbox'
                          ? 'bg-white text-[#080F35] shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <PlayCircle size={13} className="text-[#080F35]" />
                      <span>在线调试与模拟 (Sandbox)</span>
                    </button>
                  </div>

                  <span className="text-[10px] text-slate-400">
                    {toolModalSubTab === 'code' && '支持实时二次开发与定制函数算法'}
                    {toolModalSubTab === 'schema' && '严格满足 OpenAPI 3.0 / JSON Schema 标准'}
                    {toolModalSubTab === 'sandbox' && '模拟大模型 Function Calling 输入与响应'}
                  </span>
                </div>

                <div className="p-3">
                  {/* Tab 1: 源码编辑器 */}
                  {toolModalSubTab === 'code' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>代码编辑区（支持直接修改函数体与依赖库）：</span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {formToolSourceCode.split('\n').length} 行代码
                        </span>
                      </div>
                      <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950 text-slate-100">
                        <textarea
                          value={formToolSourceCode}
                          onChange={(e) => setFormToolSourceCode(e.target.value)}
                          rows={13}
                          spellCheck={false}
                          className="w-full p-3 font-mono text-xs bg-transparent text-[#080F35] focus:outline-none resize-none leading-relaxed selection:bg-[#0131CD]"
                        />
                      </div>
                    </div>
                  )}

                  {/* Tab 2: JSON Schema 编辑器 */}
                  {toolModalSubTab === 'schema' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>Function Calling 参数定义规范 (JSON Schema)：</span>
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              const parsed = JSON.parse(formToolSchema);
                              setFormToolSchema(JSON.stringify(parsed, null, 2));
                              showToast('JSON 格式化成功');
                            } catch (e: any) {
                              alert('JSON 格式错误: ' + e.message);
                            }
                          }}
                          className="text-[11px] text-[#0131CD] hover:text-[#0131CD] font-medium cursor-pointer"
                        >
                          格式化 JSON
                        </button>
                      </div>
                      <div className="relative rounded-xl overflow-hidden border border-slate-300 bg-slate-900 text-slate-100">
                        <textarea
                          value={formToolSchema}
                          onChange={(e) => setFormToolSchema(e.target.value)}
                          rows={13}
                          spellCheck={false}
                          className="w-full p-3 font-mono text-xs bg-transparent text-[#E8EFFF] focus:outline-none resize-none leading-relaxed selection:bg-[#0131CD]"
                        />
                      </div>
                    </div>
                  )}

                  {/* Tab 3: 沙箱在线调试 */}
                  {toolModalSubTab === 'sandbox' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] text-slate-600 font-semibold">
                            <span>模拟大模型输入参数 (JSON)：</span>
                          </div>
                          <textarea
                            value={sandboxInputArgs}
                            onChange={(e) => setSandboxInputArgs(e.target.value)}
                            rows={8}
                            spellCheck={false}
                            className="w-full p-2.5 font-mono text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20 text-slate-800 resize-none leading-relaxed"
                          />
                          <button
                            type="button"
                            onClick={handleRunSandboxTest}
                            disabled={sandboxRunning}
                            className="w-full py-2 bg-gradient-to-r from-[#0131CD] to-[#0131CD] hover:from-[#0131CD] hover:to-[#0131CD] text-white font-semibold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {sandboxRunning ? (
                              <>
                                <Zap size={13} className="animate-spin text-[#E8EFFF]" />
                                <span>沙箱执行中...</span>
                              </>
                            ) : (
                              <>
                                <Play size={13} fill="currentColor" />
                                <span>⚡ 运行模拟测试与沙箱执行</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] text-slate-600 font-semibold">
                            <span>沙箱执行结果反馈与日志：</span>
                            {sandboxOutput && (
                              <span className="text-[10px] text-[#080F35] font-mono">
                                耗时: {sandboxOutput.execution_time_ms}ms
                              </span>
                            )}
                          </div>
                          <div className="h-[210px] p-2.5 font-mono text-xs border border-slate-800 rounded-xl bg-slate-950 text-[#080F35] overflow-y-auto leading-relaxed select-all">
                            {sandboxOutput ? (
                              <pre className="whitespace-pre-wrap">{JSON.stringify(sandboxOutput, null, 2)}</pre>
                            ) : (
                              <div className="h-full flex flex-col items-center justify-center text-slate-500 text-[11px]">
                                <Terminal size={20} className="mb-1 text-slate-600" />
                                <span>点击左侧「运行测试」按钮查看执行输出</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 弹窗底部操作按钮 */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <div>
                  {editingTool && DEFAULT_TOOLS.some((d) => d.id === editingTool.id) && (
                    <button
                      type="button"
                      onClick={() => handleResetTool(editingTool.id)}
                      className="px-3 py-1.5 text-xs text-slate-500 hover:text-[#080F35] hover:bg-[#E8EFFF] rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <RotateCcw size={12} />
                      <span>还原为预置初始代码</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsToolEditorOpen(false)}
                    className="px-4 py-2 border border-slate-200 hover:bg-slate-50 rounded-xl text-slate-600 font-medium text-xs transition-colors cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-gradient-to-r from-[#0131CD] to-[#0131CD] hover:from-[#0131CD] hover:to-[#0131CD] text-white rounded-xl font-semibold text-xs transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
                  >
                    <Check size={13} />
                    <span>保存更新并应用</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 查看 Skill 规格详情模态弹窗 */}
      {/* ========================================================= */}
      {activeSkillModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 w-full max-w-lg space-y-4 animate-in zoom-in-95 duration-150 text-left">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#B9FC01] text-[#080F35] flex items-center justify-center font-bold">
                  <Cpu size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{activeSkillModal.name}</h3>
                  <span className="text-[11px] font-mono text-slate-400">
                    @{activeSkillModal.identifier} · {activeSkillModal.version}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveSkillModal(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600">
              <div>
                <span className="font-semibold text-slate-800">技能说明：</span>
                <p className="mt-1 leading-relaxed text-slate-600">{activeSkillModal.description}</p>
              </div>

              <div>
                <span className="font-semibold text-slate-800">适用触发条件：</span>
                <p className="mt-1 p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-slate-600 leading-relaxed">
                  {activeSkillModal.triggerCondition}
                </p>
              </div>

              <div>
                <span className="font-semibold text-slate-800">底层工具调用集：</span>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {activeSkillModal.tools.map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded-lg bg-[#B9FC01] text-[#080F35] font-mono text-[11px] border border-[#080F35]/25"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <span className="font-semibold text-slate-800">示例唤起指令：</span>
                <div className="mt-1 p-2.5 rounded-xl bg-slate-900 text-[#080F35] font-mono text-[11px] leading-relaxed">
                  {activeSkillModal.exampleInstruction}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setActiveSkillModal(null)}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 rounded-xl text-slate-600 font-medium text-xs transition-colors cursor-pointer"
              >
                关闭
              </button>
              <button
                type="button"
                onClick={() => {
                  handleCopyText(
                    activeSkillModal.exampleInstruction,
                    activeSkillModal.id,
                    '已复制触发示例指令！'
                  );
                  setActiveSkillModal(null);
                }}
                className="px-4 py-2 bg-[#B9FC01] hover:bg-[#B9FC01] text-[#080F35] rounded-xl font-semibold text-xs transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
              >
                <Copy size={13} />
                <span>复制触发指令</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 新建自定义提示词模态弹窗 */}
      {/* ========================================================= */}
      {isCreatePromptModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 w-full max-w-lg space-y-4 animate-in zoom-in-95 duration-150 text-left">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Plus size={16} className="text-[#0131CD]" />
                <span>新建自定义业务提示词</span>
              </span>
              <button
                type="button"
                onClick={() => setIsCreatePromptModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveCustomPrompt} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  提示词标题 <span className="text-[#080F35]">*</span>
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="例如：市场竞品功能对比分析模版"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20 text-slate-800 text-xs"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">业务分类</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20 text-slate-800 text-xs"
                  >
                    <option value="工作复盘">工作复盘</option>
                    <option value="事件推进">事件推进</option>
                    <option value="知识加工">知识加工</option>
                    <option value="代码架构">代码架构</option>
                    <option value="商业洞察">商业洞察</option>
                    <option value="自定义">自定义</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">适用 Agent 角色</label>
                  <input
                    type="text"
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    placeholder="例如：资深竞品调研专家"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20 text-slate-800 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">简要描述</label>
                <input
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="用一句话说明该提示词的核心应用场景"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20 text-slate-800 text-xs"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Prompt 核心模版内容 <span className="text-[#080F35]">*</span>
                </label>
                <textarea
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="输入详细的系统级提示词，支持使用 {variable} 占位符..."
                  rows={6}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20 text-slate-800 text-xs font-mono resize-none leading-relaxed"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreatePromptModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 rounded-xl text-slate-600 font-medium text-xs transition-colors cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0131CD] hover:bg-[#0131CD] text-white rounded-xl font-semibold text-xs transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  <Check size={13} />
                  <span>保存并沉淀到提示词库</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
