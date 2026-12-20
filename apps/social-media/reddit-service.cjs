'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const DEFAULT_COMMUNITIES = [
  { id: 'coolgithubprojects', name: 'r/coolgithubprojects', title: '发现新颖 GitHub 开源项目', desc: '汇聚全球极客最新公开、有趣实用的 GitHub 奇妙项目与开源工具库', icon: 'Github' },
  { id: 'SideProject', name: 'r/SideProject', title: '发现个人开发者新发布的产品', desc: '独立黑客与开发者个人副业创新产品展示、MVP 验证、增长复盘与首批用户发现', icon: 'Package' },
  { id: 'LocalLLaMA', name: 'r/LocalLLaMA', title: '跟踪最新开源 AI 模型及工具', desc: '开源模型、本地推理量化 (GGUF/AWQ/EXL2)、vLLM、Ollama 与消费级硬件部署调优讨论', icon: 'Cpu' },
  { id: 'selfhosted', name: 'r/selfhosted', title: '发现可部署、可改造的开源软件', desc: '私有化自建服务、NAS 智能中枢、Docker/K8s 容器编排与开源私有云替代方案', icon: 'Server' },
  { id: 'arduino', name: 'r/arduino', title: '观察电子创客的新作品', desc: '单片机控制、嵌入式传感器交互、机器人原型设计与物理世界创客灵感', icon: 'Cpu' },
  { id: 'esp32', name: 'r/esp32', title: '发现低成本智能硬件项目', desc: '乐鑫 ESP32/ESP32-S3/C3 边缘计算、Wi-Fi/蓝牙物联网、微型摄像头与低功耗硬件制作', icon: 'Radio' },
  { id: 'InternetIsBeautiful', name: 'r/InternetIsBeautiful', title: '寻找创新网页产品与交互设计', desc: '全球最具创意、绝美视觉、新奇互动体验与极简 Web 应用发现殿堂', icon: 'Globe' },
  { id: 'singularity', name: 'r/singularity', title: '关注 AI 突破和前沿科技信息', desc: '前沿通用人工智能 (AGI)、超级计算、类人具身智能与技术奇点加速事件追踪', icon: 'Sparkles' },
];


