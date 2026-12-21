'use strict';
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const execFileAsync = promisify(execFile);

// 本地内存与持久化真实缓存 (15分钟)
const cache = require('./cache-store.cjs').manager.content.namespace('ranking');
const CACHE_TTL_MS = 15 * 60 * 1000;

/**
 * 真实 GitHub 涨星与动量探测服务 (100% 真实全网拉取，彻底绝迹任何写死静态假数据)
 */
async function getGithubRanking(params = {}) {
  const {
    tool = 'hybrid',
    period = 'weekly',
    days = 7,
    minVelocity = null,
    maxVelocity = null,
    minStars = 20,
    language = '',
    page = 1,
    perPage = 100,
    limit = 100,
    token = '',
    forceRefresh = false
  } = params;

  const effectivePerPage = perPage || limit || 100;
  const cacheKey = `${tool}:${period}:${days}:${minVelocity}:${maxVelocity}:${minStars}:${language}:${page}:${effectivePerPage}`;
  const now = Date.now();

  // 若不强制刷新且有真实缓存记录，直接返回真实缓存
  if (!forceRefresh && cache.has(cacheKey)) {
    const entry = cache.get(cacheKey);
    if (now - entry.timestamp < CACHE_TTL_MS && entry.data && Array.isArray(entry.data.items) && entry.data.items.length > 0) {
      return {
        ...entry.data,
        cached: true
      };
    }
  }

  // 1. 驱动 Python 双引擎/全景并发拉取核心 (通过 uv run python 执行)
  const backendDir = path.resolve(__dirname, '../../backend');
  const pythonScript = `
import json, sys, io
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
import github_ranking

data = github_ranking.get_github_rankings(
    tool=${JSON.stringify(tool)},
    period=${JSON.stringify(period)},
    days=${parseInt(days, 10)},
    min_velocity=${minVelocity !== null && !isNaN(minVelocity) ? parseFloat(minVelocity) : 'None'},
    max_velocity=${maxVelocity !== null && !isNaN(maxVelocity) ? parseFloat(maxVelocity) : 'None'},
    min_stars=${parseInt(minStars, 10)},
    language=${language ? JSON.stringify(language) : 'None'},
    page=${parseInt(page, 10)},
    per_page=${parseInt(effectivePerPage, 10)},
    token=${token ? JSON.stringify(token) : 'None'},
    force_refresh=${forceRefresh ? 'True' : 'False'}
)
print("___JSON_START___" + json.dumps(data, ensure_ascii=False) + "___JSON_END___")
`;

  let lastError = null;

  try {
    const { stdout } = await execFileAsync('uv', ['run', 'python', '-c', pythonScript], {
      cwd: backendDir,
      timeout: 90000,
      windowsHide: true,
      maxBuffer: 20 * 1024 * 1024,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
    });

    const startTag = '___JSON_START___';
    const endTag = '___JSON_END___';
    const sIdx = stdout.indexOf(startTag);
    const eIdx = stdout.indexOf(endTag);
    if (sIdx !== -1 && eIdx !== -1) {
      const jsonStr = stdout.substring(sIdx + startTag.length, eIdx);
      const parsed = JSON.parse(jsonStr);
      // 成功抓取真实数据，更新真实缓存
      if (parsed && Array.isArray(parsed.items)) {
        cache.set(cacheKey, { timestamp: now, data: parsed });
        return parsed;
      }
    }
  } catch (error) {
    lastError = error;
    console.warn('[GitHub Ranking] Python 真实抓取异常:', error.message);
  }

  // 2. 如果是 github-discover 单引擎模式且 Python 未成功，尝试直接由 Node 执行 CLI
  if (tool === 'github-discover') {
    try {
      const frontendDir = path.resolve(__dirname, '../../frontend');
      const args = ['github-discover', 'trending', '-p', period, '-n', String(effectivePerPage), '--json'];
      if (language) args.push('-l', language);
      if (minStars) args.push('-s', String(minStars));

      const { stdout } = await execFileAsync('npx', args, {
        cwd: frontendDir,
        timeout: 25000,
        windowsHide: true,
        shell: true,
        encoding: 'utf-8'
      });
      const raw = stdout.trim();
      const bIdx = raw.indexOf('[');
      if (bIdx !== -1) {
        const parsedItems = JSON.parse(raw.substring(bIdx));
        const nowMs = Date.now();
        const formatted = parsedItems.map(item => {
          const createdMs = item.created_at ? new Date(item.created_at).getTime() : nowMs;
          const daysActive = Math.max(1, Math.round((nowMs - createdMs) / (1000 * 60 * 60 * 24)));
          const stars = item.stars || 0;
          const velocity = Math.round((stars / daysActive) * 10) / 10;
          return {
            name: item.full_name || item.name,
            url: item.html_url || `https://github.com/${item.name}`,
            description: item.description || '暂无项目描述',
            stars,
            star_velocity_per_day: velocity,
            language: item.language || '未知',
            topics: item.topics || [],
            created_at: item.created_at,
            days_active: daysActive,
            score: velocity,
            source_tool: 'github-discover'
          };
        });

        const res = {
          tool,
          page: 1,
          per_page: formatted.length,
          total: formatted.length,
          total_pages: 1,
          has_next: false,
          has_prev: false,
          cached: false,
          is_fallback: false,
          updated_at: new Date().toISOString(),
          items: formatted
        };
        cache.set(cacheKey, { timestamp: now, data: res });
        return res;
      }
    } catch (npxErr) {
      console.warn('[GitHub Ranking] Node npx 调用未成功:', npxErr.message);
    }
  }

  // 3. 绝不使用任何静态写死假数据！
  // 若发生网络异常，优先回退到之前成功保存的真实历史缓存；若完全无缓存，如实返回空结果与报错提示
  if (cache.has(cacheKey)) {
    const fallbackEntry = cache.get(cacheKey);
    if (fallbackEntry && fallbackEntry.data && Array.isArray(fallbackEntry.data.items)) {
      console.info('[GitHub Ranking] 实时网络波动，安全恢复真实历史抓取缓存');
      return {
        ...fallbackEntry.data,
        cached: true,
        is_stale_cache: true
      };
    }
  }

  // 无任何真实缓存时，真实返回空列表与异常信息，绝不伪造
  return {
    tool,
    page,
    per_page: effectivePerPage,
    total: 0,
    total_pages: 0,
    has_next: false,
    has_prev: false,
    cached: false,
    is_fallback: false,
    updated_at: new Date().toISOString(),
    items: [],
    error: lastError ? `全网实时抓取异常: ${lastError.message}` : '未抓取到有效开源项目，请检查网络或配置 Token 后重试'
  };
}

