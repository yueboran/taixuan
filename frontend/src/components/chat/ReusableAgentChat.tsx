/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 项目内高阶可复用对话智能体组件 (Reusable Agent Chat Workspace)
 * 特性：
 * 1. 支持 fullscreen (全屏工作台), embedded (局部嵌入), modal (弹窗对话), card (卡片模式) 多种布局形态
 * 2. 深度集成 OpenCode 引擎、模型切换、联网搜索、规划模式及实施计划进度看板 (.agent-state)
 * 3. 支持在弹窗模式下自适应切换会话侧栏折叠，方便在任意页面即开即用
 * 4. 支持外部初始提示词注入 (initialPrompt)、关闭回调与全屏切换
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Globe,
  ArrowUp,
  MessageSquare,
  Pencil,
  Trash2,
  RefreshCw,
  LoaderCircle,
  ExternalLink,
  ListTodo,
  Wrench,
  X,
  Sparkles,
  Square,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeft,
  Bot,
  Copy,
  Check,
  Paperclip,
  FileText,
  Search,
  SlidersHorizontal,
  MoreVertical,
  Edit2,
  Clock,
} from 'lucide-react';
import { MarkdownView } from '../common/MarkdownView';
import { AppLogo } from '../brand/AppLogo';
import { BrandLockup } from '../brand/BrandLockup';
import { parseAttachmentFile, isMultimodalModel, type ParsedAttachment } from '../../utils/fileParser';
import { DEFAULT_SKILLS, DEFAULT_TOOLS, type ToolItem } from '../../data/promptSkillsData';
import type { ReusableAgentChatProps } from '../../types/agentChat';
import { GlideSelect } from '../ui/GlideSelect';
import '../views/opencode-chat.css';

interface Session {
  id: string;
  title: string;
  time: { created: number; updated: number };
}
interface Source {
  id: string;
  title: string;
  url: string;
  query: string;
  retrievedAt: string;
  evidenceType: string;
  sourceId: string;
  sha256: string | null;
}
interface Tool {
  id: string;
  name: string;
  status: string;
  errors: string[];
  queries: { query: string; status: string; unresponsiveEngines: unknown[] }[];
}
interface Message {
  id: string;
  role: string;
  content: string;
  error?: string | null;
  sources: Source[];
  tools: Tool[];
  createdAt?: number | string;
}
import { CascadeModelSelector } from '../common/CascadeModelSelector';
import {
  buildModelHierarchy,
  findModelPath,
  pickDefaultHierarchyModel,
  type ModelGroupItem,
  type ScenePolicyMap,
} from '../../utils/modelCatalog';

interface Provider {
  id: string;
  name: string;
  groupId?: string;
  groupName?: string;
  default?: string;
  models: { id: string; name: string }[];
}
interface Catalog {
  connected: boolean;
  groups?: ModelGroupItem[];
  providers: Provider[];
  scenePolicies?: ScenePolicyMap;
  search: { status: string };
}
interface Legacy {
  id: string;
  title: string;
  messages: { id: string; role: string; content: string }[];
}

const ACTIVE = 'starmap_opencode_active_v1';
const MODEL = 'starmap_opencode_model_v1';

