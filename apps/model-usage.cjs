'use strict';

/**
 * 太玄 - 模型调用日志与 Token 用量统计看板服务
 * 负责记录 OpenCode 及上游模型的真实调用明细，并聚合生成仪表盘趋势与模型分布数据
 */

const fs = require('node:fs');
const path = require('node:path');

const USAGE_LOGS_FILE = path.join(__dirname, '.model-usage-logs.json');
const MAX_LOGS = 2000;

// 常见模型参考单价（元 / 百万 Token）：[输入, 输出, 缓存]
const MODEL_PRICE_TABLE = {
  'deepseek-chat': [2.0, 8.0, 0.5],
  'deepseek-reasoner': [4.0, 16.0, 1.0],
  'deepseek-v4-flash-code': [1.0, 4.0, 0.25],
  'gpt-4o': [18.0, 72.0, 9.0],
  'gpt-4o-mini': [1.1, 4.4, 0.55],
  'claude-sonnet-4-6': [21.6, 108.0, 2.16],
  'gemini-3-pro': [9.0, 36.0, 2.25],
  'gemini-3-flash': [0.55, 2.2, 0.14],
  'qwen-max': [20.0, 60.0, 5.0],
  'qwen-plus': [0.8, 2.0, 0.2],
  'qwen-turbo': [0.3, 0.6, 0.08],
  'qwen3-32b': [2.5, 5.0, 0.3],
  'qwen-image': [5.0, 6.5, 1.2],
  'hunyuan-pro': [15.0, 50.0, 3.0],
  'hunyuan-standard': [4.5, 5.0, 1.0],
  'glm-4-plus': [50.0, 50.0, 10.0]
};

function readLogs() {
  if (!fs.existsSync(USAGE_LOGS_FILE)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(USAGE_LOGS_FILE, 'utf8'));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeLogs(logs) {
  const trimmed = logs.slice(0, MAX_LOGS);
  const tempFile = `${USAGE_LOGS_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(trimmed, null, 2), 'utf8');
  fs.renameSync(tempFile, USAGE_LOGS_FILE);
}

function maskApiKey(apiKey, fallback = 'opencode-local') {
  const key = String(apiKey || '').trim();
  if (!key) return fallback;
  if (key.length <= 10) return `${key.slice(0, 3)}***${key.slice(-2)}`;
  return `${key.slice(0, 8)}****${key.slice(-4)}`;
}

function resolveModelPricing(modelId, providerId) {
  const lowerId = String(modelId || '').toLowerCase();
  const lowerProvider = String(providerId || '').toLowerCase();
  // 本地引擎或免费模型费率为 0
  if (
    lowerProvider.includes('ollama') ||
    lowerProvider.includes('local') ||
    lowerId.includes('lite') ||
    lowerId.includes('flash') && lowerId.includes('glm') ||
    lowerId.includes('8b') ||
    lowerId.includes('instruct')
  ) {
    return [0, 0, 0];
  }
  for (const [key, rates] of Object.entries(MODEL_PRICE_TABLE)) {
    if (lowerId.includes(key)) return rates;
  }
  return [0, 0, 0];
}

function estimateCost(inputTokens, outputTokens, cacheTokens, modelId, providerId, explicitCost) {
  if (typeof explicitCost === 'number' && Number.isFinite(explicitCost) && explicitCost > 0) {
    // 若底层返回总费用，按比例拆分展示
    const totalTok = Math.max(1, inputTokens + outputTokens + cacheTokens);
    return {
      inputCost: Number(((explicitCost * inputTokens) / totalTok).toFixed(4)),
      outputCost: Number(((explicitCost * outputTokens) / totalTok).toFixed(4)),
      cacheCost: Number(((explicitCost * cacheTokens) / totalTok).toFixed(4)),
      totalCost: Number(explicitCost.toFixed(4))
    };
  }
  const [inRate, outRate, cacheRate] = resolveModelPricing(modelId, providerId);
  const inputCost = Number(((inputTokens / 1_000_000) * inRate).toFixed(4));
  const outputCost = Number(((outputTokens / 1_000_000) * outRate).toFixed(4));
  const cacheCost = Number(((cacheTokens / 1_000_000) * cacheRate).toFixed(4));
  return {
    inputCost,
    outputCost,
    cacheCost,
    totalCost: Number((inputCost + outputCost + cacheCost).toFixed(4))
  };
}

/**
 * 写入一条模型调用使用记录
 */
function recordUsage(entry) {
  const logs = readLogs();
  const inputTokens = Math.max(0, Number(entry.inputTokens) || 0);
  const outputTokens = Math.max(0, Number(entry.outputTokens) || 0);
  const cacheTokens = Math.max(0, Number(entry.cacheTokens) || 0);
  const totalTokens = Math.max(inputTokens + outputTokens + cacheTokens, Number(entry.totalTokens) || 0);
  const costs = estimateCost(
    inputTokens,
    outputTokens,
    cacheTokens,
    entry.modelId,
    entry.providerId,
    entry.explicitCost
  );

  const item = {
    id: entry.id || `usage_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: Number(entry.timestamp) || Date.now(),
    providerId: String(entry.providerId || 'opencode'),
    modelId: String(entry.modelId || 'unknown'),
    keyMask: String(entry.keyMask || 'opencode-local'),
    keyOwner: String(entry.keyOwner || '对话智能体'),
    purpose: String(entry.purpose || '对话生成'),
    inputTokens,
    outputTokens,
    cacheTokens,
    totalTokens,
    ...costs,
    durationMs: Math.max(0, Number(entry.durationMs) || 0),
    status: entry.status === 'error' ? 'error' : 'success',
    errorMessage: entry.errorMessage ? String(entry.errorMessage) : ''
  };

  // 防止重复记录相同 ID
  const filtered = logs.filter((l) => l.id !== item.id);
  filtered.unshift(item);
  filtered.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  writeLogs(filtered);
  return item;
}

