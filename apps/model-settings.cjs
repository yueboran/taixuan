'use strict';

/**
 * 太玄 - 模型密钥配置与 OpenCode 模型管理器
 * 负责统一管理各大主流模型 API Key，以及读写、添加、修改 OpenCode 中的 Provider 与模型
 */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

// 全局密钥持久化配置文件
const GLOBAL_KEYS_FILE = path.join(__dirname, '.global-model-keys.json');
// 渠道分类与启停状态持久化文件（保留被禁用渠道和模型的完整配置，避免禁用后丢失 Key）
const CHANNEL_STATE_FILE = path.join(__dirname, '.model-channel-state.json');

function inferProviderCategory(providerId, baseURL = '', explicitCategory = '') {
  if (explicitCategory === 'opencode' || explicitCategory === 'local' || explicitCategory === 'upstream') {
    return explicitCategory;
  }
  const pid = String(providerId || '').toLowerCase();
  const url = String(baseURL || '').toLowerCase();
  if (pid === 'opencode' || pid.startsWith('opencode-') || pid.includes('opencode') || pid.includes('starmap')) {
    return 'opencode';
  }
  if (
    pid.includes('ollama') ||
    pid.includes('local') ||
    url.includes('127.0.0.1') ||
    url.includes('localhost')
  ) {
    return 'local';
  }
  return 'upstream';
}

function normalizeScenePolicies(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result = {};
  for (const [sceneId, policy] of Object.entries(raw)) {
    const cleanId = String(sceneId || '').trim();
    if (!cleanId || !policy || typeof policy !== 'object') continue;
    const allowedModels = Array.isArray(policy.allowedModels)
      ? Array.from(new Set(policy.allowedModels.map((item) => String(item || '').trim()).filter(Boolean)))
      : [];
    result[cleanId] = {
      enabled: Boolean(policy.enabled),
      allowedModels,
      ...(typeof policy.defaultModel==='string' && policy.defaultModel.trim()
        ? {defaultModel:policy.defaultModel.trim()} : {})
    };
  }
  return result;
}

function readChannelState() {
  if (!fs.existsSync(CHANNEL_STATE_FILE)) return { groups: [], providers: {}, scenePolicies: {} };
  try {
    const parsed = JSON.parse(fs.readFileSync(CHANNEL_STATE_FILE, 'utf8'));
    if (parsed && typeof parsed === 'object') {
      return {
        groups: Array.isArray(parsed.groups) ? parsed.groups : [],
        providers: parsed.providers && typeof parsed.providers === 'object' ? parsed.providers : {},
        scenePolicies: normalizeScenePolicies(parsed.scenePolicies)
      };
    }
    return { groups: [], providers: {}, scenePolicies: {} };
  } catch {
    return { groups: [], providers: {}, scenePolicies: {} };
  }
}

function readScenePolicies() {
  return readChannelState().scenePolicies || {};
}

function saveScenePolicies(scenePolicies) {
  const current = readChannelState();
  const normalized = normalizeScenePolicies(scenePolicies);
  writeChannelState({
    groups: current.groups,
    providers: current.providers,
    scenePolicies: normalized
  });
  return normalized;
}