function normalizePost(d, subName, sourceUrl) {
  if (!d || !/^[a-z0-9]+$/i.test(d.id || '') || !d.title || String(d.subreddit).toLowerCase() !== subName.toLowerCase()) return null;
  let url; try { url = new URL(d.permalink, 'https://www.reddit.com'); } catch { return null; }
  if (url.hostname !== 'www.reddit.com' || !url.pathname.includes('/comments/' + d.id + '/')) return null;
  if (!Number.isFinite(d.created_utc) || !Number.isFinite(d.score) || !Number.isFinite(d.num_comments)) return null;
  return {
    id: 'rd-' + d.id, subreddit: d.subreddit, title: d.title, author: 'u/' + (d.author || '[deleted]'), url: url.href,
    upvotes: d.score, commentsCount: d.num_comments, createdUtc: d.created_utc * 1000,
    dateRaw: new Date(d.created_utc * 1000).toLocaleString('zh-CN'), category: d.link_flair_text || '',
    tags: [d.subreddit, d.link_flair_text].filter(Boolean), status: 'pending', instructions: '',
    content: d.selftext || '', externalUrl: d.url || '',
    images: d.preview?.images?.[0]?.source?.url ? [d.preview.images[0].source.url.replace(/&amp;/g, '&')] : [],
    topComments: [], source: 'reddit-json', sourceUrl, fetchedAt: new Date().toISOString(),
  };
}
async function browserListing(context, url) {
  const page = await context.newPage();
  try {
    // The JSON endpoint can be denied while the normal, authenticated website
    // remains readable. Parse the site's own stable data attributes, never infer
    // counts or timestamps from generated text.
    const target=new URL(url);
    target.hostname='old.reddit.com';target.pathname=target.pathname.replace(/\.json$/, '/');
    target.searchParams.delete('raw_json');target.searchParams.delete('limit');
    const response=await page.goto(target.href,{waitUntil:'domcontentloaded',timeout:25000});
    if(!response?.ok())throw Error('Reddit 社区网页返回 HTTP '+response?.status());
    await page.waitForSelector('.thing[data-fullname], .error, .infobar', {timeout:8000}).catch(()=>{});
    const result=await page.evaluate(()=>{
      const posts=[...document.querySelectorAll('.thing[data-fullname]')].filter(el=>el.dataset.promoted!=='true').map(el=>({kind:'t3',data:{
        id:el.dataset.fullname?.replace(/^t3_/,''),subreddit:el.dataset.subreddit,
        title:el.querySelector('a.title')?.textContent.trim(),author:el.dataset.author,
        permalink:el.dataset.permalink,score:el.hasAttribute('data-score')?Number(el.dataset.score):null,
        num_comments:el.hasAttribute('data-comments-count')?Number(el.dataset.commentsCount):null,
        created_utc:el.hasAttribute('data-timestamp')?Number(el.dataset.timestamp)/1000:null,
        selftext:el.querySelector('.usertext-body .md')?.innerText.trim()||'',url:el.dataset.url,
        link_flair_text:el.querySelector('.linkflairlabel')?.textContent.trim()||'',
      }}));
      const next=document.querySelector('.next-button a')?.href;
      return {kind:'Listing',data:{children:posts,after:next?new URL(next).searchParams.get('after'):null},source:'reddit-html',sourceUrl:location.href};
    });
    if(!result.data.children.length && !await page.locator('.sitetable .noresults').count())throw Error('社区网页没有可读取的帖子，请检查登录、社区权限或页面验证');
    return result;
  } finally {await page.close();}
}
class RedditService {
  constructor(dataDir, options = {}) {
    this.dataDir = dataDir || path.join(__dirname, 'data');
    this.dataFile = path.join(this.dataDir, 'reddit-workbench-data.json');
    this.memoryData = null;
    this.fetch = options.fetch || globalThis.fetch;
    this.initializing = null;
  }
  init() { return this.initializing ||= this.initialize(); }
  async initialize() {
    await fs.mkdir(this.dataDir, {recursive: true});
    let saved;
    try { saved = JSON.parse(await fs.readFile(this.dataFile, 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    this.memoryData = saved || {communities: DEFAULT_COMMUNITIES.map(c => ({...c})), postsByCommunity: {}};
    this.memoryData.postsByCommunity ||= {};
    // Legacy records have no verifiable acquisition provenance. Preserve a full
    // backup (including reviews), but never present them as real collected posts.
    let removed = 0;
    for (const [sub, posts] of Object.entries(this.memoryData.postsByCommunity)) {
      const verified = posts.filter(p => ['reddit-json','reddit-html'].includes(p.source) && p.sourceUrl && p.fetchedAt && /^rd-[a-z0-9]+$/i.test(p.id));
      removed += posts.length - verified.length;
    }
    if (removed) {
      const backup = path.join(this.dataDir, 'reddit-unverified-backup-' + Date.now() + '.json');
      await fs.writeFile(backup, JSON.stringify(this.memoryData, null, 2), {flag: 'wx'});
      for (const [sub, posts] of Object.entries(this.memoryData.postsByCommunity)) this.memoryData.postsByCommunity[sub] = posts.filter(p => ['reddit-json','reddit-html'].includes(p.source) && p.sourceUrl && p.fetchedAt && /^rd-[a-z0-9]+$/i.test(p.id));
      this.memoryData.migration = {removed, backup: path.basename(backup)};
    }
    this.memoryData.stats = undefined;
    await this.save();
  }
  async save() {
    await fs.writeFile(this.dataFile, JSON.stringify(this.memoryData, null, 2), 'utf8');
  }
  getCommunities() { return this.memoryData?.communities || DEFAULT_COMMUNITIES; }
  async addCommunity(community) {
    await this.init();
    const id = String(community.id || '').replace(/^r\//, '');
    if (!/^[a-z0-9_]{2,21}$/i.test(id)) throw Error('社区名称无效');
    const existing = this.getCommunities().find(c => c.id.toLowerCase() === id.toLowerCase());
    if (existing) return existing;
    const item = {id, name: 'r/' + id, title: community.title || 'r/' + id, desc: community.desc || '', icon: 'Hash', custom: true};
    this.memoryData.communities.push(item); await this.save(); return item;
  }
  getPosts(communityId, filter = 'all') {
    const list = this.memoryData?.postsByCommunity[communityId] || [];
    return filter === 'all' ? list : list.filter(p => p.status === filter);
  }
  async reviewPost(communityId, postId, status, instructions) {
    await this.init();
    if (!['pending', 'approved', 'favorited', 'ignored'].includes(status)) throw Error('审批状态无效');
    const post = this.getPosts(communityId).find(p => p.id === postId);
    if (!post) throw Error('未找到对应帖子');
    post.status = status; if (instructions !== undefined) post.instructions = instructions;
    post.reviewedAt = new Date().toISOString(); await this.save(); return post;
  }
  async fetchCommunityPosts(communityId, options = {}, redditBrowser = null) {
    await this.init();
    const subName = this.getCommunities().find(c => c.id.toLowerCase() === String(communityId).toLowerCase())?.id || String(communityId);
    if (!/^[a-z0-9_]{2,21}$/i.test(subName)) throw Error('社区名称无效');
    const sort = options.sort || 'hot';
    if (!['hot','new','top','rising'].includes(sort)) throw Error('排序方式无效');
    const limit = Math.min(100, Math.max(1, Number(options.limit) || 10));
    const minUpvotes = Math.max(0, Number(options.minUpvotes) || 0), minComments = Math.max(0, Number(options.minComments) || 0);
    const currentList = this.memoryData.postsByCommunity[subName] ||= [];
    const collected = new Map(); let after = '', failure = '', sourceUrl = '';
    let context, useWebsite = false;
    if (redditBrowser) { try { context = await redditBrowser.ready({minimized: true, forAuth: false}); } catch (e) { failure = '阅读浏览器不可用：' + e.message; } }
    try {
      for (let page = 0; page < 5 && collected.size < limit; page++) {
        sourceUrl = 'https://www.reddit.com/r/' + encodeURIComponent(subName) + '/' + sort + '.json?raw_json=1&limit=100' + (after ? '&after=' + encodeURIComponent(after) : '');
        let data, browserError;
        if(context && useWebsite) data=await browserListing(context,sourceUrl);
        if (context && !data) {
          try {
            const response = await context.request.get(sourceUrl, {timeout: 15000, headers: {Accept: 'application/json'}});
            if (!response.ok()) throw Error('HTTP ' + response.status());
            data = await response.json();
          } catch (e) {
            browserError = e.message;
            try { data = await browserListing(context, sourceUrl); useWebsite = true; }
            catch (navigationError) {browserError += '；' + navigationError.message;}
          }
        }
        if (!data) {
          try {
            const response = await this.fetch(sourceUrl, {headers: {'User-Agent': 'StarmapLocalReader/1.0', Accept: 'application/json'}, signal: AbortSignal.timeout(10000)});
            if (!response.ok) throw Error('HTTP ' + response.status);
            data = await response.json();
          } catch (e) { throw Error((browserError ? '浏览器请求：' + browserError + '；' : '') + '直连请求：' + e.message); }
        }
        if (data?.kind !== 'Listing' || !Array.isArray(data?.data?.children)) throw Error('Reddit 未返回帖子列表，可能需要登录或完成验证');
        for (const child of data.data.children) {
          if (child.kind !== 't3') continue;
          const post = normalizePost(child.data, subName, sourceUrl);
          if(post && data.source==='reddit-html'){post.source='reddit-html';post.sourceUrl=data.sourceUrl;}
          if (post && post.upvotes >= minUpvotes && post.commentsCount >= minComments && collected.size < limit) collected.set(post.id, post);
        }
        const next = data.data.after;
        if (!next || next === after) break;
        after = next;
      }
    } catch (e) { failure = e.message;
      return {success: false, subreddit: subName, fetchedCount: 0, newAddedCount: 0, isLiveNetwork: false,
        error: 'Reddit 真实抓取失败：' + failure + '。请检查代理、登录或站点验证；未生成替代数据。', posts: currentList};
    }
    let added = 0;
    for (const post of collected.values()) {
      const index = currentList.findIndex(p => p.id === post.id);
      if (index < 0) {currentList.push(post); added++;}
      else {const previous = currentList[index]; currentList[index] = {...post, status: previous.status, instructions: previous.instructions, reviewedAt: previous.reviewedAt};}
    }
    await this.save();
    return {success: true, subreddit: subName, fetchedCount: collected.size, newAddedCount: added, isLiveNetwork: true,
      message: '真实采集到 ' + collected.size + ' 篇符合门槛的帖子（新增 ' + added + ' 篇）。', posts: currentList};
  }
}
module.exports = {RedditService, DEFAULT_COMMUNITIES, normalizePost};