function getRangeStart(range) {
  const now = new Date();
  if (range === 'today') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return start.getTime();
  }
  if (range === '7d') {
    return now.getTime() - 7 * 24 * 60 * 60 * 1000;
  }
  if (range === '30d') {
    return now.getTime() - 30 * 24 * 60 * 60 * 1000;
  }
  return 0;
}

/**
 * 查询使用日志列表（支持多维度过滤与分页）
 */
function queryUsageLogs(params = {}) {
  const logs = readLogs();
  const keyQ = String(params.key || '').trim().toLowerCase();
  const ownerQ = String(params.owner || '').trim().toLowerCase();
  const modelQ = String(params.model || '').trim().toLowerCase();
  const providerQ = String(params.provider || '').trim().toLowerCase();
  const statusQ = String(params.status || 'all').trim().toLowerCase();
  const rangeStart = getRangeStart(params.range || 'all');

  const filtered = logs.filter((item) => {
    if (rangeStart > 0 && (item.timestamp || 0) < rangeStart) return false;
    if (statusQ !== 'all' && item.status !== statusQ) return false;
    if (keyQ && !String(item.keyMask || '').toLowerCase().includes(keyQ)) return false;
    if (
      ownerQ &&
      !String(item.keyOwner || '').toLowerCase().includes(ownerQ) &&
      !String(item.purpose || '').toLowerCase().includes(ownerQ)
    ) {
      return false;
    }
    if (modelQ && !String(item.modelId || '').toLowerCase().includes(modelQ)) return false;
    if (providerQ && !String(item.providerId || '').toLowerCase().includes(providerQ)) return false;
    return true;
  });

  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(200, Math.max(10, Number(params.pageSize) || 50));
  const total = filtered.length;
  const items = filtered.slice((page - 1) * pageSize, page * pageSize);

  return {
    total,
    page,
    pageSize,
    items
  };
}

/**
 * 聚合仪表盘统计数据
 */