function writeChannelState(state) {
  const tempFile = `${CHANNEL_STATE_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tempFile, CHANNEL_STATE_FILE);
}

// 定位 OpenCode 官方配置文件路径
function getOpenCodeConfigPath(projectRoot) {
  // 优先查找用户目录 ~/.config/opencode/opencode.json
  const userConfig = path.join(os.homedir(), '.config', 'opencode', 'opencode.json');
  if (fs.existsSync(userConfig)) {
    return userConfig;
  }
  // 其次查找 APPDATA
  const appDataConfig = path.join(process.env.APPDATA || '', 'opencode', 'opencode.json');
  if (fs.existsSync(appDataConfig)) {
    return appDataConfig;
  }
  // 最后回退到工作区根目录
  const projectConfig = path.join(projectRoot, 'opencode.json');
  return projectConfig;
}

/**
 * 常用模型平台的预置配置模板（包含混元、DeepSeek、OpenAI、Claude、Gemini 等）
 */
const PRESET_PROVIDERS = [
  {
    id: 'Hunyuan',
    name: '腾讯混元 (Tencent Hunyuan)',
    description: '腾讯自研混元大语言模型，支持通用对话与代码逻辑',
    defaultBaseURL: 'https://api.hunyuan.tencent.com/v1',
    localBaseURL: 'http://127.0.0.1:8000/v1',
    npm: '@ai-sdk/openai-compatible',
    presetModels: [
      { id: 'hunyuan-standard', name: '混元 Standard', context: 32768, output: 4096, toolCall: true },
      { id: 'hunyuan-pro', name: '混元 Pro', context: 32768, output: 4096, toolCall: true },
      { id: 'hunyuan-lite', name: '混元 Lite (免费/轻量)', context: 32768, output: 4096, toolCall: false },
      { id: 'hunyuan-t1', name: '混元本地部署模型 (Local)', context: 32768, output: 4096, toolCall: true }
    ]
  },
  {
    id: 'DeepSeek',
    name: 'DeepSeek (深度求索)',
    description: '高性价比代码与推理大模型',
    defaultBaseURL: 'https://api.deepseek.com/v1',
    npm: '@ai-sdk/openai-compatible',
    presetModels: [
      { id: 'deepseek-chat', name: 'DeepSeek V3', context: 65536, output: 4096, toolCall: true },
      { id: 'deepseek-reasoner', name: 'DeepSeek R1 (深度思考)', context: 65536, output: 8192, toolCall: false },
      { id: 'DeepSeek-V4-Flash-code', name: 'DeepSeek V4 Flash Code', context: 131072, output: 4096, toolCall: true }
    ]
  },
  {
    id: 'Custom',
    name: 'Antigravity 网关 / 自定义聚合',
    description: '本地 8046 网关代理或自定义 OpenAI 兼容接口',
    defaultBaseURL: 'http://127.0.0.1:8046/v1',
    npm: '@ai-sdk/openai-compatible',
    presetModels: [
      { id: 'gemini-3-pro', name: 'Gemini 3 Pro', context: 131072, output: 8192, toolCall: true },
      { id: 'gemini-3-flash', name: 'Gemini 3 Flash', context: 131072, output: 8192, toolCall: true },
      { id: 'claude-sonnet-4-6', name: 'Claude Sonnet 4.6', context: 131072, output: 8192, toolCall: true }
    ]
  },
  {
    id: 'Qwen',
    name: '通义千问 (Qwen)',
    description: '阿里云通义千问系列开源与商用模型',
    defaultBaseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    npm: '@ai-sdk/openai-compatible',
    presetModels: [
      { id: 'qwen-max', name: 'Qwen Max', context: 32768, output: 8192, toolCall: true },
      { id: 'qwen-plus', name: 'Qwen Plus', context: 131072, output: 8192, toolCall: true },
      { id: 'qwen-turbo', name: 'Qwen Turbo', context: 131072, output: 8192, toolCall: true }
    ]
  },
  {
    id: 'SiliconFlow',
    name: '硅基流动 (SiliconFlow)',
    description: '高并发多模型聚合云平台',
    defaultBaseURL: 'https://api.siliconflow.cn/v1',
    npm: '@ai-sdk/openai-compatible',
    presetModels: [
      { id: 'deepseek-ai/DeepSeek-V3', name: 'DeepSeek V3 (SiliconFlow)', context: 65536, output: 4096, toolCall: true },
      { id: 'deepseek-ai/DeepSeek-R1', name: 'DeepSeek R1 (SiliconFlow)', context: 65536, output: 8192, toolCall: false }
    ]
  },
  {
    id: 'OpenAI',
    name: 'OpenAI',
    description: 'GPT-4o、o1 等业界通用模型',
    defaultBaseURL: 'https://api.openai.com/v1',
    npm: '@ai-sdk/openai-compatible',
    presetModels: [
      { id: 'gpt-4o', name: 'GPT-4o', context: 128000, output: 4096, toolCall: true },
      { id: 'gpt-4o-mini', name: 'GPT-4o Mini', context: 128000, output: 4096, toolCall: true }
    ]
  },
  {
    id: 'Zhipu',
    name: '智谱 GLM',
    description: '智谱 AI GLM-4 系列模型',
    defaultBaseURL: 'https://open.bigmodel.cn/api/paas/v4',
    npm: '@ai-sdk/openai-compatible',
    presetModels: [
      { id: 'glm-4-plus', name: 'GLM-4 Plus', context: 128000, output: 4096, toolCall: true },
      { id: 'glm-4-flash', name: 'GLM-4 Flash (免费)', context: 128000, output: 4096, toolCall: true }
    ]
  },
  {
    id: 'Ollama',
    name: 'Ollama 本地推理引擎',
    description: '本地运行开源模型（如本地混元、Llama 等）',
    defaultBaseURL: 'http://127.0.0.1:11434/v1',
    npm: '@ai-sdk/openai-compatible',
    presetModels: [
      { id: 'hunyuan:latest', name: 'Hunyuan Local (Ollama)', context: 32768, output: 4096, toolCall: true }
    ]
  }
];

/**
 * 读取已保存的常用模型 Key 配置
 */
function readGlobalKeys(projectRoot) {
  let keys = {};
  if (fs.existsSync(GLOBAL_KEYS_FILE)) {
    try {
      keys = JSON.parse(fs.readFileSync(GLOBAL_KEYS_FILE, 'utf8'));
    } catch {
      keys = {};
    }
  }

  // 尝试合并项目 .env 中的配置
  try {
    const envPath = path.join(projectRoot, '.env');
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      const apiKeyMatch = content.match(/OPENCODE_API_KEY=(.+)/);
      const baseUrlMatch = content.match(/OPENCODE_BASE_URL=(.+)/);
      if (apiKeyMatch && !keys['SiliconFlow']?.apiKey) {
        keys['SiliconFlow'] = {
          apiKey: apiKeyMatch[1].trim(),
          baseURL: baseUrlMatch ? baseUrlMatch[1].trim() : 'https://api.siliconflow.cn/v1'
        };
      }
    }
  } catch {
    // 忽略 .env 读取失败
  }

  return keys;
}

/**
 * 保存全局常用模型 Key
 */
function saveGlobalKeys(keys) {
  fs.writeFileSync(GLOBAL_KEYS_FILE, JSON.stringify(keys, null, 2), 'utf8');
  return keys;
}

/**
 * 读取完整的 OpenCode 配置与模型信息
 */
function readOpenCodeModelSettings(projectRoot) {
  const configFile = getOpenCodeConfigPath(projectRoot);
  let config = {};
  try {
    config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
  } catch (err) {
    throw new Error(`无法读取 OpenCode 配置文件（${configFile}）：${err.message}`);
  }

  const channelState = readChannelState();
  const savedProvidersState = channelState.providers || {};
  const rawProviders = config.provider || {};

  const providerMap = new Map();

  // 先合并状态文件中的完整渠道定义（含已禁用的渠道和模型）
  for (const [providerId, savedP] of Object.entries(savedProvidersState)) {
    const activeP = rawProviders[providerId];
    const activeModels = activeP?.models || {};
    const savedModels = savedP.models || {};
    const mergedModelsMap = new Map();

    for (const [mid, sm] of Object.entries(savedModels)) {
      const am = activeModels[mid];
      mergedModelsMap.set(mid, {
        id: mid,
        name: am?.name || sm.name || mid,
        modelType: sm.modelType || 'chat',
        context: am?.limit?.context || sm.context || 32768,
        output: am?.limit?.output || sm.output || 4096,
        toolCall: am?.limit?.tool_call ?? sm.toolCall ?? true,
        reasoning: sm.reasoning ?? false,
        modalities: am?.modalities || sm.modalities || { input: ['text'], output: ['text'] },
        extraParams: sm.extraParams || {},
        enabled: am ? true : (sm.enabled !== false && Boolean(activeP))
      });
    }
    for (const [mid, am] of Object.entries(activeModels)) {
      if (!mergedModelsMap.has(mid)) {
        mergedModelsMap.set(mid, {
          id: mid,
          name: am.name || mid,
          modelType: 'chat',
          context: am.limit?.context || 32768,
          output: am.limit?.output || 4096,
          toolCall: am.limit?.tool_call ?? true,
          reasoning: Boolean(am.reasoning),
          modalities: am.modalities || { input: ['text'], output: ['text'] },
          extraParams: {},
          enabled: true
        });
      }
    }

    const baseURL = activeP?.options?.baseURL ?? savedP.baseURL ?? '';
    providerMap.set(providerId, {
      id: providerId,
      name: activeP?.name || savedP.name || providerId,
      npm: activeP?.npm || savedP.npm || '@ai-sdk/openai-compatible',
      baseURL,
      apiKey: activeP?.options?.apiKey ?? savedP.apiKey ?? '',
      category: inferProviderCategory(providerId, baseURL, savedP.category),
      groupId: savedP.groupId || '',
      enabled: activeP ? (savedP.enabled !== false) : false,
      models: Array.from(mergedModelsMap.values())
    });
  }

  // 补充 opencode.json 中新出现但尚未记录在状态文件中的渠道
  for (const [providerId, providerData] of Object.entries(rawProviders)) {
    if (providerMap.has(providerId)) continue;
    const models = [];
    const rawModels = providerData.models || {};
    for (const [modelId, modelData] of Object.entries(rawModels)) {
      models.push({
        id: modelId,
        name: modelData.name || modelId,
        modelType: 'chat',
        context: modelData.limit?.context || 32768,
        output: modelData.limit?.output || 4096,
        toolCall: modelData.limit?.tool_call ?? true,
        reasoning: Boolean(modelData.reasoning),
        modalities: modelData.modalities || { input: ['text'], output: ['text'] },
        extraParams: {},
        enabled: true
      });
    }

    const baseURL = providerData.options?.baseURL || '';
    providerMap.set(providerId, {
      id: providerId,
      name: providerData.name || providerId,
      npm: providerData.npm || '@ai-sdk/openai-compatible',
      baseURL,
      apiKey: providerData.options?.apiKey || '',
      category: inferProviderCategory(providerId, baseURL),
      groupId: '',
      enabled: true,
      models
    });
  }

  const providers = Array.from(providerMap.values());
  const globalKeys = readGlobalKeys(projectRoot);

  return {
    configPath: configFile,
    defaultModel: config.model || '',
    groups: Array.isArray(channelState.groups) ? channelState.groups : [],
    providers,
    scenePolicies: channelState.scenePolicies || {},
    presets: PRESET_PROVIDERS,
    globalKeys
  };
}

/**
 * 保存修改后的 OpenCode 模型与 Provider 配置
 */
async function saveOpenCodeModelSettings(projectRoot, payload, onApplyReload) {
  const configFile = getOpenCodeConfigPath(projectRoot);
  if (!fs.existsSync(configFile)) {
    throw new Error(`OpenCode 配置文件不存在：${configFile}`);
  }

  const previousText = fs.readFileSync(configFile, 'utf8');
  let currentConfig = JSON.parse(previousText);

  // 1. 更新默认模型
  if (typeof payload.defaultModel === 'string' && payload.defaultModel.trim()) {
    currentConfig.model = payload.defaultModel.trim();
  }

  const previousState = readChannelState();
  const nextGroups = Array.isArray(payload.groups)
    ? payload.groups
        .filter((g) => g && g.id && g.name && String(g.name).trim())
        .map((g) => ({ id: String(g.id).trim(), name: String(g.name).trim() }))
    : previousState.groups;

  // 2. 更新 Provider 与 Models（同时维护状态文件，确保禁用后不丢失配置）
  if (Array.isArray(payload.providers)) {
    const nextProviders = {};
    const nextStateProviders = {};
    const disabledProviderIds = [];

    for (const p of payload.providers) {
      if (!p.id || !p.id.trim()) continue;
      const pid = p.id.trim();
      const providerEnabled = p.enabled !== false;
      const category = inferProviderCategory(pid, p.baseURL, p.category);
      const groupId = typeof p.groupId === 'string' ? p.groupId.trim() : '';

      const modelsObj = {};
      const stateModelsObj = {};
      if (Array.isArray(p.models)) {
        for (const m of p.models) {
          if (!m.id || !m.id.trim()) continue;
          const mid = m.id.trim();
          const modelEnabled = m.enabled !== false;

          stateModelsObj[mid] = {
            name: m.name || mid,
            modelType: m.modelType || 'chat',
            context: Number(m.context) || 32768,
            output: Number(m.output) || 4096,
            toolCall: m.toolCall !== false,
            reasoning: Boolean(m.reasoning),
            modalities: m.modalities || { input: ['text'], output: ['text'] },
            extraParams: m.extraParams && typeof m.extraParams === 'object' ? m.extraParams : {},
            enabled: modelEnabled
          };

          if (providerEnabled && modelEnabled) {
            modelsObj[mid] = {
              name: m.name || mid,
              limit: {
                context: Number(m.context) || 32768,
                output: Number(m.output) || 4096,
                tool_call: m.toolCall !== false
              },
              modalities: m.modalities || { input: ['text'], output: ['text'] }
            };
          }
        }
      }

      nextStateProviders[pid] = {
        name: p.name || pid,
        npm: p.npm || '@ai-sdk/openai-compatible',
        baseURL: p.baseURL || '',
        apiKey: p.apiKey || '',
        category,
        groupId,
        enabled: providerEnabled,
        models: stateModelsObj
      };

      if (providerEnabled) {
        nextProviders[pid] = {
          npm: p.npm || '@ai-sdk/openai-compatible',
          name: p.name || pid,
          options: {
            baseURL: p.baseURL || '',
            apiKey: p.apiKey || ''
          },
          models: modelsObj
        };
      } else {
        disabledProviderIds.push(pid);
      }
    }

    currentConfig.provider = nextProviders;
    if (disabledProviderIds.length > 0) {
      currentConfig.disabled_providers = disabledProviderIds;
    } else {
      delete currentConfig.disabled_providers;
    }
    const nextScenePolicies =
      payload.scenePolicies && typeof payload.scenePolicies === 'object'
        ? normalizeScenePolicies(payload.scenePolicies)
        : previousState.scenePolicies;
    writeChannelState({ groups: nextGroups, providers: nextStateProviders, scenePolicies: nextScenePolicies });
  } else if (Array.isArray(payload.groups) || (payload.scenePolicies && typeof payload.scenePolicies === 'object')) {
    const nextScenePolicies =
      payload.scenePolicies && typeof payload.scenePolicies === 'object'
        ? normalizeScenePolicies(payload.scenePolicies)
        : previousState.scenePolicies;
    writeChannelState({ groups: nextGroups, providers: previousState.providers, scenePolicies: nextScenePolicies });
  }

  // 3. 同步保存全局平台密钥（如果有）
  if (payload.globalKeys && typeof payload.globalKeys === 'object') {
    saveGlobalKeys(payload.globalKeys);
  }

  // 4. 安全备份与原子写入
  const newText = JSON.stringify(currentConfig, null, 2) + '\n';
  const backupFile = `${configFile}.model-settings-${Date.now()}.bak`;
  fs.copyFileSync(configFile, backupFile);

  const tempFile = `${configFile}.model-settings.tmp`;
  fs.writeFileSync(tempFile, newText, 'utf8');
  fs.renameSync(tempFile, configFile);

  // 5. 触发 OpenCode 重新加载（若提供了回调）
  if (typeof onApplyReload === 'function') {
    try {
      await onApplyReload();
    } catch {
      // 即使重载请求警告，配置已成功安全写入
    }
  }

  return readOpenCodeModelSettings(projectRoot);
}

/**
 * 测试模型连接性（探查 BaseURL 与 Key 是否通畅）
 */
async function testModelConnection({ baseURL, apiKey, modelId }) {
  if (!baseURL) {
    throw new Error('请提供 Base URL 地址');
  }

  const startTime = Date.now();
  // 清洗 URL，剥离末尾常见的具体接口路径，得到标准的 root base URL
  let cleanUrl = baseURL.trim().replace(/\/+$/, '');
  cleanUrl = cleanUrl
    .replace(/\/chat\/completions$/, '')
    .replace(/\/images\/generations$/, '')
    .replace(/\/videos\/sync$/, '')
    .replace(/\/embeddings$/, '')
    .replace(/\/rerank$/, '')
    .replace(/\/models$/, '');

  const headers = {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    'User-Agent': 'Starmap-ModelManager/1.0'
  };
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey.trim()}`;
  }

  // 1. 特殊检测：本地 8000 端口（太玄本地 Backend API）
  if (cleanUrl.includes('127.0.0.1:8000') || cleanUrl.includes('localhost:8000')) {
    try {
      const res = await fetch('http://127.0.0.1:8000/docs', { signal: AbortSignal.timeout(3000) });
      const latencyMs = Date.now() - startTime;
      if (res.ok) {
        return {
          reachable: true,
          statusCode: 200,
          latencyMs,
          message: '本地太玄后端服务连接正常 (包含本地翻译 API 与 OpenCode 代理)',
          modelsFound: ['local-translation-engine', 'starmap-backend']
        };
      }
    } catch {
      // 继续后续标准探测
    }
  }

  // 2. 探测阶段一：优先探测 GET /models
  let testUrl = `${cleanUrl}/models`;
  try {
    const res = await fetch(testUrl, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(6000)
    });
    const latencyMs = Date.now() - startTime;

    if (res.ok) {
      let modelsFound = [];
      try {
        const body = await res.json();
        if (Array.isArray(body?.data)) {
          modelsFound = body.data.slice(0, 10).map(m => m.id);
        }
      } catch {}
      return {
        reachable: true,
        statusCode: res.status,
        latencyMs,
        message: '连接成功，服务响应正常',
        modelsFound
      };
    } else if (res.status === 401) {
      return {
        reachable: false,
        statusCode: 401,
        latencyMs,
        message: '服务可连通，但 API Key 鉴权失败（401 Unauthorized）'
      };
    }

    // 如果返回 404 或 405，很多提供商不提供 GET /models，转入阶段二：探测 /chat/completions
    if (res.status === 404 || res.status === 405) {
      const chatUrl = `${cleanUrl}/chat/completions`;
      try {
        const chatRes = await fetch(chatUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: modelId || 'default',
            messages: [{ role: 'user', content: 'ping' }],
            max_tokens: 1
          }),
          signal: AbortSignal.timeout(6000)
        });
        const chatLatencyMs = Date.now() - startTime;

        // 只要能到达大模型端点（无论是200成功、还是400模型不存在/401/422），都代表服务连通！
        if (chatRes.ok || [400, 422, 204].includes(chatRes.status)) {
          return {
            reachable: true,
            statusCode: chatRes.status,
            latencyMs: chatLatencyMs,
            message: '连接成功，/chat/completions 端点响应正常',
            modelsFound: []
          };
        } else if (chatRes.status === 401) {
          return {
            reachable: false,
            statusCode: 401,
            latencyMs: chatLatencyMs,
            message: '端点已连通，但 API Key 鉴权未通过'
          };
        }
      } catch {
        // 回退到原 404 提示
      }
    }

    let errorDetail = `HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      errorDetail = errJson.error?.message || errJson.message || errorDetail;
    } catch {}
    return {
      reachable: false,
      statusCode: res.status,
      latencyMs,
      message: `模型服务返回异常: ${errorDetail}`
    };
  } catch (err) {
    const latencyMs = Date.now() - startTime;
    return {
      reachable: false,
      statusCode: 0,
      latencyMs,
      message: err.name === 'TimeoutError' ? '连接超时（6秒内未响应）' : `无法连接服务: ${err.message}`
    };
  }
}

/**
 * 批量启用或禁用所有渠道及模型
 */
async function setAllChannelsEnabled(projectRoot, enabled, onApplyReload) {
  const current = readOpenCodeModelSettings(projectRoot);
  const nextProviders = current.providers.map((p) => ({
    ...p,
    enabled: Boolean(enabled),
    models: p.models.map((m) => ({ ...m, enabled: Boolean(enabled) }))
  }));
  return saveOpenCodeModelSettings(
    projectRoot,
    {
      defaultModel: current.defaultModel,
      groups: current.groups,
      providers: nextProviders
    },
    onApplyReload
  );
}

/**
 * 单个模型的一键回显可用性测试（按模型类型自动选择对应协议进行测试）
 */
async function testSingleModelEcho({ baseURL, apiKey, modelId, modelType = 'chat', extraParams = {} }) {
  if (!baseURL) {
    throw new Error('请先填写当前 Provider 的 Base URL 地址');
  }
  if (!modelId) {
    throw new Error('请指定需要测试的模型 ID');
  }

  const startTime = Date.now();
  let cleanUrl = baseURL.trim().replace(/\/+$/, '');
  cleanUrl = cleanUrl
    .replace(/\/chat\/completions$/, '')
    .replace(/\/images\/generations$/, '')
    .replace(/\/videos\/sync$/, '')
    .replace(/\/embeddings$/, '')
    .replace(/\/rerank$/, '')
    .replace(/\/models$/, '');

  const headers = {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    'User-Agent': 'Starmap-ModelManager/1.0'
  };
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey.trim()}`;
  }

  try {
    // 1. 向量嵌入 / 重排模型测试
    if (modelType === 'embedding') {
      const subType = extraParams?.subType || 'embedding';
      const targetPath = subType === 'rerank' ? '/rerank' : '/embeddings';
      const payload =
        subType === 'rerank'
          ? { model: modelId.trim(), query: 'ping', documents: ['pong'] }
          : { model: modelId.trim(), input: 'ping' };

      const res = await fetch(`${cleanUrl}${targetPath}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000)
      });
      const latencyMs = Date.now() - startTime;
      const rawText = await res.text();
      let parsed = null;
      try { parsed = JSON.parse(rawText); } catch {}

      if (res.ok) {
        const vec = parsed?.data?.[0]?.embedding;
        const echoText = Array.isArray(vec)
          ? `维度 ${vec.length}`
          : Array.isArray(parsed?.results)
          ? `重排 ${parsed.results.length} 条`
          : '响应正常';
        return {
          reachable: true,
          statusCode: res.status,
          latencyMs,
          echo: echoText,
          message: `向量服务正常 (${latencyMs}ms)`
        };
      }
      const errMsg = parsed?.error?.message || parsed?.message || `HTTP ${res.status}`;
      return { reachable: false, statusCode: res.status, latencyMs, echo: '', message: errMsg };
    }

    // 2. 图像生成/编辑 与 视频生成模型测试：先查 /models 确认模型在线，再探测专用端点可达性
    if (modelType === 'image' || modelType === 'video') {
      let modelOnline = false;
      try {
        const mRes = await fetch(`${cleanUrl}/models`, {
          method: 'GET',
          headers,
          signal: AbortSignal.timeout(8000)
        });
        if (mRes.ok) {
          const mJson = await mRes.json().catch(() => null);
          const list = Array.isArray(mJson?.data) ? mJson.data : [];
          modelOnline =
            list.length === 0 || list.some((item) => item?.id === modelId.trim());
          if (modelOnline) {
            const latencyMs = Date.now() - startTime;
            return {
              reachable: true,
              statusCode: 200,
              latencyMs,
              echo: `${modelType === 'video' ? '视频' : '图像'}模型已就绪`,
              message: `模型在线 (${latencyMs}ms)`
            };
          }
        }
      } catch {
        // 继续尝试专用端点探测
      }

      const endpointPath =
        extraParams?.endpointPath ||
        (modelType === 'video' ? '/videos/sync' : '/images/generations');
      const fullEndpoint = endpointPath.startsWith('http')
        ? endpointPath
        : `${cleanUrl}${endpointPath.startsWith('/') ? '' : '/'}${endpointPath}`;
      const probeRes = await fetch(fullEndpoint, {
        method: 'POST',
        headers: modelType === 'video' && extraParams?.submitFormat === 'multipart'
          ? (apiKey ? { Authorization: `Bearer ${apiKey.trim()}` } : {})
          : headers,
        body: modelType === 'video' && extraParams?.submitFormat === 'multipart'
          ? new FormData()
          : JSON.stringify({ model: modelId.trim(), prompt: 'ping', n: 1 }),
        signal: AbortSignal.timeout(10000)
      });
      const latencyMs = Date.now() - startTime;
      // 400/422 参数校验错误说明接口和路由真实存在且服务在线
      if (probeRes.ok || [400, 422].includes(probeRes.status)) {
        return {
          reachable: true,
          statusCode: probeRes.status,
          latencyMs,
          echo: `端点可达 (HTTP ${probeRes.status})`,
          message: `端点可达 (${latencyMs}ms)`
        };
      }
      return {
        reachable: false,
        statusCode: probeRes.status,
        latencyMs,
        echo: '',
        message: `HTTP ${probeRes.status}: 端点不可用或模型未加载`
      };
    }

    // 3. 标准对话 / 多模态文本模型测试
    const chatUrl = `${cleanUrl}/chat/completions`;
    const res = await fetch(chatUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: modelId.trim(),
        messages: [{ role: 'user', content: '请仅回复 OK' }],
        max_tokens: 64,
        temperature: 0,
        stream: false
      }),
      signal: AbortSignal.timeout(15000)
    });
    const latencyMs = Date.now() - startTime;

    const rawText = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }

    if (res.ok) {
      const msgObj = parsed?.choices?.[0]?.message;
      const reply =
        msgObj?.content ||
        msgObj?.reasoning_content ||
        msgObj?.reasoning ||
        parsed?.choices?.[0]?.text ||
        parsed?.output_text ||
        '';
      const echoText = String(reply || '').trim().replace(/\s+/g, ' ').slice(0, 60);
      return {
        reachable: true,
        statusCode: res.status,
        latencyMs,
        echo: echoText || '(空响应)',
        message: `模型回显正常 (${latencyMs}ms)`
      };
    }

    const errMsg =
      parsed?.error?.message ||
      parsed?.message ||
      (rawText ? rawText.slice(0, 120) : `HTTP ${res.status}`);
    return {
      reachable: false,
      statusCode: res.status,
      latencyMs,
      echo: '',
      message: `HTTP ${res.status}: ${errMsg}`
    };
  } catch (err) {
    const latencyMs = Date.now() - startTime;
    return {
      reachable: false,
      statusCode: 0,
      latencyMs,
      echo: '',
      message: err.name === 'TimeoutError' ? '请求超时（15秒内未响应）' : `请求异常: ${err.message}`
    };
  }
}

module.exports = {
  readOpenCodeModelSettings,
  saveOpenCodeModelSettings,
  setAllChannelsEnabled,
  testModelConnection,
  testSingleModelEcho,
  readGlobalKeys,
  saveGlobalKeys,
  readScenePolicies,
  saveScenePolicies,
  PRESET_PROVIDERS
};
