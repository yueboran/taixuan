'use strict';

/**
 * 太玄 - 系统资源监控与关联服务看板模块
 * 负责收集本机 CPU、内存占用以及探测 OpenCode、混元模型等关联服务的实时健康状态
 */

const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { exec } = require('node:child_process');

// 自定义监控服务存储文件
const CUSTOM_SERVICES_FILE = path.join(__dirname, '.monitored-services.json');

// CPU 采样缓存
let lastCpuMeasure = null;

/**
 * 计算 CPU 使用率（根据两次采样间隔）
 */
function getCpuUsagePercent() {
  const cpus = os.cpus();
  let totalIdle = 0;
  let totalTick = 0;

  for (const cpu of cpus) {
    for (const type of Object.keys(cpu.times)) {
      totalTick += cpu.times[type];
    }
    totalIdle += cpu.times.idle;
  }

  const current = { idle: totalIdle, total: totalTick, time: Date.now() };

  if (!lastCpuMeasure) {
    lastCpuMeasure = current;
    // 首次采样返回估算值
    return {
      usagePercent: 5.0,
      cores: cpus.length,
      model: cpus[0]?.model || '未知 CPU',
      speed: cpus[0]?.speed || 0
    };
  }

  const idleDelta = current.idle - lastCpuMeasure.idle;
  const totalDelta = current.total - lastCpuMeasure.total;
  lastCpuMeasure = current;

  let percent = 0;
  if (totalDelta > 0) {
    percent = Math.max(0, Math.min(100, Math.round(((totalDelta - idleDelta) / totalDelta) * 100)));
  }

  return {
    usagePercent: percent,
    cores: cpus.length,
    model: cpus[0]?.model || '未知 CPU',
    speed: cpus[0]?.speed || 0
  };
}

/**
 * 读取系统整体内存指标
 */
function getMemoryStats() {
  const totalBytes = os.totalmem();
  const freeBytes = os.freemem();
  const usedBytes = totalBytes - freeBytes;

  const totalGB = Number((totalBytes / (1024 ** 3)).toFixed(2));
  const usedGB = Number((usedBytes / (1024 ** 3)).toFixed(2));
  const freeGB = Number((freeBytes / (1024 ** 3)).toFixed(2));
  const usagePercent = Math.round((usedBytes / totalBytes) * 100);

  return {
    totalGB,
    usedGB,
    freeGB,
    usagePercent,
    totalBytes,
    usedBytes,
    freeBytes
  };
}

/**
 * 格式化系统启动时间
 */
