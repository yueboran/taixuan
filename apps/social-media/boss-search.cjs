'use strict';
const options = require('../../frontend/src/data/bossFilters.json');
function bossSearchURL(rules = {}) {
  const url = new URL('https://www.zhipin.com/web/geek/jobs');
  const keyword = String(rules.keyword || '').trim();
  if (keyword.length > 100) throw Error('搜索词最多 100 个字符');
  url.searchParams.set('query', keyword);
  for (const key of ['city', 'position', 'industry', 'scale', 'stage']) {
    const value = String(rules[key] || '');
    if (value && !options[key].some(item => item.code === value)) throw Error('无效的筛选编码 ' + key);
    if (value || key === 'city') url.searchParams.set(key, value || '100010000');
  }
  return url.href;
}
module.exports = {bossSearchURL};