/**
 * GitHub 涨星排行榜 V2（支持 X 日内发布定向抓取、多周期平均涨星与快照分页）
 */
async function getGithubRankingsV2(params = {}) {
  const {
    period = '7d',
    sort = 'avg_daily_stars',
    page = 1,
    pageSize = 100,
    snapshotId = '',
    language = '',
    minStars = 20,
    publishedWithinDays = 0,
    calendarDay = false,
    forceRefresh = false,
    token = '',
  } = params;

  const backendDir = path.resolve(__dirname, '../../backend');
  const pythonScript = `
import json, sys
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
from database import SessionLocal
import github_ranking_v2

db = SessionLocal()
try:
    data = github_ranking_v2.query_ranking_snapshot(
        db=db,
        period=${JSON.stringify(String(period || '7d'))},
        sort_by=${JSON.stringify(String(sort || 'avg_daily_stars'))},
        page=${Math.max(1, parseInt(page, 10) || 1)},
        page_size=${Math.max(1, Math.min(500, parseInt(pageSize, 10) || 100))},
        snapshot_id=${snapshotId ? JSON.stringify(String(snapshotId)) : 'None'},
        language=${language ? JSON.stringify(String(language)) : 'None'},
        min_stars=${Number.isFinite(Number(minStars)) ? parseInt(minStars, 10) : 'None'},
        calendar_day=${calendarDay ? 'True' : 'False'},
        published_within_days=${Number(publishedWithinDays) > 0 ? parseInt(publishedWithinDays, 10) : 'None'},
        force_refresh=${forceRefresh ? 'True' : 'False'},
        token=${token ? JSON.stringify(String(token)) : 'None'},
    )
    print("___JSON_START___" + json.dumps(data, ensure_ascii=False) + "___JSON_END___")
finally:
    db.close()
`;

  try {
    const { stdout } = await execFileAsync('uv', ['run', 'python', '-c', pythonScript], {
      cwd: backendDir,
      timeout: 90000,
      windowsHide: true,
      maxBuffer: 20 * 1024 * 1024,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
    });

    const startTag = '___JSON_START___';
    const endTag = '___JSON_END___';
    const sIdx = stdout.indexOf(startTag);
    const eIdx = stdout.indexOf(endTag);
    if (sIdx !== -1 && eIdx !== -1) {
      const jsonStr = stdout.substring(sIdx + startTag.length, eIdx);
      const parsed = JSON.parse(jsonStr);
      if (parsed && Array.isArray(parsed.items)) {
        return parsed;
      }
    }
  } catch (error) {
    console.warn('[GitHub Ranking V2] Python 抓取异常，回退 V1:', error.message);
  }

  const parsedDays = Math.max(1, parseInt(String(period || '7d').replace(/[^\d]/g, '') || '7', 10));
  const periodMap = parsedDays <= 1 ? 'daily' : parsedDays <= 7 ? 'weekly' : 'monthly';
  return getGithubRanking({
    tool: 'hybrid',
    period: periodMap,
    days: parsedDays,
    minStars: Number.isFinite(Number(minStars)) ? parseInt(minStars, 10) : 20,
    language,
    page: Math.max(1, parseInt(page, 10) || 1),
    perPage: Math.max(1, parseInt(pageSize, 10) || 100),
    limit: Math.max(1, parseInt(pageSize, 10) || 100),
    token,
    forceRefresh,
  });
}

module.exports = { getGithubRanking, getGithubRankingsV2 };
