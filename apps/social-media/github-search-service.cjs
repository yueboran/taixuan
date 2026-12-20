'use strict';

function invalid(message) { return Object.assign(new Error(message), {status: 400}); }
function integer(value, fallback, min, max, label) {
  if (value === undefined || value === '') return fallback;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) throw invalid(`${label}超出有效范围`);
  return number;
}
function buildSearch(input = {}) {
  const keyword = String(input.keyword || '').trim();
  const terms = keyword ? [keyword] : [];
  const scope = input.scope || '';
  if (!['', 'name', 'name,description', 'name,description,readme'].includes(scope)) throw invalid('搜索范围无效');
  if (scope && keyword) terms.push(`in:${scope}`);
  const language = String(input.language || '').trim();
  if (language) terms.push(`language:${JSON.stringify(language)}`);
  const owner = String(input.owner || '').trim();
  if (owner) {
    if (!/^[a-zA-Z0-9-]+$/.test(owner)) throw invalid('作者 / 组织只能包含字母、数字和连字符');
    terms.push(`user:${owner}`);
  }
  const minStars = integer(input.minStars, null, 0, Number.MAX_SAFE_INTEGER, '最低星数');
  const maxStars = integer(input.maxStars, null, 0, Number.MAX_SAFE_INTEGER, '最高星数');
  if (minStars !== null && maxStars !== null && minStars > maxStars) throw invalid('最低星数不能大于最高星数');
  if (minStars !== null || maxStars !== null) terms.push(`stars:${minStars !== null && maxStars !== null ? `${minStars}..${maxStars}` : minStars !== null ? `>=${minStars}` : `<=${maxStars}`}`);
  for (const [key, qualifier] of [['createdAfter', 'created'], ['pushedAfter', 'pushed']]) {
    if (input[key]) {
      const date = String(input[key]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) throw invalid('日期格式无效');
      terms.push(`${qualifier}:>=${date}`);
    }
  }
  if (!['', 'true', 'false'].includes(input.archived || '')) throw invalid('归档筛选无效');
  if (input.archived) terms.push(`archived:${input.archived}`);
  if (!['', 'true', 'only'].includes(input.fork || '')) throw invalid('Fork 筛选无效');
  if (input.fork) terms.push(`fork:${input.fork}`);
  if (!terms.length) throw invalid('请输入关键词或至少一个搜索条件');
  const sort = input.sort || 'relevance';
  if (!['relevance', 'stars'].includes(sort)) throw invalid('排序方式无效');
  const per_page = integer(input.perPage, 30, 1, 100, '每页数量');
  const page = integer(input.page, 1, 1, Math.ceil(1000 / per_page), '页码');
  return {q: terms.join(' '), page, per_page, ...(sort === 'stars' ? {sort: 'stars', order: 'desc'} : {})};
}

async function searchGithubRepositories(input = {}, options = {}) {
  const params = buildSearch(input);
  const {Octokit} = await import('@octokit/rest');
  const client = new Octokit({
    auth: options.token || undefined,
    userAgent: 'starmap-github-search',
    request: {timeout: 20000, ...(options.fetch ? {fetch: options.fetch} : {})},
    log: {debug() {}, info() {}, warn() {}, error() {}},
  });
  try {
    const {data} = await client.rest.search.repos(params);
    const accessibleTotal = Math.min(data.total_count, 1000);
    return {
      query: params.q, total: data.total_count, incomplete: Boolean(data.incomplete_results),
      page: params.page, perPage: params.per_page, totalPages: Math.ceil(accessibleTotal / params.per_page),
      items: data.items.slice(0, Math.max(0, 1000 - (params.page - 1) * params.per_page)).map(repo => ({
        name: repo.full_name, url: repo.html_url, description: repo.description || '',
        stars: repo.stargazers_count, star_velocity_per_day: 0,
        language: repo.language || '', topics: repo.topics || [], created_at: repo.created_at,
        days_active: Math.max(0, Math.floor((Date.now() - Date.parse(repo.created_at)) / 86400000)),
        source_tool: 'octokit',
      })),
    };
  } catch (error) {
    const headers = error.response?.headers || {};
    const limited = error.status === 429 || (error.status === 403 && (headers['x-ratelimit-remaining'] === '0' || headers['retry-after'] || /rate limit/i.test(error.message)));
    const message = limited ? 'GitHub 搜索请求过于频繁，请稍后重试；配置 Token 可提高额度。'
      : error.status === 401 ? 'GitHub Token 无效或已过期，请重新配置。'
      : error.status === 422 ? 'GitHub 无法识别搜索条件，请检查搜索语法、账号或组织名称。'
      : error.status === 403 ? 'GitHub 拒绝此次搜索，请检查 Token 权限或稍后重试。'
      : '连接 GitHub 搜索失败，请检查网络后重试。';
    throw Object.assign(new Error(message), {status: limited ? 429 : [401, 403, 422].includes(error.status) ? error.status : 502});
  }
}

module.exports = {buildSearch, searchGithubRepositories};