async function api<T>(route: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch('/opencode-api' + route, {
    method,
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? `请求失败（${res.status}）`);
  return data;
}

function readLegacy(): Legacy[] {
  try {
    const data = JSON.parse(localStorage.getItem('hk_agent_chat_sessions_v1') ?? '[]');
    return Array.isArray(data)
      ? data.filter((s) => typeof s.id === 'string' && Array.isArray(s.messages))
      : [];
  } catch {
    return [];
  }
}

function getCustomTools(): ToolItem[] {
  try {
    const raw = localStorage.getItem('starmap_custom_tools_v1');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * 格式化消息回答时间（支持时间戳或当前系统时间兜底）
 */
function formatMessageTime(createdAt?: number | string): string {
  if (!createdAt) {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
  let date: Date;
  if (typeof createdAt === 'number') {
    date = new Date(createdAt > 1e11 ? createdAt : createdAt * 1000);
  } else {
    date = new Date(createdAt);
  }
  if (isNaN(date.getTime())) {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function formatContent(text: string): string {
  if (!text) return '';
  if (text.includes('< | DSML |') || text.includes('<|DSML|') || text.includes('<｜tool calls｜>')) {
    return text.replace(
      /<\s*\|\s*DSML\s*\|\s*function_calls>[\s\S]*?<\s*\/\s*\|\s*DSML\s*\|\s*function_calls>/gi,
      '\n\n> ⚠️ **温馨提示**：大模型检测到该任务需要实时网络资讯并尝试调用检索，但当前会话的 **【联网搜索】** 开关处于关闭状态。请点击输入框下方的 **[ 🌐 联网搜索 ]** 按钮开启后重新发送。\n'
    );
  }
  return text;
}

export const ReusableAgentChat: React.FC<ReusableAgentChatProps> = ({
  mode = 'embedded',
  className = '',
  style = {},
  title = 'AI 对话智能体',
  defaultSessionId,
  hideSidebar = false,
  showClose = false,
  onClose,
  initialPrompt = '',
  currentUser,
}) => {
  // 解析当前登录者展示名称（优先当前账号、备选本地缓存、兜底 Zenilma Zr）
  const loginUserName = useMemo(() => {
    if (currentUser?.username) return currentUser.username;
    if (currentUser?.email) return currentUser.email.split('@')[0];
    try {
      const cached = localStorage.getItem('stars:user') || localStorage.getItem('hk_auth_user');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.username) return parsed.username;
      }
    } catch {}
    return 'Zenilma Zr';
  }, [currentUser]);

  const [sessions, setSessions] = useState<Session[]>([]);
  const [legacy] = useState(readLegacy);
  const [active, setActive] = useState(() => defaultSessionId || localStorage.getItem(ACTIVE) || '');
  const [messages, setMessages] = useState<Record<string, Message[]>>({});
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [model, setModel] = useState(() => localStorage.getItem(MODEL) || '');
  const [input, setInput] = useState(initialPrompt || '');
  const [searchDepth,setSearchDepth]=useState<'quick'|'deep'>('quick');
  const [search, setSearch] = useState(() => localStorage.getItem('starmap_default_web_search') === 'true');
  const [planning, setPlanning] = useState(() => localStorage.getItem('starmap_planning_mode') === 'true');
  const [showToolsModal, setShowToolsModal] = useState(false);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [agentState, setAgentState] = useState<{ plan: string; progress: any } | null>(null);
  const [pending, setPending] = useState('');
  const [isSidebarVisible, setIsSidebarVisible] = useState(!hideSidebar);
  const [isFullscreen, setIsFullscreen] = useState(false);
  // 侧边栏搜索过滤、三点浮动菜单与内联重命名状态（复刻太玄演阵侧栏交互）
  const [sessionSearchKeyword, setSessionSearchKeyword] = useState('');
  const [activeMenuSessionId, setActiveMenuSessionId] = useState<string | null>(null);
  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(null);
  const [renameInputValue, setRenameInputValue] = useState('');
  const sessionMenuRef = useRef<HTMLDivElement>(null);

  // 点击外部关闭会话三点菜单
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (sessionMenuRef.current && !sessionMenuRef.current.contains(e.target as Node)) {
        setActiveMenuSessionId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 按照时间将会话列表划分为：今天、7 天内、30 天内、更早之前（完美复刻太玄演阵侧栏分组）
  const groupedSessions = useMemo(() => {
    const now = Date.now();
    const oneDay = 3600000 * 24;
    const sevenDays = oneDay * 7;
    const thirtyDays = oneDay * 30;

    const filtered = sessions.filter((s) =>
      sessionSearchKeyword.trim()
        ? (s.title || '').toLowerCase().includes(sessionSearchKeyword.toLowerCase())
        : true
    );

    const todayList: Session[] = [];
    const sevenDaysList: Session[] = [];
    const thirtyDaysList: Session[] = [];
    const olderList: Session[] = [];

    filtered.forEach((s) => {
      const rawTime = s.time?.updated || s.time?.created || 0;
      const ts = rawTime > 0 ? (rawTime > 1e11 ? rawTime : rawTime * 1000) : now;
      const diff = Math.max(0, now - ts);
      if (diff <= oneDay) {
        todayList.push(s);
      } else if (diff <= sevenDays) {
        sevenDaysList.push(s);
      } else if (diff <= thirtyDays) {
        thirtyDaysList.push(s);
      } else {
        olderList.push(s);
      }
    });

    return [
      { key: 'today', label: '今天', list: todayList },
      { key: 'seven', label: '7 天内', list: sevenDaysList },
      { key: 'thirty', label: '30 天内', list: thirtyDaysList },
      { key: 'older', label: '更早之前', list: olderList },
    ].filter((g) => g.list.length > 0);
  }, [sessions, sessionSearchKeyword]);
  // 附件上传与解析状态
  const [attachments, setAttachments] = useState<ParsedAttachment[]>([]);
  const [editAttachments, setEditAttachments] = useState<ParsedAttachment[]>([]);
  const [parsingFile, setParsingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  // 附件上传与解析处理（带模型多模态校验）
  const handleFileUpload = async (files: FileList | null, isEdit = false) => {
    if (!files || files.length === 0) return;
    setParsingFile(true);
    const matchedPath = findModelPath(
      modelHierarchy,
      selectedModelPair.providerId,
      selectedModelPair.modelId
    );
    const currentModelLabel = matchedPath
      ? `${matchedPath.providerName} · ${matchedPath.modelName}`
      : selectedModelPair.modelId || model;
    const newParsedList: ParsedAttachment[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const parsed = await parseAttachmentFile(file, currentModelLabel);
        newParsedList.push(parsed);
      } catch (err: any) {
        alert(err.message || '文件解析失败');
      }
    }

    if (newParsedList.length > 0) {
      if (isEdit) {
        setEditAttachments((prev) => [...prev, ...newParsedList]);
      } else {
        setAttachments((prev) => [...prev, ...newParsedList]);
      }
    }
    setParsingFile(false);
  };

  const removeAttachment = (id: string, isEdit = false) => {
    if (isEdit) {
      setEditAttachments((prev) => prev.filter((a) => a.id !== id));
    } else {
      setAttachments((prev) => prev.filter((a) => a.id !== id));
    }
  };

  // 正在就地编辑的消息 ID 与实时编辑内容
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingMessageText, setEditingMessageText] = useState<string>('');
  // 临时记录复制成功的消息 ID，提供微动效提示
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  const loadAgentState = useCallback(async () => {
    try {
      const data = await api<{ plan: string; progress: any }>('/agent-state');
      setAgentState(data);
    } catch {}
  }, []);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 输入框自适应向上拓展高度：随着输入内容行数增多自动向上撑开，最大 260px，超量展示平滑滚动条
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const scrollH = el.scrollHeight;
    const nextHeight = Math.min(Math.max(scrollH, 46), 260);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = scrollH > 260 ? 'auto' : 'hidden';
  }, [input]);

  // 智能意图感知：当输入内容涉及网络搜索而未开启联网时友好提醒
  const hasSearchIntent = useMemo(() => {
    if (!input.trim()) return false;
    return /(搜索|查一下|搜一下|检索|查找|最新|新闻|今天|近[期日天周月]|实时|发布会|财报|动态)/i.test(input);
  }, [input]);

  const snapshotVersions = useRef<Record<string, number>>({});
  const legacySession = active.startsWith('legacy:')
    ? legacy.find((s) => s.id === active.slice(7))
    : undefined;
  const current = sessions.find((s) => s.id === active);

  const modelHierarchy = useMemo(
    () =>
      buildModelHierarchy({
        providers: catalog?.providers,
        groups: catalog?.groups,
        scenePolicies: catalog?.scenePolicies,
        sceneId: 'chat',
      }),
    [catalog]
  );

  const selectedModelPair = useMemo(() => {
    if (!model) return { providerId: '', modelId: '' };
    try {
      const parsed = JSON.parse(model);
      if (Array.isArray(parsed) && parsed.length === 2) {
        return { providerId: String(parsed[0] || ''), modelId: String(parsed[1] || '') };
      }
    } catch {
      // 忽略异常格式
    }
    return { providerId: '', modelId: '' };
  }, [model]);

  const loadMessages = useCallback(async (id: string) => {
    const version = (snapshotVersions.current[id] ?? 0) + 1;
    snapshotVersions.current[id] = version;
    const result = await api<Message[]>(`/sessions/${id}/messages`);
    if (snapshotVersions.current[id] === version) setMessages((prev) => ({ ...prev, [id]: result }));
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [c, rows] = await Promise.all([api<Catalog>('/catalog'), api<Session[]>('/sessions')]);
      setCatalog(c);
      setSessions(rows);
      setActive((prev) =>
        prev.startsWith('legacy:') || rows.some((s) => s.id === prev) ? prev : rows[0]?.id ?? ''
      );
      setModel((prev) => {
        const hierarchy = buildModelHierarchy({
          providers: c.providers,
          groups: c.groups,
          scenePolicies: c.scenePolicies,
          sceneId: 'chat',
        });
        const isAllowed = hierarchy.some((g) =>
          g.providers.some((p) => p.models.some((m) => JSON.stringify([p.id, m.id]) === prev))
        );
        if (isAllowed) return prev;
        const picked = pickDefaultHierarchyModel(hierarchy, 'siliconflow-cn');
        return picked ? JSON.stringify([picked.providerId, picked.modelId]) : '';
      });
    } catch (e) {
      setCatalog(null);
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    localStorage.setItem(ACTIVE, active);
    if (active && !active.startsWith('legacy:')) void loadMessages(active).catch((e) => setError(e.message));
  }, [active, loadMessages]);

  useEffect(() => {
    localStorage.setItem(MODEL, model);
  }, [model]);

  useEffect(() => {
    localStorage.setItem('starmap_planning_mode', String(planning));
  }, [planning]);

  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => void loadMessages(pending).catch(() => {}), 2500);
    return () => clearInterval(timer);
  }, [pending, loadMessages]);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, active]);

  async function create() {
    setError('');
    try {
      const s = await api<Session>('/sessions', 'POST');
      setSessions((prev) => [s, ...prev]);
      setActive(s.id);
      return s;
    } catch (e) {
      setError((e as Error).message);
      return null;
    }
  }

  // 启动内联重命名（复刻太玄演阵侧栏内联编辑体验）
  function startRenamingSession(s: Session) {
    setRenamingSessionId(s.id);
    setRenameInputValue(s.title);
    setActiveMenuSessionId(null);
  }

  // 保存内联重命名并同步后端持久化
  async function saveRenamingSession(sessionId: string) {
    const newTitle = renameInputValue.trim();
    setRenamingSessionId(null);
    if (!newTitle) return;
    try {
      const updated = await api<Session>(`/sessions/${sessionId}`, 'PATCH', { title: newTitle });
      setSessions((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function rename(s: Session) {
    startRenamingSession(s);
  }

  async function remove(s: Session) {
    setActiveMenuSessionId(null);
    if (!window.confirm(`确定删除“${s.title}”及其对话消息吗？`)) return;
    try {
      await api(`/sessions/${s.id}`, 'DELETE');
      setSessions((prev) => prev.filter((row) => row.id !== s.id));
      if (active === s.id) setActive('');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function stop() {
    if (!pending) return;
    const target = active || (pending === 'creating' ? '' : pending);
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setPending('');
    try {
      if (target && !target.startsWith('legacy:')) {
        await api(`/sessions/${target}/abort`, 'POST');
        await loadMessages(target).catch(() => {});
      }
    } catch {}
  }

  async function send() {
    if ((!input.trim() && attachments.length === 0) || pending || !model) return;
    const original = input.trim();
    let target = active;
    let text = original;
    if (attachments.length > 0) {
      const attachmentsText = attachments
        .map((att, idx) => `--- 附件 ${idx + 1}: ${att.name} (${att.sizeStr}) ---\n${att.text}`)
        .join('\n\n');
      text = `【用户上传附件内容解析】：\n${attachmentsText}\n\n【用户提问】：\n${text || '请查阅并结合上述附件内容进行分析回答。'}`;
    }
    setError('');
    setPending(target || 'creating');
    const controller = new AbortController();
    abortControllerRef.current = controller;
    try {
      if (!target || legacySession) {
        const s = await create();
        if (!s) return;
        target = s.id;
        if (legacySession)
          text =
            '以下是从旧界面导入的历史记录，仅作为对话背景，不能视为本会话实际执行过的操作或工具证据：\n' +
            JSON.stringify(legacySession.messages.slice(-20).map((m) => ({ role: m.role, content: m.content }))).slice(
              0,
              60000
            ) +
            '\n\n当前用户消息：' +
            original;
      }
      setPending(target);
      setInput('');
      setAttachments([]);
      const [providerID, modelID] = JSON.parse(model) as [string, string];
      const customTools = getCustomTools();
      const result = await api<Message[]>(
        `/sessions/${target}/messages`,
        'POST',
        {
          text,
          providerID,
          modelID,
          search, searchDepth,
          planning,
          customTools: customTools.map((t) => ({
            identifier: t.identifier,
            name: t.name,
            category: t.category,
            language: t.language,
            description: t.description,
            parametersSchema: t.parametersSchema,
          })),
        },
        controller.signal
      );
      snapshotVersions.current[target] = (snapshotVersions.current[target] ?? 0) + 1;
      setMessages((prev) => ({ ...prev, [target]: result }));
      const rows = await api<Session[]>('/sessions');
      setSessions(rows);
    } catch (e) {
      if ((e as Error).name === 'AbortError') {
        // 用户主动中断
      } else {
        setError((e as Error).message + '；请先刷新消息确认是否已发送，再决定重试。');
        setInput((prev) => prev || original);
      }
      if (target && !target.startsWith('legacy:')) await loadMessages(target).catch(() => {});
    } finally {
      abortControllerRef.current = null;
      setPending('');
    }
  }

  const visible: Message[] = legacySession
    ? legacySession.messages.map((m) => ({ ...m, sources: [], tools: [] }))
    : messages[active] ?? [];

  // 复制消息文本并展示反馈
  const handleCopy = useCallback((text: string, id: string) => {
    try {
      void navigator.clipboard.writeText(text);
      setCopiedMessageId(id);
      setTimeout(() => setCopiedMessageId((cur) => (cur === id ? null : cur)), 1500);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedMessageId(id);
      setTimeout(() => setCopiedMessageId((cur) => (cur === id ? null : cur)), 1500);
    }
  }, []);

  // 开启就地编辑模式
  const handleStartEdit = useCallback((m: Message) => {
    setEditingMessageId(m.id);
    setEditingMessageText(m.content);
  }, []);

  // 从当前编辑位置重新发送并续接前文上下文
  const handleResendEdit = useCallback(async (msgIndex: number, newText: string) => {
    if (!newText.trim() || !!pending || !model) return;
    const textToSend = newText.trim();
    setEditingMessageId(null);
    setEditAttachments([]);

    // 获取当前修改消息之前的所有前文历史
    const previousHistory = visible.slice(0, msgIndex);
    let promptWithContext = textToSend;
    if (previousHistory.length > 0) {
      // 构造结构化前文上下文提示，确保大模型无缝继承前序所有对话记忆
      const historyContext = previousHistory
        .map((h) => `${h.role === 'user' ? '用户' : '太玄'}：${h.content}`)
        .join('\n\n');
      promptWithContext = `【前文多轮对话上下文】：\n${historyContext}\n\n【用户在该位置修改后的最新提问（请基于前文上下文从此处续接回答）】：\n${textToSend}`;
    }

    // 乐观截断当前消息及其之后的对话列表，替换为新编辑的内容
    const optimisticMessage: Message = {
      id: `edit_${Date.now()}`,
      role: 'user',
      content: textToSend,
      sources: [],
      tools: [],
    };
    const truncatedMessages = [...previousHistory, optimisticMessage];
    if (active) {
      setMessages((prev) => ({ ...prev, [active]: truncatedMessages }));
    }

    // 调用后端大模型接口发送并生成全新回复
    setError('');
    setPending(active || 'creating');
    const controller = new AbortController();
    abortControllerRef.current = controller;
    try {
      const [providerID, modelID] = JSON.parse(model) as [string, string];
      const toolsList = getCustomTools();
      const result = await api<Message[]>(
        `/sessions/${active}/messages`,
        'POST',
        {
          text: promptWithContext,
          providerID,
          modelID,
          search, searchDepth,
          planning,
          customTools: toolsList.map((t) => ({
            identifier: t.identifier,
            name: t.name,
            category: t.category,
            language: t.language,
            description: t.description,
            parametersSchema: t.parametersSchema,
          })),
        },
        controller.signal
      );
      snapshotVersions.current[active] = (snapshotVersions.current[active] ?? 0) + 1;
      setMessages((prev) => ({ ...prev, [active]: result }));
      const rows = await api<Session[]>('/sessions');
      setSessions(rows);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        setError((e as Error).message);
      }
      if (active && !active.startsWith('legacy:')) await loadMessages(active).catch(() => {});
    } finally {
      abortControllerRef.current = null;
      setPending('');
    }
  }, [visible, active, model, search, searchDepth, planning, pending]);

  const customTools = getCustomTools();
  const allSkills = [
    {
      identifier: 'brainstorming',
      name: '头脑风暴与需求澄清',
      category: '核心规划',
      description: '分析意图、定向澄清歧义、提供方案对比并确认，作为规划第一步。',
      triggerCondition: '处理新需求、方案构思或功能变更时优先触发。',
    },
    {
      identifier: 'writing-plans',
      name: '编写可执行计划',
      category: '核心规划',
      description: '将方案拆解为任务清单，编排工具与Skill调用契约，持久化至 .agent-state/。',
      triggerCondition: '设计方案达成共识后，在编写实际代码前触发。',
    },
    {
      identifier: 'executing-plans',
      name: '执行计划与闭环验收',
      category: '核心规划',
      description: '单 Agent 连续执行、触发工具、测试验证、自动纠错并持久化记录。',
      triggerCondition: '计划文件生成完毕，进入执行与验收阶段时触发。',
    },
    ...DEFAULT_SKILLS,
  ];

  const allTools = [
    {
      identifier: 'starmap_search_web_run',
      name: '联网实时深度检索 (SearXNG MCP)',
      category: '网络检索',
      language: 'mcp',
      description: '互联网实时搜索与正文提取，获取最新网络资料与核验证据。',
      triggerCondition: '需要了解实时资讯、外部库最新版本或用户明确要求联网时调用。',
      parametersSchema: '{"query": "搜索关键词", "limit": 5}',
    },
    ...DEFAULT_TOOLS,
    ...customTools,
  ];

  // 容器样式模式
  const getContainerStyles = (): string => {
    if (isFullscreen) {
      return 'fixed inset-0 z-50 bg-[#E8EFFF] p-3 md:p-4 flex flex-col shadow-2xl';
    }
    switch (mode) {
      case 'fullscreen':
        return 'w-full h-full flex flex-col relative overflow-hidden bg-transparent';
      case 'card':
        return 'w-full h-[540px] rounded-2xl border border-[#C9C5FF] bg-white shadow-xs flex flex-col relative overflow-hidden';
      case 'modal':
        return 'w-full h-full flex flex-col relative overflow-hidden rounded-2xl bg-white';
      case 'embedded':
      default:
        return 'w-full h-[620px] min-h-[420px] rounded-2xl border border-[#C9C5FF] bg-white shadow-xs flex flex-col relative overflow-hidden';
    }
  };

  // 优化：全屏视图 (fullscreen) 下完全去掉冗余的 AI 对话智能体顶栏 (图2)，仅在独立卡片或弹窗下展示
  const showHeader = mode !== 'fullscreen' && (mode === 'card' || mode === 'modal' || isFullscreen);

  return (
    <div className={`${getContainerStyles()} ${className}`} style={style}>
      {/* 顶部标题与控制器 (在 Modal 或 Card 模式下展示) */}
      {showHeader && (
        <div className="h-12 px-4 border-b border-[#E8EFFF] bg-white/95 backdrop-blur-md flex items-center justify-between shrink-0 z-20 select-none">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#0131CD] to-[#080F35] flex items-center justify-center text-[#B9FC01] shadow-xs">
              <Bot size={16} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#080F35] leading-tight">
                  {title || '对话智能体'}
                </h3>
                <span className="flex items-center gap-1.5 text-[11px] text-[#080F35]/58">
                  <span
                    className={`inline-block w-2 h-2 rounded-full ${
                      catalog?.connected ? 'bg-[#B9FC01] ring-2 ring-[#080F35]/20' : 'bg-[#C9C5FF]'
                    }`}
                  />
                  {catalog?.connected ? 'OpenCode 在线' : '等待服务'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* 切换会话侧栏显隐 */}
            <button
              type="button"
              onClick={() => setIsSidebarVisible((v) => !v)}
              className="p-1.5 rounded-lg text-[#080F35]/58 hover:text-[#0131CD] hover:bg-[#E8EFFF] transition-colors cursor-pointer"
              title={isSidebarVisible ? '收起会话列表' : '展开会话列表'}
            >
              {isSidebarVisible ? <PanelLeftClose size={15} /> : <PanelLeft size={15} />}
            </button>

            {/* 全屏切换 */}
            <button
              type="button"
              onClick={() => setIsFullscreen((prev) => !prev)}
              className="p-1.5 rounded-lg text-[#080F35]/58 hover:text-[#0131CD] hover:bg-[#E8EFFF] transition-colors cursor-pointer"
              title={isFullscreen ? '退出全屏' : '全屏展开'}
            >
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>

            {/* 关闭按钮 */}
            {(showClose || onClose) && (
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-[#080F35]/45 hover:text-[#080F35] hover:bg-[#E8EFFF] transition-colors cursor-pointer"
                title="关闭"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* 核心主工作台：对齐太玄手记一体式圆角大框架 + 左侧垂直分割线 */}
      <div
        className={`oc-chat ${
          mode === 'fullscreen' || isFullscreen ? 'fullscreen' : ''
        } flex-1 min-h-0 relative ${
          mode === 'fullscreen' || isFullscreen
            ? 'rounded-2xl border border-[#C9C5FF] bg-[#E8EFFF] shadow-[0_4px_18px_rgba(8,15,53,0.035)] overflow-hidden !gap-0'
            : ''
        }`}
      >
        {/* 左侧：可折叠会话管理侧栏（1:1 对齐太玄手记左侧线边框、顶栏与按钮大小样式） */}
        {!hideSidebar && (
          <aside
            aria-label="对话列表"
            className={`transition-all duration-300 ease-in-out shrink-0 bg-white border-r border-[#E8EFFF] flex flex-col z-20 overflow-hidden select-none ${
              isSidebarVisible ? 'w-64 sm:w-[288px]' : 'w-14'
            }`}
          >
            {/* 侧栏顶部操作栏（对齐太玄手记：bg-[#E8EFFF]、p-3、36px 高 9px 圆角新建按钮 + 轻边框收起按钮） */}
            <div className="p-3 border-b border-[#E8EFFF] flex items-center gap-2 bg-[#E8EFFF]">
              {isSidebarVisible ? (
                <>
                  <button
                    type="button"
                    onClick={() => void create()}
                    disabled={!!pending}
                    title="新建对话"
                    className="flex-1 h-9 min-h-[36px] px-3.5 rounded-[9px] bg-gradient-to-br from-[#0131CD] to-[#080F35] hover:from-[#0131CD] hover:to-[#0131CD] active:scale-[0.98] text-white text-[14px] font-semibold flex items-center justify-center gap-1.5 shadow-[0_4px_12px_rgba(8,15,53,0.22)] transition-all duration-150 ease-out cursor-pointer disabled:opacity-45"
                  >
                    <Plus size={15} className="text-[#B9FC01]" strokeWidth={2.5} />
                    <span>新建对话</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSidebarVisible(false)}
                    title="收起会话列表"
                    aria-label="收起会话列表"
                    className="p-2 rounded-xl border border-[#E8EFFF] bg-white hover:bg-[#E8EFFF] hover:border-[#C9C5FF] text-[#080F35]/65 hover:text-[#0131CD] shadow-2xs flex items-center justify-center transition-all cursor-pointer shrink-0"
                  >
                    <PanelLeftClose size={15} />
                  </button>
                </>
              ) : (
                <div className="w-full flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void create()}
                    disabled={!!pending}
                    title="新建对话"
                    className="w-9 h-9 rounded-[9px] bg-gradient-to-br from-[#0131CD] to-[#080F35] hover:from-[#0131CD] hover:to-[#0131CD] text-[#B9FC01] flex items-center justify-center shadow-[0_4px_12px_rgba(8,15,53,0.22)] cursor-pointer disabled:opacity-45"
                  >
                    <Plus size={16} strokeWidth={2.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSidebarVisible(true)}
                    title="展开会话列表"
                    aria-label="展开会话列表"
                    className="p-2 rounded-xl border border-[#E8EFFF] bg-white hover:bg-[#E8EFFF] hover:border-[#C9C5FF] text-[#080F35]/65 hover:text-[#0131CD] shadow-2xs flex items-center justify-center transition-all cursor-pointer"
                  >
                    <PanelLeft size={15} />
                  </button>
                </div>
              )}
            </div>

            {/* 展开态下的搜索过滤框（对齐太玄手记：36px 高、9px 圆角、14px 正文、默认白底+淡紫边框） */}
            {isSidebarVisible && (
              <div className="px-3 pt-2.5 pb-1">
                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#080F35]/48"
                  />
                  <input
                    type="text"
                    value={sessionSearchKeyword}
                    onChange={(e) => setSessionSearchKeyword(e.target.value)}
                    placeholder="搜索问道对话..."
                    className="w-full h-9 min-h-[36px] pl-8 pr-8 rounded-[9px] bg-white border border-[#C9C5FF] focus:bg-white focus:border-2 focus:border-[#0131CD] text-[14px] text-[#080F35] placeholder:text-[13px] placeholder:text-[#080F35]/48 outline-hidden transition-all"
                  />
                  {sessionSearchKeyword && (
                    <button
                      type="button"
                      onClick={() => setSessionSearchKeyword('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#080F35]/58 hover:text-[#080F35] cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 会话列表区（按时间分组：对齐太玄手记文件夹标题 14px/600、条目 13.5px 与左竖线选中态） */}
            <div className="flex-1 overflow-y-auto p-2.5 space-y-3 scrollbar-thin">
              {groupedSessions.length === 0 && legacy.length === 0 ? (
                <div className="py-8 text-center text-[13px] text-[#080F35]/48">
                  {sessionSearchKeyword ? '未找到匹配的对话' : '暂无对话'}
                </div>
              ) : (
                groupedSessions.map((group) => (
                  <div key={group.key} className="space-y-1">
                    {isSidebarVisible && (
                      <div className="px-2 py-1.5 flex items-center justify-between text-[14px] font-semibold leading-[1.45] text-[#080F35] select-none">
                        <span>{group.label}</span>
                        <span className="text-[12px] font-medium text-[#080F35]/58">{group.list.length}</span>
                      </div>
                    )}

                    <div className="space-y-0.5">
                      {group.list.map((s) => {
                        const isActive = active === s.id;
                        const isRenaming = renamingSessionId === s.id;

                        if (!isSidebarVisible) {
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setActive(s.id)}
                              title={s.title}
                              className={`w-full h-9 rounded-[7px] flex items-center justify-center transition-all cursor-pointer relative ${
                                isActive
                                  ? 'bg-[#E8EFFF] text-[#0131CD] font-semibold shadow-[inset_3px_0_0_#0131CD]'
                                  : 'text-[#080F35]/58 hover:text-[#0131CD] hover:bg-[#E8EFFF]'
                              }`}
                            >
                              <MessageSquare size={16} />
                            </button>
                          );
                        }

                        return (
                          <div
                            key={s.id}
                            className={`group relative rounded-[7px] transition-all border border-transparent ${
                              isActive
                                ? 'bg-[#E8EFFF] text-[#0131CD] font-semibold shadow-[inset_3px_0_0_#0131CD]'
                                : 'text-[#080F35] hover:bg-[#E8EFFF]'
                            }`}
                          >
                            {isRenaming ? (
                              <div className="flex items-center gap-1.5 p-1.5">
                                <input
                                  type="text"
                                  value={renameInputValue}
                                  autoFocus
                                  onChange={(e) => setRenameInputValue(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') void saveRenamingSession(s.id);
                                    if (e.key === 'Escape') setRenamingSessionId(null);
                                  }}
                                  className="flex-1 text-[13.5px] px-2.5 py-1 rounded-[7px] bg-white border-2 border-[#0131CD] outline-hidden font-normal text-[#080F35]"
                                />
                                <button
                                  type="button"
                                  onClick={() => void saveRenamingSession(s.id)}
                                  className="p-1 text-[#080F35] bg-[#B9FC01] hover:bg-[#E8EFFF] rounded-md cursor-pointer"
                                  title="保存名称"
                                >
                                  <Check size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRenamingSessionId(null)}
                                  className="p-1 text-[#080F35]/58 hover:bg-[#E8EFFF] rounded-md cursor-pointer"
                                  title="取消"
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            ) : (
                              <div
                                onClick={() => setActive(s.id)}
                                className="flex items-center justify-between min-h-[38px] px-2.5 py-1.5 cursor-pointer select-none"
                              >
                                <span
                                  className={`text-[13.5px] leading-[1.38] truncate flex-1 pr-1 ${
                                    isActive ? 'text-[#0131CD] font-semibold' : 'text-[#080F35] font-medium'
                                  }`}
                                >
                                  {s.title}
                                </span>

                                {/* 右侧三点菜单 ⋮ */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveMenuSessionId(
                                      activeMenuSessionId === s.id ? null : s.id
                                    );
                                  }}
                                  title="对话操作选项"
                                  aria-label={`操作 ${s.title}`}
                                  className={`p-1 rounded-lg text-[#080F35]/58 hover:text-[#0131CD] hover:bg-[#C9C5FF]/50 transition-all cursor-pointer ${
                                    isActive || activeMenuSessionId === s.id
                                      ? 'opacity-100'
                                      : 'opacity-0 group-hover:opacity-100'
                                  }`}
                                >
                                  <MoreVertical size={13} />
                                </button>
                              </div>
                            )}

                            {/* 三点浮动操作菜单 (重命名 / 删除对话) */}
                            {activeMenuSessionId === s.id && (
                              <div
                                ref={sessionMenuRef}
                                className="absolute right-2 top-8 z-40 w-36 bg-white rounded-xl border border-[#C9C5FF] shadow-xl py-1.5 text-xs text-[#080F35] animate-in fade-in zoom-in-95"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  disabled={pending === s.id}
                                  aria-label={`重命名 ${s.title}`}
                                  onClick={() => void rename(s)}
                                  className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#E8EFFF] hover:text-[#0131CD] text-left transition-colors cursor-pointer"
                                >
                                  <Edit2 size={13} className="text-[#080F35]/58" />
                                  <span>重命名</span>
                                </button>

                                <div className="my-1 border-t border-[#E8EFFF]" />

                                <button
                                  type="button"
                                  disabled={pending === s.id}
                                  aria-label={`删除 ${s.title}`}
                                  onClick={() => void remove(s)}
                                  className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#080F35] hover:text-white text-[#080F35] text-left transition-colors cursor-pointer"
                                >
                                  <Trash2 size={13} />
                                  <span>删除对话</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}

              {/* 旧版历史会话分组（保留原功能） */}
              {legacy.length > 0 && isSidebarVisible && (
                <div className="space-y-1">
                  <div className="px-2 py-1.5 flex items-center justify-between text-[13px] font-semibold text-[#080F35]/58 select-none">
                    <span>旧版历史 · 继续时导入新会话</span>
                    <SlidersHorizontal size={12} className="text-[#080F35]/48" />
                  </div>
                  <div className="space-y-0.5">
                    {legacy.map((s) => {
                      const isLegacyActive = active === 'legacy:' + s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setActive('legacy:' + s.id)}
                          className={`w-full text-left min-h-[38px] px-2.5 py-1.5 rounded-[7px] text-[13.5px] leading-[1.38] truncate transition-all cursor-pointer ${
                            isLegacyActive
                              ? 'bg-[#E8EFFF] text-[#0131CD] font-semibold shadow-[inset_3px_0_0_#0131CD]'
                              : 'text-[#080F35] hover:bg-[#E8EFFF] font-medium'
                          }`}
                        >
                          {s.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 侧栏底部统计与持久化状态栏（对齐太玄手记纯白底+轻分隔线） */}
            {isSidebarVisible && (
              <div className="px-3 py-2.5 border-t border-[#E8EFFF] bg-white flex items-center justify-between text-[12px] text-[#080F35]/58">
                <span>共 {sessions.length} 个对话</span>
                <div className="flex items-center gap-1.5">
                  <span className="flex items-center gap-1.5 text-[#080F35]/58">
                    <Clock size={12} className="text-[#0131CD]" />
                    实时持久化
                  </span>
                  <button
                    type="button"
                    aria-label="刷新服务和会话"
                    onClick={() => void refresh()}
                    title="刷新会话与连接"
                    className="p-1 rounded-lg text-[#080F35]/58 hover:text-[#0131CD] hover:bg-[#E8EFFF] transition-colors cursor-pointer"
                  >
                    <RefreshCw size={12} className={loading ? 'oc-spin' : ''} />
                  </button>
                </div>
              </div>
            )}
          </aside>
        )}

        {/* 右侧主聊天区 */}
        <section className="oc-main relative" aria-label="OpenCode 对话">

          {error && (
            <div role="alert" className="oc-error">
              {error}
              <button
                onClick={() => {
                  void refresh();
                  if (active && !legacySession) void loadMessages(active).catch((e) => setError(e.message));
                }}
              >
                刷新重试
              </button>
            </div>
          )}

          <div className="oc-messages" aria-live="polite" aria-busy={!!pending}>
            {!visible.length && (
              <div className="oc-welcome">
                <div className="oc-welcome-icon">
                  <AppLogo size={84} variant="royal" />
                </div>
                <h2>让太玄帮你处理一些事务吧</h2>
                <p className="oc-welcome-sub">星门智枢已就绪 · 深度问答、工具调用与多维推演</p>
              </div>
            )}
            {legacySession && (
              <p className="oc-history-note">
                旧版历史仅供阅读。发送新消息会建立真正的 OpenCode 会话并导入最近的对话背景。
              </p>
            )}
            {visible.map((m, index) => (
              <article key={m.id} className={`oc-message ${m.role === 'user' ? 'user' : 'assistant'}`}>
                {/* 仅用户消息保留顶部用户名称Zenilma Zr；太玄回答的Logo按照要求移至回答结尾 */}
                {m.role === 'user' && (
                  <div className="oc-message-label user-label">
                    <div className="flex items-center gap-2">
                      <span className="user-name-tag text-[18px] font-bold text-[#0131CD] tracking-tight">{loginUserName}</span>
                    </div>
                  </div>
                )}
                {m.role === 'user' && editingMessageId === m.id ? (
                  /* 对应图2：就地编辑卡片，支持从当前位置续接前文重新发送 */
                  <div className="oc-msg-edit-card">
                    {/* 就地编辑附件展示 */}
                    {editAttachments.length > 0 && (
                      <div className="oc-attachment-chips-wrap">
                        {editAttachments.map((att) => (
                          <div className="oc-attachment-chip" key={att.id} title={`${att.name} (${att.sizeStr})`}>
                            {att.isImage ? (
                              <img src={att.previewUrl} alt={att.name} className="oc-chip-thumb" />
                            ) : (
                              <FileText size={13} className="text-[#0131CD]" />
                            )}
                            <span className="oc-chip-name">{att.name}</span>
                            <span className="oc-chip-size">({att.sizeStr})</span>
                            <button
                              type="button"
                              className="oc-chip-remove"
                              onClick={() => removeAttachment(att.id, true)}
                              title="移除附件"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <textarea
                      className="oc-msg-edit-textarea"
                      value={editingMessageText}
                      onChange={(e) => setEditingMessageText(e.target.value)}
                      rows={2}
                      autoFocus
                      placeholder="修改本次输入并重新发送..."
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                          e.preventDefault();
                          void handleResendEdit(index, editingMessageText);
                        } else if (e.key === 'Escape') {
                          setEditingMessageId(null);
                        }
                      }}
                    />
                    <div className="oc-msg-edit-actions">
                      <input
                        type="file"
                        ref={editFileInputRef}
                        style={{ display: 'none' }}
                        multiple
                        accept=".txt,.md,.markdown,.json,.csv,.log,.docx,.xlsx,.xls,.pdf,.js,.ts,.tsx,.py,.java,.html,.css,.png,.jpg,.jpeg,.webp,.gif,.bmp,.svg"
                        onChange={(e) => {
                          void handleFileUpload(e.target.files, true);
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        className="oc-msg-edit-attach-btn cursor-pointer"
                        title="添加附件 (Word/Excel/PDF/TXT/代码/图片)"
                        aria-label="附件"
                        disabled={parsingFile}
                        onClick={() => editFileInputRef.current?.click()}
                      >
                        {parsingFile ? <LoaderCircle size={15} className="oc-spin" /> : <Paperclip size={15} />}
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="oc-msg-edit-cancel-btn cursor-pointer"
                          onClick={() => {
                            setEditingMessageId(null);
                            setEditAttachments([]);
                          }}
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          className="oc-msg-edit-send-btn cursor-pointer"
                          disabled={(!editingMessageText.trim() && editAttachments.length === 0) || !!pending}
                          onClick={() => void handleResendEdit(index, editingMessageText)}
                        >
                          发送
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="oc-message-body">
                    <MarkdownView content={formatContent(m.content)} />
                    {/* 用户发送的消息气泡右下方：展示复制和编辑按钮（对应图1） */}
                    {m.role === 'user' && (
                      <div className="oc-user-msg-actions">
                        <button
                          type="button"
                          className="oc-msg-action-btn cursor-pointer"
                          onClick={() => handleCopy(m.content, m.id)}
                          title="复制文本"
                          aria-label="复制"
                        >
                          {copiedMessageId === m.id ? (
                            <Check size={14} className="text-[#080F35]" />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                        <button
                          type="button"
                          className="oc-msg-action-btn cursor-pointer"
                          onClick={() => handleStartEdit(m)}
                          title="编辑并重新发送"
                          aria-label="编辑"
                        >
                          <Pencil size={14} />
                        </button>
                      </div>
                    )}
                    {m.error && <p className="oc-inline-error">模型请求失败：{m.error}</p>}
                    {m.tools.map((t, i) => (
                      <details className="oc-tool" key={t.id ?? i}>
                        <summary>
                          {t.name === 'starmap_search_web_run' ? '联网检索' : t.name} ·{' '}
                          {t.status === 'completed'
                            ? '已执行'
                            : t.status === 'error'
                            ? '失败'
                            : t.status === 'running'
                            ? '执行中'
                            : '等待中'}
                        </summary>
                        {t.queries.map((q, idx) => (
                          <p key={idx}>
                            查询：{q.query} · {q.status}
                            {q.unresponsiveEngines.length > 0 ? ' · 部分引擎不可用' : ''}
                          </p>
                        ))}
                        {t.errors.map((e, idx) => (
                          <p className="oc-inline-error" key={idx}>
                            {e}
                          </p>
                        ))}
                      </details>
                    ))}
                    {m.sources.length > 0 && (
                      <details className="oc-sources" open>
                        <summary>工具来源 · {m.sources.length} 条</summary>
                        {m.sources.map((s, i) => (
                          <div className="oc-source" key={`${s.id}:${i}`}>
                            <a href={s.url} target="_blank" rel="noopener noreferrer">
                              {i + 1}. {s.title}
                              <ExternalLink size={12} />
                            </a>
                            <p>
                              {s.evidenceType === 'extracted_page'
                                ? '已提取网页正文'
                                : '搜索摘要 · 尚未核验正文'}
                              {s.query ? ` · 查询：${s.query}` : ''}
                            </p>
                            <p>{s.retrievedAt ? `获取于 ${s.retrievedAt} · ` : ''}{s.url}</p>
                            {s.sha256 && (
                              <details>
                                <summary>证据标识</summary>
                                <code>
                                  {s.sourceId} · SHA-256 {s.sha256}
                                </code>
                              </details>
                            )}
                          </div>
                        ))}
                      </details>
                    )}
                    {/* 仿照图1：太玄回答结尾操作栏，首先是太玄Logo，后接复制完整回答按钮及回答时间 */}
                    {m.role === 'assistant' && (index === visible.length - 1 || visible[index + 1]?.role === 'user') && !(pending && pending === active && index > visible.map(item => item.role).lastIndexOf('user')) && (
                      <div className="oc-assistant-footer">
                        <div className="oc-assistant-footer-inner">
                          {/* 移到回答结尾的太玄Logo */}
                          <div className="oc-assistant-footer-logo" title="太玄 TAIXUAN">
                            <BrandLockup height={22} className="hover:scale-100" />
                          </div>
                          {/* 复制完整回答内容按钮 */}
                          <button
                            type="button"
                            className="oc-msg-action-btn cursor-pointer"
                            onClick={() => handleCopy(m.content, m.id)}
                            title="复制完整回答"
                            aria-label="复制完整回答"
                          >
                            {copiedMessageId === m.id ? (
                              <Check size={14} className="text-[#B9FC01]" />
                            ) : (
                              <Copy size={14} />
                            )}
                          </button>
                          {/* 回答生成时间 */}
                          <span className="oc-assistant-time" title="回答时间">
                            {formatMessageTime(m.createdAt)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            ))}
            {pending && (
              <div className="oc-working">
                <LoaderCircle size={16} className="oc-spin" />
                <span>正在生成回答…</span>
                <button
                  type="button"
                  className="oc-working-stop-btn cursor-pointer"
                  onClick={() => void stop()}
                  title="中断本次生成"
                >
                  <Square size={11} fill="currentColor" />
                  <span>停止响应</span>
                </button>
              </div>
            )}
            <div ref={end} />
          </div>

          <div className="oc-compose-wrap">
            {hasSearchIntent && !search && (
              <div className="oc-intent-tip">
                <Globe size={13} className="oc-pulse-icon" />
                <span>检测到您的问题可能需要互联网实时数据，建议开启联网搜索：</span>
                <button
                  type="button"
                  className="oc-intent-action-btn cursor-pointer"
                  onClick={() => setSearch(true)}
                >
                  一键点亮开启
                </button>
              </div>
            )}
            {planning && (
              <div className="oc-linked-tools-bar">
                <button
                  type="button"
                  className="oc-linked-tools-btn cursor-pointer"
                  onClick={() => setShowToolsModal(true)}
                  title="点击查看大模型已联动的工具与Skill清单"
                >
                  <Sparkles size={13} />
                  <span>
                    已联动全景资产：<strong>{allSkills.length} 项Skill</strong> 与{' '}
                    <strong>{allTools.length} 项工具</strong>
                  </span>
                  <span className="oc-view-link">查看用法与时机 ›</span>
                </button>
                <button
                  type="button"
                  className="oc-linked-plan-btn cursor-pointer"
                  onClick={() => {
                    void loadAgentState();
                    setShowPlanModal(true);
                  }}
                  title="点击查看当前任务计划完整文件与当前执行阶段"
                >
                  <ListTodo size={13} />
                  <span>
                    实施计划进度看板 <strong>(.agent-state)</strong>
                  </span>
                  <span className="oc-view-link">实时查看 ›</span>
                </button>
              </div>
            )}
            <form
              className="oc-compose"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <label className="oc-sr-only" htmlFor="opencode-message">
                发送给太玄的消息
              </label>
              <textarea
                ref={textareaRef}
                id="opencode-message"
                placeholder="给太玄发送消息"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void send();
                  }
                }}
              />
              {/* 已添加附件展示胶囊 */}
              {attachments.length > 0 && (
                <div className="oc-attachment-chips-wrap">
                  {attachments.map((att) => (
                    <div className="oc-attachment-chip" key={att.id} title={`${att.name} (${att.sizeStr})`}>
                      {att.isImage ? (
                        <img src={att.previewUrl} alt={att.name} className="oc-chip-thumb" />
                      ) : (
                        <FileText size={13} className="text-[#0131CD]" />
                      )}
                      <span className="oc-chip-name">{att.name}</span>
                      <span className="oc-chip-size">({att.sizeStr})</span>
                      <button
                        type="button"
                        className="oc-chip-remove cursor-pointer"
                        onClick={() => removeAttachment(att.id)}
                        title="移除附件"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="oc-compose-actions">
                <input
                  type="file"
                  ref={fileInputRef}
                  style={{ display: 'none' }}
                  multiple
                  accept=".txt,.md,.markdown,.json,.csv,.log,.docx,.xlsx,.xls,.pdf,.js,.ts,.tsx,.py,.java,.html,.css,.png,.jpg,.jpeg,.webp,.gif,.bmp,.svg"
                  onChange={(e) => {
                    void handleFileUpload(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  className="oc-msg-edit-attach-btn cursor-pointer"
                  disabled={!!pending || parsingFile}
                  onClick={() => fileInputRef.current?.click()}
                  title="上传附件（支持 Word、Excel、PDF、TXT、代码文件，以及多模态图片）"
                  aria-label="上传附件"
                >
                  {parsingFile ? <LoaderCircle size={15} className="oc-spin" /> : <Paperclip size={15} />}
                </button>
                <button
                  type="button"
                  className={`oc-search-toggle cursor-pointer ${search ? 'enabled' : ''}`}
                  aria-pressed={search}
                  disabled={!!pending}
                  onClick={() => setSearch((v) => !v)}
                >
                  <Globe size={16} />
                  联网搜索{search ? '已开启' : ''}
                </button>
                {search && <select aria-label="搜索深度" disabled={!!pending} value={searchDepth} onChange={event=>setSearchDepth(event.target.value==='deep'?'deep':'quick')} className="rounded-md border border-blue-200 bg-white px-2 text-xs">
                  <option value="quick">快速搜索</option><option value="deep">深度搜索</option>
                </select>}
                <button
                  type="button"
                  className={`oc-planning-toggle cursor-pointer ${planning ? 'enabled' : ''}`}
                  aria-pressed={planning}
                  disabled={!!pending}
                  onClick={() => setPlanning((v) => !v)}
                >
                  <ListTodo size={16} />
                  规划模式{planning ? '已开启' : ''}
                </button>
                <label className="oc-sr-only" htmlFor="opencode-model">
                  OpenCode 模型
                </label>
                <CascadeModelSelector
                  hierarchy={modelHierarchy}
                  providerId={selectedModelPair.providerId}
                  modelId={selectedModelPair.modelId}
                  onChange={(pid, mid) => setModel(JSON.stringify([pid, mid]))}
                  disabled={!!pending}
                  compact
                  placeholder="选择模型…"
                  emptyText="暂无可用模型"
                  className="ml-auto shrink-0 max-w-[260px]"
                />
                {pending ? (
                  <button
                    type="button"
                    className="oc-send oc-stop-btn cursor-pointer"
                    aria-label="停止生成"
                    onClick={(e) => {
                      e.preventDefault();
                      void stop();
                    }}
                    title="点击停止当前生成"
                  >
                    <Square size={15} fill="currentColor" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="oc-send cursor-pointer"
                    aria-label="发送消息"
                    disabled={!input.trim() || !model || !catalog?.connected}
                  >
                    <ArrowUp size={23} />
                  </button>
                )}
              </div>
            </form>
            <p className="oc-compose-note">
              {planning
                ? '规划模式已开启：大模型已联动系统全量工具与Skill，按三阶段推进'
                : '规划模式已关闭'}{' '}
              · {search ? '允许联网检索' : '联网已关闭'} · Enter 发送，Shift + Enter 换行
            </p>
          </div>
        </section>
      </div>

      {/* 资产清单弹窗 */}
      {showToolsModal && (
        <div className="oc-modal-backdrop" onClick={() => setShowToolsModal(false)}>
          <div className="oc-tools-modal" onClick={(e) => e.stopPropagation()}>
            <div className="oc-modal-header">
              <div>
                <h3>
                  <Sparkles size={18} className="oc-accent-icon" />
                  规划模式已联动的全景资产 ({allSkills.length + allTools.length})
                </h3>
                <p>
                  大模型在规划模式下已全面感知这些工具与技能，并在头脑风暴、编写计划与执行中主动编排调用。
                </p>
              </div>
              <button
                className="oc-icon cursor-pointer"
                onClick={() => setShowToolsModal(false)}
                aria-label="关闭"
              >
                <X size={18} />
              </button>
            </div>
            <div className="oc-modal-content">
              <div className="oc-modal-section">
                <h4>
                  <ListTodo size={15} />
                  系统技能库 ({allSkills.length})
                </h4>
                <div className="oc-asset-grid">
                  {allSkills.map((s) => (
                    <div className="oc-asset-card" key={s.identifier}>
                      <div className="oc-asset-title-row">
                        <strong>{s.name}</strong>
                        <code>{s.identifier}</code>
                        <span className="oc-asset-tag">{s.category}</span>
                      </div>
                      <p className="oc-asset-desc">{s.description}</p>
                      <div className="oc-asset-meta">
                        <span>
                          <strong>触发时机：</strong>
                          {s.triggerCondition}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="oc-modal-section">
                <h4>
                  <Wrench size={15} />
                  大模型自研与扩展工具集 ({allTools.length})
                </h4>
                <div className="oc-asset-grid">
                  {allTools.map((t) => (
                    <div className="oc-asset-card" key={t.identifier}>
                      <div className="oc-asset-title-row">
                        <strong>{t.name}</strong>
                        <code>{t.identifier}</code>
                        <span className="oc-asset-tag">{t.category}</span>
                      </div>
                      <p className="oc-asset-desc">{t.description}</p>
                      <div className="oc-asset-meta">
                        <span>
                          <strong>触发时机：</strong>
                          {'triggerCondition' in t ? t.triggerCondition : '按工具用途调用'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 实施计划看板弹窗 */}
      {showPlanModal && (
        <div className="oc-modal-backdrop" onClick={() => setShowPlanModal(false)}>
          <div className="oc-tools-modal" onClick={(e) => e.stopPropagation()}>
            <div className="oc-modal-header">
              <div>
                <h3>
                  <ListTodo size={18} className="oc-accent-icon" />
                  当前任务实施计划与执行进度 (.agent-state)
                </h3>
                <p>
                  实时读取自项目的 <code>.agent-state/plan.md</code> 与{' '}
                  <code>.agent-state/progress.json</code>，掌控大模型当前执行全貌。
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  className="oc-icon cursor-pointer"
                  onClick={() => void loadAgentState()}
                  aria-label="刷新计划数据"
                  title="从后端重新读取状态"
                >
                  <RefreshCw size={16} />
                </button>
                <button
                  className="oc-icon cursor-pointer"
                  onClick={() => setShowPlanModal(false)}
                  aria-label="关闭"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="oc-modal-content">
              {agentState?.progress && (
                <div className="oc-plan-status-card">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-[#080F35]">
                      目标特性：{agentState.progress.feature || '多步骤规划任务'}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-semibold ${
                        agentState.progress.status === 'completed'
                          ? 'bg-[#B9FC01] text-[#080F35]'
                          : agentState.progress.status === 'in_progress'
                          ? 'bg-[#0131CD] text-white'
                          : 'bg-[#C9C5FF] text-[#080F35]'
                      }`}
                    >
                      执行状态：
                      {agentState.progress.status === 'ready_to_execute'
                        ? '已拆解待执行'
                        : agentState.progress.status === 'in_progress'
                        ? '正在执行中'
                        : agentState.progress.status === 'completed'
                        ? '已全量完成'
                        : agentState.progress.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-[#080F35]/72">
                    <span>
                      当前执行：第 <strong>{agentState.progress.currentTaskIndex || 0}</strong> /{' '}
                      {agentState.progress.totalTasks || 0} 项任务
                    </span>
                    <span>已完成：{agentState.progress.completedTasks || 0} 项</span>
                    <span className="ml-auto text-[#080F35]/45">
                      更新于：
                      {agentState.progress.updatedAt
                        ? new Date(agentState.progress.updatedAt).toLocaleString()
                        : '最近'}
                    </span>
                  </div>
                </div>
              )}

              <div className="oc-plan-document-wrap">
                <MarkdownView content={agentState?.plan || '暂未初始化实施计划 (.agent-state/plan.md)'} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

ReusableAgentChat.displayName = 'ReusableAgentChat';