function formatUptime(seconds) {
  const d = Math.floor(seconds / (3600 * 24));
  const h = Math.floor((seconds % (3600 * 24)) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}天 ${h}小时 ${m}分钟`;
  if (h > 0) return `${h}小时 ${m}分钟`;
  return `${m}分钟`;
}

/**
 * 并发探测单个 HTTP / TCP 目标服务的连通性
 */
async function probeTarget(url, timeoutMs = 2000) {
  const startTime = Date.now();
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'Accept': '*/*' }
    });
    const latencyMs = Date.now() - startTime;
    return {
      online: true,
      statusCode: res.status,
      latencyMs,
      error: null
    };
  } catch (err) {
    const latencyMs = Date.now() - startTime;
    return {
      online: false,
      statusCode: 0,
      latencyMs,
      error: err.name === 'TimeoutError' ? '请求超时' : '服务未响应或已断开'
    };
  }
}

/**
 * 获取本地特定关键进程（opencode, python, antigravity-tools, node）的资源占用信息
 */
function getProcessResources() {
  return new Promise((resolve) => {
    // 使用 Windows 的 tasklist 命令轻量获取
    exec('tasklist /FO CSV /NH', { timeout: 1500 }, (err, stdout) => {
      if (err || !stdout) {
        return resolve({});
      }

      const memoryMap = {
        opencode: { name: 'OpenCode 进程', count: 0, totalKb: 0, pids: [] },
        python: { name: 'Python 后端进程', count: 0, totalKb: 0, pids: [] },
        'antigravity-tools': { name: 'Antigravity 网关', count: 0, totalKb: 0, pids: [] },
        node: { name: 'Node.js 服务', count: 0, totalKb: 0, pids: [] }
      };

      const lines = stdout.split('\r\n');
      for (const line of lines) {
        if (!line.trim()) continue;
        // 格式通常为: "image_name","PID","Session Name","Session#","Mem Usage"
        const parts = line.split('","').map(s => s.replace(/^"|"$/g, ''));
        if (parts.length < 5) continue;

        const exeName = parts[0].toLowerCase().replace(/\.exe$/, '');
        const pid = parseInt(parts[1], 10);
        // "379,805 K" -> 379805
        const memKb = parseInt(parts[4].replace(/[^\d]/g, ''), 10) || 0;

        for (const key of Object.keys(memoryMap)) {
          if (exeName === key || (key === 'antigravity-tools' && exeName.includes('antigravity'))) {
            memoryMap[key].count += 1;
            memoryMap[key].totalKb += memKb;
            if (memoryMap[key].pids.length < 5) memoryMap[key].pids.push(pid);
          }
        }
      }

      const result = {};
      for (const [k, v] of Object.entries(memoryMap)) {
        if (v.count > 0) {
          result[k] = {
            name: v.name,
            processCount: v.count,
            memoryMB: Number((v.totalKb / 1024).toFixed(1)),
            pids: v.pids
          };
        }
      }
      resolve(result);
    });
  });
}

/**
 * 读取或初始化自定义服务配置
 */
function getCustomServices() {
  try {
    if (fs.existsSync(CUSTOM_SERVICES_FILE)) {
      const data = JSON.parse(fs.readFileSync(CUSTOM_SERVICES_FILE, 'utf8'));
      if (Array.isArray(data)) return data;
    }
  } catch {
    // 忽略异常，使用空列表
  }
  return [];
}

/**
 * 保存自定义服务配置
 */
function saveCustomServices(services) {
  if (!Array.isArray(services)) {
    throw new Error('服务列表格式必须为数组');
  }
  fs.writeFileSync(CUSTOM_SERVICES_FILE, JSON.stringify(services, null, 2), 'utf8');
  return services;
}

/**
 * 获取完整看板数据：实时资源与关联服务状态
 */
async function getDashboardData(projectRoot) {
  // 1. 系统基础资源
  const cpu = getCpuUsagePercent();
  const memory = getMemoryStats();
  const uptime = formatUptime(os.uptime());
  const platform = `${os.type()} ${os.arch()} (${os.release()})`;

  // 2. 检查项目配置以获取 SearXNG 与模型端口
  let searxngUrl = 'http://127.0.0.1:8081/';
  let opencodePort = 4096;
  try {
    const projectConfig = JSON.parse(fs.readFileSync(path.join(projectRoot, 'opencode.json'), 'utf8'));
    if (projectConfig.mcp?.starmap_search?.environment?.SEARXNG_URL) {
      searxngUrl = projectConfig.mcp.starmap_search.environment.SEARXNG_URL;
    }
  } catch {
    // 使用默认
  }

  // 3. 读取用户自定义混元模型探测地址（默认探测 8000、8046 或用户配置）
  const customServices = getCustomServices();

  // 定义核心关联服务列表
  const defaultServices = [
    {
      id: 'opencode-core',
      name: 'OpenCode 服务',
      type: 'engine',
      category: '智能推理',
      port: opencodePort,
      url: `http://127.0.0.1:${opencodePort}/global/health`,
      description: '太玄对话与指令执行底层代理引擎',
      processKey: 'opencode'
    },
    {
      id: 'hunyuan-local',
      name: '本地混元模型服务 (Hunyuan)',
      type: 'model',
      category: '模型推理',
      port: 8000,
      url: 'http://127.0.0.1:8000/v1/models',
      description: '本地部署或统一网关接入的腾讯混元大模型服务端点',
      processKey: 'python'
    },
    {
      id: 'starmap-backend',
      name: '太玄后端 API',
      type: 'backend',
      category: '业务服务',
      port: 8000,
      url: 'http://127.0.0.1:8000/api/health',
      description: 'FastAPI / Python 核心业务逻辑与认证后端',
      processKey: 'python'
    },
    {
      id: 'searxng-search',
      name: 'SearXNG 联网搜索服务',
      type: 'search',
      category: '扩展能力',
      port: 8081,
      url: searxngUrl,
      description: '无追踪隐私搜索与对话网页深度检索工具',
      processKey: 'node'
    },
    {
      id: 'antigravity-gateway',
      name: 'Antigravity 网关代理',
      type: 'gateway',
      category: '模型网关',
      port: 8046,
      url: 'http://127.0.0.1:8046/',
      description: '本地多模型聚合网关与上下文路由服务',
      processKey: 'antigravity-tools'
    },
    {
      id: 'page-studio',
      name: '拾卷服务',
      type: 'tool',
      category: '内置应用',
      port: 43824,
      url: 'http://127.0.0.1:43824/studio-app/health',
      description: '书架、章节抓取与电子书导出（前后端一体）',
      processKey: 'node'
    }
  ];

  // 合并用户自定义服务
  const allServicesToProbe = [
    ...defaultServices,
    ...customServices.map(cs => ({
      id: cs.id || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cs.name,
      type: 'custom',
      category: cs.category || '自定义服务',
      port: cs.port || (cs.url ? (new URL(cs.url).port || 80) : 0),
      url: cs.url,
      description: cs.description || '用户自定义监控服务',
      isCustom: true
    }))
  ];

  // 4. 并发获取服务探针与进程内存
  const [probeResults, procResources] = await Promise.all([
    Promise.all(allServicesToProbe.map(async (s) => {
      const probe = await probeTarget(s.url);
      return {
        ...s,
        status: probe.online ? 'online' : 'offline',
        statusCode: probe.statusCode,
        latencyMs: probe.latencyMs,
        error: probe.error
      };
    })),
    getProcessResources()
  ]);

  // 为每个服务附加对应的进程资源信息
  const enrichedServices = probeResults.map(s => ({
    ...s,
    process: s.processKey ? procResources[s.processKey] || null : null
  }));

  // 统计在线数
  const onlineCount = enrichedServices.filter(s => s.status === 'online').length;
  const totalCount = enrichedServices.length;

  return {
    timestamp: Date.now(),
    system: {
      cpu,
      memory,
      uptime,
      platform,
      hostname: os.hostname()
    },
    summary: {
      totalServices: totalCount,
      onlineServices: onlineCount,
      offlineServices: totalCount - onlineCount,
      serviceHealthRate: Math.round((onlineCount / totalCount) * 100)
    },
    processResources: procResources,
    services: enrichedServices
  };
}

module.exports = {
  getDashboardData,
  getCustomServices,
  saveCustomServices
};