function getDashboardStats(range = '7d') {
  const logs = readLogs();
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const rangeStart = getRangeStart(range);

  const scopedLogs = rangeStart > 0 ? logs.filter((l) => (l.timestamp || 0) >= rangeStart) : logs;
  const todayLogs = logs.filter((l) => (l.timestamp || 0) >= todayStart);

  const sumMetrics = (arr) =>
    arr.reduce(
      (acc, cur) => {
        acc.input += cur.inputTokens || 0;
        acc.output += cur.outputTokens || 0;
        acc.cache += cur.cacheTokens || 0;
        acc.total += cur.totalTokens || 0;
        acc.cost += cur.totalCost || 0;
        acc.durationMs += cur.durationMs || 0;
        if (cur.status !== 'error') acc.successCount += 1;
        return acc;
      },
      { input: 0, output: 0, cache: 0, total: 0, cost: 0, durationMs: 0, successCount: 0 }
    );

  const todaySummary = sumMetrics(todayLogs);
  const totalSummary = sumMetrics(scopedLogs);

  // 按模型聚合分布
  const modelMap = new Map();
  for (const item of scopedLogs) {
    const key = `${item.providerId}::${item.modelId}`;
    const existing = modelMap.get(key) || {
      providerId: item.providerId,
      modelId: item.modelId,
      requests: 0,
      inputTokens: 0,
      outputTokens: 0,
      cacheTokens: 0,
      totalTokens: 0,
      totalCost: 0
    };
    existing.requests += 1;
    existing.inputTokens += item.inputTokens || 0;
    existing.outputTokens += item.outputTokens || 0;
    existing.cacheTokens += item.cacheTokens || 0;
    existing.totalTokens += item.totalTokens || 0;
    existing.totalCost = Number((existing.totalCost + (item.totalCost || 0)).toFixed(4));
    modelMap.set(key, existing);
  }

  const modelDistribution = Array.from(modelMap.values())
    .sort((a, b) => b.totalTokens - a.totalTokens || b.requests - a.requests)
    .map((m) => ({
      ...m,
      ratio: totalSummary.total > 0 ? Number(((m.totalTokens / totalSummary.total) * 100).toFixed(1)) : 0
    }));

  // 按天聚合趋势（至少补齐最近 7 天坐标）
  const daysCount = range === 'today' ? 1 : range === '30d' ? 30 : 7;
  const trendMap = new Map();
  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const label = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    trendMap.set(label, {
      date: label,
      input: 0,
      output: 0,
      cache: 0,
      total: 0,
      cost: 0,
      requests: 0
    });
  }

  for (const item of scopedLogs) {
    const d = new Date(item.timestamp || Date.now());
    const label = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const bucket = trendMap.get(label) || {
      date: label,
      input: 0,
      output: 0,
      cache: 0,
      total: 0,
      cost: 0,
      requests: 0
    };
    bucket.input += item.inputTokens || 0;
    bucket.output += item.outputTokens || 0;
    bucket.cache += item.cacheTokens || 0;
    bucket.total += item.totalTokens || 0;
    bucket.cost = Number((bucket.cost + (item.totalCost || 0)).toFixed(4));
    bucket.requests += 1;
    trendMap.set(label, bucket);
  }

  const trend = Array.from(trendMap.values());

  return {
    range,
    todayTokens: {
      total: todaySummary.total,
      input: todaySummary.input,
      output: todaySummary.output,
      cache: todaySummary.cache,
      cost: Number(todaySummary.cost.toFixed(4))
    },
    totalTokens: {
      total: totalSummary.total,
      input: totalSummary.input,
      output: totalSummary.output,
      cache: totalSummary.cache,
      cost: Number(totalSummary.cost.toFixed(4))
    },
    requests: {
      total: scopedLogs.length,
      today: todayLogs.length,
      successRate:
        scopedLogs.length > 0
          ? Number(((totalSummary.successCount / scopedLogs.length) * 100).toFixed(1))
          : 100,
      avgDurationMs:
        scopedLogs.length > 0 ? Math.round(totalSummary.durationMs / scopedLogs.length) : 0
    },
    modelDistribution,
    trend
  };
}

/**
 * 清空调用日志
 */
function clearUsageLogs() {
  writeLogs([]);
  return { cleared: true };
}

module.exports = {
  recordUsage,
  queryUsageLogs,
  getDashboardStats,
  clearUsageLogs,
  maskApiKey
};
