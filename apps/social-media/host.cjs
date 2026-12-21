'use strict';
/**
 * 自媒体工作台与全媒星发后台代理服务中间件
 * 支持小红书浏览器持久会话代理、Laya自动化点击发布、GitHub与模型加速服务
 */

const path = require('node:path');
const fs = require('node:fs/promises');
const { SocialBrowser, AI_AGENT_CONFIGS } = require('./browser.cjs');
const { services } = require('./services.cjs');
const { getGithubRanking, getGithubRankingsV2 } = require('./github-ranking-service.cjs');
const { getBrowserRepoDetail } = require('./github-browser-detail.cjs');
const { handleTranslation } = require('./translation-fallback.cjs');
const publisher = require('./publisher.cjs');
const analytics = require('./analytics.cjs');
const siteNavService = require('./site-nav-service.cjs');

// AI 代理矩阵专属持久化浏览器池 (ChatGPT, Gemini, Claude, Grok, 通义千问, DeepSeek, Kimi, 豆包)
const aiBrowsersKey = Symbol.for('starmap.ai-agent-browsers');
const aiBrowsers = globalThis[aiBrowsersKey] || (globalThis[aiBrowsersKey] = new Map());
function getAiAgentBrowser(rawId) {
  const agentKey = rawId.startsWith('ai-') ? rawId : `ai-${rawId}`;
  if (!aiBrowsers.has(agentKey)) {
    const inst = new SocialBrowser(process.env.SOCIAL_DATA_DIR, { minimized: false });
    inst.platform = agentKey;
    aiBrowsers.set(agentKey, inst);
  }
  const browser = aiBrowsers.get(agentKey);
  Object.setPrototypeOf(browser, SocialBrowser.prototype);
  return browser;
}

// 在 Vite 配置热重载时保持同一个浏览器实例 (万象归枢规范：默认全平台静默最小化执行，授权登录时恢复窗口)
const key = Symbol.for('starmap.social-browser');
const browser = globalThis[key] || (globalThis[key] = new SocialBrowser(process.env.SOCIAL_DATA_DIR, { minimized: false }));
Object.setPrototypeOf(browser, SocialBrowser.prototype);
browser.options = { ...browser.options, minimized: false };

const githubKey = Symbol.for('starmap.github-browser');
const github = globalThis[githubKey] || (globalThis[githubKey] = new SocialBrowser(process.env.SOCIAL_DATA_DIR, { minimized: true }));
Object.setPrototypeOf(github, SocialBrowser.prototype);
github.platform = 'github';
github.options = { ...github.options, minimized: true };

const alibabaKey = Symbol.for('starmap.alibaba-browser');
const alibaba = globalThis[alibabaKey] || (globalThis[alibabaKey] = new SocialBrowser(process.env.SOCIAL_DATA_DIR, { minimized: true }));
Object.setPrototypeOf(alibaba, SocialBrowser.prototype);
alibaba.platform = '1688';
alibaba.options = { ...alibaba.options, minimized: true };

const xianyuKey = Symbol.for('starmap.xianyu-browser');
const xianyu = globalThis[xianyuKey] || (globalThis[xianyuKey] = new SocialBrowser(process.env.SOCIAL_DATA_DIR, { minimized: true }));
Object.setPrototypeOf(xianyu, SocialBrowser.prototype);
xianyu.platform = 'xianyu';
xianyu.options = { ...xianyu.options, minimized: true };

const twitterKey = Symbol.for('starmap.twitter-browser');
const twitter = globalThis[twitterKey] || (globalThis[twitterKey] = new SocialBrowser(process.env.SOCIAL_DATA_DIR, { minimized: true }));
Object.setPrototypeOf(twitter, SocialBrowser.prototype);
twitter.platform = 'x';
twitter.options = { ...twitter.options, minimized: true };
const { getTwitterService } = require('./twitter-service.cjs');
const twitterService = getTwitterService(process.env.SOCIAL_DATA_DIR, twitter);

const { RedditService } = require('./reddit-service.cjs');
const redditKey = Symbol.for('starmap.reddit-service');
const redditService = new RedditService(process.env.SOCIAL_DATA_DIR || path.join(__dirname, 'data'));
globalThis[redditKey] = redditService;
const redditReady = redditService.init();
redditReady.catch(error => console.error('[Reddit] 初始化失败:', error.message));

const redditBrowserKey = Symbol.for('starmap.reddit-browser');
const redditBrowser = globalThis[redditBrowserKey] || (globalThis[redditBrowserKey] = new SocialBrowser(process.env.SOCIAL_DATA_DIR, { minimized: true }));
Object.setPrototypeOf(redditBrowser, SocialBrowser.prototype);
redditBrowser.platform = 'reddit';
redditBrowser.options = { ...redditBrowser.options, minimized: true };

const bossKey = Symbol.for('starmap.boss-browser');
const boss = globalThis[bossKey] || (globalThis[bossKey] = new SocialBrowser(process.env.SOCIAL_DATA_DIR, { minimized: true }));
Object.setPrototypeOf(boss, SocialBrowser.prototype);
boss.platform = 'boss';
boss.options = { ...boss.options, minimized: true };
const { bossPool } = require('./boss-collector.cjs');

const wechatKey = Symbol.for('starmap.wechat-browser');
const wechat = globalThis[wechatKey] || (globalThis[wechatKey] = new SocialBrowser(process.env.SOCIAL_DATA_DIR, { minimized: true }));
Object.setPrototypeOf(wechat, SocialBrowser.prototype);
wechat.platform = 'wechat';
wechat.options = { ...wechat.options, minimized: true };
const { WechatService } = require('./wechat-service.cjs');
const wechatServiceKey = Symbol.for('starmap.wechat-service');
const wechatService = globalThis[wechatServiceKey] || (globalThis[wechatServiceKey] = new WechatService(process.env.SOCIAL_DATA_DIR, wechat));
wechatService.browser = wechat;
const wechatReady = wechatService.init();
wechatReady.catch((error) => console.error('[WeChat] 初始化失败:', error.message));

const { SocialAgent } = require('./agent.cjs');
const agentKey = Symbol.for('starmap.social-agent');
const agent = globalThis[agentKey] || (globalThis[agentKey] = new SocialAgent(browser));
const {AutoReviewer}=require('./auto-review.cjs');
const reviewKey=Symbol.for('starmap.social-auto-review');
const autoReviewer=globalThis[reviewKey]||(globalThis[reviewKey]=new AutoReviewer(agent.pool));
Object.setPrototypeOf(autoReviewer,AutoReviewer.prototype);
autoReviewer.ensure=async()=>{};
if(autoReviewer.timer){clearInterval(autoReviewer.timer);autoReviewer.timer=null;}
let publishing = false;
let analyticsInFlight = null;
Object.setPrototypeOf(agent, SocialAgent.prototype);
delete agent.choose;
Object.setPrototypeOf(agent.pool, require('./pool.cjs').Pool.prototype);
agent.ready = Promise.resolve(agent.ready).then(() => agent.pool.repairIncomplete());
agent.ready.catch(() => {});

async function body(req) {
  const chunks = [];
  let size = 0;
  for await (const part of req) {
    const chunk = Buffer.isBuffer(part) ? part : Buffer.from(part);
    chunks.push(chunk);
    size += chunk.length;
    const limit = req.url?.includes('/publish/xiaohongshu/') ? 43 * 1024 * 1024 : /\/(github\/(cache\/entry|favorite)|site-nav\/sites)/.test(req.url||'') ? 8*1024*1024 : 640000;
    if (size > limit) throw Error('请求内容过大');
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function middleware(req, res, next) {
  const route = req.url?.split('?')[0];
  if (!route?.startsWith('/social-app/')) return next();

  const send = (code, data) => {
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify(data));
  };

  const host = req.headers.host || '';
  const imageMatch=route.match(/^\/social-app\/images\/([a-f0-9]{24})\/(\d+)$/);
  if(imageMatch && req.method==='GET' && /^(localhost|127\.0\.0\.1):\d+$/.test(host)){
    const fs=require('node:fs/promises'),path=require('node:path');
    const base=path.join(browser.root,'审批图片',imageMatch[1],imageMatch[2]);
    Promise.all([fs.readFile(base+'.img'),fs.readFile(base+'.type','utf8')]).then(([data,type])=>{res.writeHead(200,{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age=3600'});res.end(data);}).catch(()=>{res.writeHead(404);res.end();});
    return;
  }
  if (
    !/^(localhost|127\.0\.0\.1):\d+$/.test(host) ||
    req.headers['x-social-request'] !== '1' ||
    (req.headers.origin && req.headers.origin !== 'http://' + host)
  ) {
    return send(403, { error: '仅允许本机工作台访问。' });
  }

  const analyticsOperation = route === '/social-app/api/analytics/xiaohongshu' && req.method === 'GET';
  if (analyticsOperation) {
    if ((publishing && !analyticsInFlight) || agent.work || agent.starting) return send(409, {error:'浏览器正在执行任务，请稍后刷新数据'});
    if (!analyticsInFlight) {
      publishing = true;
      analyticsInFlight = analytics.collect(browser).finally(() => { analyticsInFlight = null; publishing = false; });
    }
    analyticsInFlight.then(data => send(200, data)).catch(error => send(400, {error:error.message}));
    return;
  }
  const publishOperation = (route.startsWith('/social-app/api/publish/xiaohongshu/')||route.startsWith('/social-app/api/browser/network')) && req.method === 'POST';
  if (publishOperation && (publishing || agent.work || agent.starting)) return send(409, {error: '浏览器正在执行任务，请稍后重试'});
  if (publishOperation) publishing = true;
  (async () => {
    if(route==='/social-app/api/browser/network'&&req.method==='GET')return send(200,await require('./browser-network.cjs').load(browser.root));
    if(route==='/social-app/api/browser/network/test'&&req.method==='POST')return send(200,await require('./browser-network.cjs').testConnection(await body(req)));
    if(route==='/social-app/api/browser/network'&&req.method==='POST'){
      const input=await body(req),network=require('./browser-network.cjs');network.validate(input);
      if(browser.opening)throw Error('浏览器正在打开，请稍后保存网络设置');
      await browser.close();const settings=await network.save(browser.root,input);
      return send(200,{...settings,message:'网络设置已保存，独立浏览器已关闭。再次授权登录或开始采集时按新配置启动；原有登录会话保留。'});
    }
    if (route === '/social-app/api/publish/xiaohongshu/state' && req.method === 'GET') {
      return send(200, await publisher.inspectPublishState(browser));
    }
    // ==================== Laya 服务状态检测 ====================
    if (route === '/social-app/api/laya/status' && req.method === 'GET') {
      const layaHealth = await publisher.checkLayaHealth();
      return send(200, layaHealth);
    }

    // ==================== 小红书自动化代理发布与编辑 ====================
    // 1. 引导小红书浏览器并导航至发布页面
    if (route === '/social-app/api/publish/xiaohongshu/navigate' && req.method === 'POST') {
      const input = await body(req);
      const page = await publisher.ensurePublishPage(browser, {newDraft: input.newDraft === true});
      return send(200, {
        ok: true,
        url: page.url(),
        message: '小红书发布页面已就绪并置前显示',
      });
    }

    // 2. 将文案与标签自动填入小红书编辑区
    if (route === '/social-app/api/publish/xiaohongshu/fill' && req.method === 'POST') {
      const input = await body(req);
      publisher.validateDraft(input);
      const page = await publisher.ensurePublishPage(browser);
      const result = await publisher.fillPublishContent(page, {
        title: input.title || '',
        content: input.content || '',
        tags: input.tags || '',
        images: input.images,
      });
      return send(200, result);
    }

    // 3. 使用 Laya 决策模型智能定位并点击「发布」按钮
    if (route === '/social-app/api/publish/xiaohongshu/click-publish' && req.method === 'POST') {
      const input = await body(req);
      if (input.confirmPublish !== true || typeof input.token !== 'string') return send(400, {error: '需要草稿凭证和明确的最终发布确认'});
      const page = await publisher.ensurePublishPage(browser);
      const result = await publisher.layaClickPublishButton(page, input);
      return send(200, result);
    }

    // 4. 一键自动化完整代理发布链路
    if (route === '/social-app/api/publish/xiaohongshu/dispatch' && req.method === 'POST') {
      const input = await body(req);
      if (input.autoClickPublish !== false) return send(400, {error: '请分步准备草稿并确认发布；禁止自动跳过确认'});
      publisher.validateDraft(input);
      // 第一步：确保浏览器已进入发布页面
      const page = await publisher.ensurePublishPage(browser);
      // 第二步：自动填充标题与正文
      const fillResult = await publisher.fillPublishContent(page, {
        title: input.title || '',
        content: input.content || '',
        tags: input.tags || '',
        images: input.images,
      });
      return send(200, {
        ok: true,
        fillResult,
        clickResult: null,
        timestamp: new Date().toISOString(),
        message: '草稿已准备，尚未发布',
      });
    }

    // ==================== 现有的基础服务路由 ====================
    if (route === '/social-app/api/github/state' && req.method === 'GET') return send(200, await github.state());
    if (route === '/social-app/api/github/open' && req.method === 'POST') {
      const input = await body(req);
      return send(200, await github.open(input?.url));
    }

    // 1688 独立浏览器代理路由
    if (route === '/social-app/api/1688/state' && req.method === 'GET') return send(200, await alibaba.state());
    if (route === '/social-app/api/1688/open' && req.method === 'POST') return send(200, await alibaba.open());

    // 闲鱼 独立浏览器代理路由
    if (route === '/social-app/api/xianyu/state' && req.method === 'GET') return send(200, await xianyu.state());
    if (route === '/social-app/api/xianyu/open' && req.method === 'POST') return send(200, await xianyu.open());

    // X (Twitter) 独立浏览器代理路由与情报数据流
    if (route === '/social-app/api/x/state' && req.method === 'GET') return send(200, await twitter.state());
    if (route === '/social-app/api/x/open' && req.method === 'POST') {
      const input = await body(req);
      return send(200, await twitter.open(input?.url));
    }
    if (route === '/social-app/api/x/tweets' && req.method === 'GET') {
      const urlObj = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
      const status = urlObj.searchParams.get('status') || 'all';
      const keyword = urlObj.searchParams.get('keyword') || '';
      return send(200, { tweets: await twitterService.getTweets({ status, keyword }) });
    }
    if (route === '/social-app/api/x/workflow' && req.method === 'GET') {
      return send(200, twitterService.getWorkflowState());
    }
    if (route === '/social-app/api/x/start' && req.method === 'POST') {
      const input = await body(req);
      return send(200, await twitterService.start(input?.rules || {}));
    }
    if (route === '/social-app/api/x/stop' && req.method === 'POST') {
      return send(200, twitterService.stop());
    }
    if (route === '/social-app/api/x/review' && req.method === 'POST') {
      const input = await body(req);
      return send(200, await twitterService.review(input.id, input.status, input.instructions));
    }

    if (route.startsWith('/social-app/api/reddit/')) await redditReady;
    // Reddit 全球前沿极客与技术社区情报猎捕
    if (route === '/social-app/api/reddit/communities' && req.method === 'GET') {
      return send(200, { communities: redditService.getCommunities() });
    }
    if (route === '/social-app/api/reddit/communities' && req.method === 'POST') {
      const input = await body(req);
      return send(200, { community: await redditService.addCommunity(input) });
    }
    if (route === '/social-app/api/reddit/posts' && req.method === 'GET') {
      const urlObj = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
      const community = urlObj.searchParams.get('community') || 'LocalLLaMA';
      const status = urlObj.searchParams.get('status') || 'all';
      return send(200, { posts: redditService.getPosts(community, status) });
    }
    if (route === '/social-app/api/reddit/fetch' && req.method === 'POST') {
      const input = await body(req);
      const community = input?.community || 'coolgithubprojects';
      const result = await redditService.fetchCommunityPosts(community, input?.options || {}, redditBrowser);
      return send(200, result);
    }
    if (route === '/social-app/api/reddit/review' && req.method === 'POST') {
      const input = await body(req);
      const result = await redditService.reviewPost(input.community, input.id, input.status, input.instructions);
      return send(200, result);
    }
    if (route === '/social-app/api/reddit/state' && req.method === 'GET') {
      return send(200, await redditBrowser.state());
    }
    if (route === '/social-app/api/reddit/open' && req.method === 'POST') {
      const input = await body(req);
      return send(200, await redditBrowser.open(input?.url || 'https://www.reddit.com/login'));
    }

    // BOSS直聘 独立浏览器代理路由与岗位数据流
    if (route === '/social-app/api/boss/state' && req.method === 'GET') return send(200, await boss.state());
    if (route === '/social-app/api/boss/open' && req.method === 'POST') {
      if(bossPool.running)return send(409,{error:'采集期间授权浏览器由任务使用，请先停止采集'});
      return send(200,await boss.open());
    }

    // 微信公众号工作台：授权状态、文章抓取、草稿编辑与定时快速代理发布
    if (route === '/social-app/api/wechat/state' && req.method === 'GET') return send(200, await wechat.state());
    if (route === '/social-app/api/wechat/open' && req.method === 'POST') {
      return send(200, await wechat.open('https://mp.weixin.qq.com/'));
    }
    if (route === '/social-app/api/wechat/data' && req.method === 'GET') {
      await wechatReady;
      return send(200, wechatService.getState());
    }
    if (route === '/social-app/api/wechat/collect' && req.method === 'POST') {
      await wechatReady;
      const input = await body(req);
      try {
        return send(200, await wechatService.collectArticles(input));
      } catch (error) {
        return send(400, { error: error.message || '抓取公众号文章失败' });
      }
    }
    if (route === '/social-app/api/wechat/articles/delete' && req.method === 'POST') {
      await wechatReady;
      const { id } = await body(req);
      return send(200, await wechatService.deleteArticle(id));
    }
    if (route === '/social-app/api/wechat/drafts/save' && req.method === 'POST') {
      await wechatReady;
      const input = await body(req);
      try {
        return send(200, await wechatService.saveDraft(input));
      } catch (error) {
        return send(400, { error: error.message || '保存草稿失败' });
      }
    }
    if (route === '/social-app/api/wechat/drafts/delete' && req.method === 'POST') {
      await wechatReady;
      const { id } = await body(req);
      return send(200, await wechatService.deleteDraft(id));
    }
    if (route === '/social-app/api/wechat/schedules/create' && req.method === 'POST') {
      await wechatReady;
      const input = await body(req);
      try {
        return send(200, await wechatService.createSchedule(input));
      } catch (error) {
        return send(400, { error: error.message || '创建发布任务失败' });
      }
    }
    if (route === '/social-app/api/wechat/schedules/run' && req.method === 'POST') {
      await wechatReady;
      const { id } = await body(req);
      try {
        return send(200, await wechatService.executeSchedule(id));
      } catch (error) {
        return send(400, { error: error.message || '执行代理发布失败' });
      }
    }
    if (route === '/social-app/api/wechat/schedules/cancel' && req.method === 'POST') {
      await wechatReady;
      const { id } = await body(req);
      try {
        return send(200, await wechatService.cancelSchedule(id));
      } catch (error) {
        return send(400, { error: error.message || '取消定时失败' });
      }
    }
    if (route === '/social-app/api/wechat/schedules/delete' && req.method === 'POST') {
      await wechatReady;
      const { id } = await body(req);
      return send(200, await wechatService.deleteSchedule(id));
    }
    if (route === '/social-app/api/boss/workflow' && req.method === 'GET') return send(200, await bossPool.snapshot());
    if (route === '/social-app/api/boss/models' && req.method === 'GET') {
      const scene=new URL(req.url,'http://localhost').searchParams.get('scene');
      try{return send(200,await require('./decision-brief.cjs').bossModelCatalog(undefined,undefined,
        scene==='company'?'boss-company-analysis':'boss-analysis'));}
      catch(error){return send(502,{error:error.message});}
    }
    if (route === '/social-app/api/boss/analyze' && req.method === 'POST') {
      const {id,modelKey}=await body(req);
      const {jobs}=await bossPool.snapshot();
      const job=jobs.find(item=>item.id===id);
      if(!job)return send(404,{error:'职位已不存在'});
      if(!job.jdText?.trim())return send(400,{error:'该职位尚无描述，请补采详情后再分析'});
      try{return send(200,await require('./decision-brief.cjs').analyzeBossJob(job,{modelKey}));}
      catch(error){return send(502,{error:error.message});}
    }
    if (route === '/social-app/api/boss/remove' && req.method === 'POST') {
      const {id}=await body(req);
      await bossPool.remove(id);
      return send(200,await bossPool.snapshot());
    }
    if (route === '/social-app/api/boss/clear' && req.method === 'POST') {
      const removed=await bossPool.clear();
      return send(200,{...await bossPool.snapshot(),removed});
    }
    if (route === '/social-app/api/boss/start' && req.method === 'POST') {
      const input=await body(req);
      try { return send(200,await bossPool.start(boss,input)); }
      catch(error){return send(400,{error:error.message});}
    }
    if (route === '/social-app/api/boss/stop' && req.method === 'POST') return send(200,await bossPool.stop());
    if (route === '/social-app/api/boss/review' && req.method === 'POST') {
      const input = await body(req);
      const updated = await bossPool.review(input.id, input.status, input.instructions);
      return send(200, updated);
    }

    // ==================== BOSS直聘 公司研判与联网情报接口 ====================
    if (route === '/social-app/api/boss/companies' && req.method === 'GET') {
      await bossPool.init();
      return send(200, await bossPool.companyPool.snapshot());
    }
    if (route === '/social-app/api/boss/companies/sync' && req.method === 'POST') {
      await bossPool.init();
      const summary = await bossPool.companyPool.syncFromJobs(bossPool.jobs);
      return send(200, { ...(await bossPool.companyPool.snapshot()), ...summary });
    }
    if (route === '/social-app/api/boss/companies/review' && req.method === 'POST') {
      const input = await body(req);
      await bossPool.init();
      try {
        const updated = await bossPool.companyPool.review(input.id, input.status);
        return send(200, updated);
      } catch (error) {
        return send(400, { error: error.message });
      }
    }
    if (route === '/social-app/api/boss/companies/search-web' && req.method === 'POST') {
      const input = await body(req);
      await bossPool.init();
      const { companies } = await bossPool.companyPool.snapshot();
      const company = companies.find((item) => item.id === input.id);
      if (!company) return send(404, { error: '公司记录不存在' });
      const result = await require('./decision-brief.cjs').searchCompanyWeb(company, { query: input.query, engines:input.engines, limit:input.limit });
      return send(200, result);
    }
    if (route === '/social-app/api/boss/companies/analyze' && req.method === 'POST') {
      const input = await body(req);
      await bossPool.init();
      const { companies } = await bossPool.companyPool.snapshot();
      const company = companies.find((item) => item.id === input.id);
      if (!company) return send(404, { error: '公司记录不存在' });
      try {
        const result = await require('./decision-brief.cjs').analyzeBossCompany(company, {
          modelKey: input.modelKey,
          enableWebSearch: input.enableWebSearch !== false,
          customFocus: input.customFocus || '',
          engines: input.engines,
          limit: input.limit,
        });
        return send(200, result);
      } catch (error) {
        return send(502, { error: error.message });
      }
    }
    if (route === '/social-app/api/boss/companies/save' && req.method === 'POST') {
      const input = await body(req);
      await bossPool.init();
      try {
        const updated = await bossPool.companyPool.saveResearch(input.id, input);
        return send(200, updated);
      } catch (error) {
        return send(400, { error: error.message });
      }
    }
    if (route === '/social-app/api/boss/companies/remove' && req.method === 'POST') {
      const input = await body(req);
      await bossPool.init();
      try {
        await bossPool.companyPool.remove(input.id);
        return send(200, await bossPool.companyPool.snapshot());
      } catch (error) {
        return send(400, { error: error.message });
      }
    }

    // ==================== AI 代理矩阵 (AI Agents Hub) ====================
    if (route === '/social-app/api/ai-agents/state' && req.method === 'GET') {
      const stateMap = {};
      const agentKeys = ['chatgpt', 'gemini', 'claude', 'grok', 'qianwen', 'deepseek', 'kimi', 'doubao'];
      await Promise.all(agentKeys.map(async (k) => {
        try {
          const b = getAiAgentBrowser(k);
          const s = await b.state();
          stateMap[k] = {
            id: k,
            status: s.status,
            message: s.message,
            user: s.user,
            browserActive: s.browserActive,
          };
        } catch (err) {
          stateMap[k] = { id: k, status: 'unknown', message: err.message || '检测失败' };
        }
      }));
      return send(200, { agents: stateMap });
    }

    if (route === '/social-app/api/ai-agents/open' && req.method === 'POST') {
      const input = await body(req);
      const agentId = input?.agentId || 'chatgpt';
      const b = getAiAgentBrowser(agentId);
      const res = await b.open(input?.url);
      return send(200, { success: true, agentId, ...res });
    }

    if (route === '/social-app/api/ai-agents/operate' && req.method === 'POST') {
      const input = await body(req);
      const agentId = input?.agentId || 'deepseek';
      const b = getAiAgentBrowser(agentId);
      // 清理缓存以确保随时热重载最新的自动化脚本逻辑
      try {
        delete require.cache[require.resolve('./ai-agent-automation.cjs')];
      } catch {}
      const { executeAiAgentOperation } = require('./ai-agent-automation.cjs');
      const result = await executeAiAgentOperation(b, agentId, {
        prompt: input?.prompt || '',
        action: input?.action || 'ask_and_collect',
        timeoutMs: Number(input?.timeoutMs) || 90000,
      });
      return send(200, result);
    }

    // ==================== 网站快速导航与多账号持久化登录态管理 ====================
    if (route === '/social-app/api/site-nav/state' && req.method === 'GET') {
      const urlObj = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
      const deep = urlObj.searchParams.get('deep') === '1';
      return send(200, await siteNavService.getState({ deep }));
    }
    if (route === '/social-app/api/site-nav/sites' && req.method === 'POST') {
      const input = await body(req);
      return send(200, await siteNavService.addSite(input || {}));
    }
    if (route === '/social-app/api/site-nav/sites/update' && req.method === 'POST') {
      const input = await body(req);
      return send(200, await siteNavService.updateSite(input || {}));
    }
    if (route === '/social-app/api/site-nav/sites/delete' && req.method === 'POST') {
      const input = await body(req);
      return send(200, await siteNavService.deleteSite(input?.siteId));
    }
    if (route === '/social-app/api/site-nav/accounts/create' && req.method === 'POST') {
      const input = await body(req);
      return send(200, await siteNavService.createAccount(input?.siteId, input?.label));
    }
    if (route === '/social-app/api/site-nav/accounts/rename' && req.method === 'POST') {
      const input = await body(req);
      return send(200, await siteNavService.renameAccount(input?.siteId, input?.accountId, input?.label));
    }
    if (route === '/social-app/api/site-nav/accounts/switch' && req.method === 'POST') {
      const input = await body(req);
      return send(200, await siteNavService.switchAccount(input?.siteId, input?.accountId, { openBrowser: Boolean(input?.openBrowser) }));
    }
    if (route === '/social-app/api/site-nav/accounts/open' && req.method === 'POST') {
      const input = await body(req);
      return send(200, await siteNavService.openAccount(input?.siteId, input?.accountId));
    }
    if (route === '/social-app/api/site-nav/tabs/close' && req.method === 'POST') {
      const input = await body(req);
      return send(200, await siteNavService.closeTab(input?.siteId, input?.accountId));
    }
    if (route === '/social-app/api/site-nav/accounts/reset' && req.method === 'POST') {
      const input = await body(req);
      return send(200, await siteNavService.resetAccount(input?.siteId, input?.accountId));
    }
    if (route === '/social-app/api/site-nav/accounts/delete' && req.method === 'POST') {
      const input = await body(req);
      return send(200, await siteNavService.deleteAccount(input?.siteId, input?.accountId));
    }

    if(route==='/social-app/api/github/favorite'){
      const cache=require('./cache-store.cjs').manager;
      if(req.method==='GET')return send(200,{items:cache.favoriteItems()});
      if(req.method==='POST'){
        const input=await body(req);if(typeof input.enabled!=='boolean')throw Error('收藏状态无效');
        cache.setFavorite(input.repo,input.enabled,input.item);
        if(input.enabled&&input.snapshot){
          if(input.snapshot.detail)cache.projectStore('content','readme').set(input.repo,{timestamp:Date.now(),policy:'zh-filename-v2',data:input.snapshot.detail});
          if(input.snapshot.card)cache.projectStore('translation','ui-cards').set(input.repo,input.snapshot.card);
          if(input.snapshot.readme)cache.projectStore('translation','ui-readme').set(input.repo,input.snapshot.readme);
        }
        return send(200,{saved:true});
      }
    }
    if(route==='/social-app/api/github/cache'&&req.method==='GET')return send(200,require('./cache-store.cjs').manager.snapshot());
    if(route==='/social-app/api/github/cache'&&req.method==='POST')return send(200,require('./cache-store.cjs').manager.save(await body(req)));
    if(route==='/social-app/api/github/cache/entry'){
      const cache=require('./cache-store.cjs').manager;
      const input=req.method==='GET'?Object.fromEntries(new URL(req.url,'http://localhost').searchParams):await body(req);
      if(!['content','translation'].includes(input.bucket)||!['cards','readme','rankings'].includes(input.namespace)||typeof input.key!=='string'||input.key.length>300)throw Error('缓存条目参数无效');
      const store=input.namespace==='rankings'?cache[input.bucket].namespace('ui-'+input.namespace):cache.projectStore(input.bucket,'ui-'+input.namespace);
      if(req.method==='GET')return send(200,{value:store.get(input.key)??null});
      if(req.method==='POST'){store.set(input.key,input.value);return send(200,{stored:store.has(input.key)});}
    }

    if ((route === '/social-app/api/translate' || route === '/social-app/api/translate/batch') && req.method === 'POST') {
      const input = await body(req);
      try {
        const result = await handleTranslation(input);
        return send(result.code || 200, result);
      } catch (e) {
        return send(500, { error: '翻译服务暂未响应: ' + e.message });
      }
    }

    if (route === '/social-app/api/translate/status' && req.method === 'GET') {
      try {
        const resp = await fetch((process.env.STARMAP_BACKEND_URL||'http://127.0.0.1:8000')+'/api/translate/status', { signal: AbortSignal.timeout(5000) });
        const data = await resp.json();
        return send(200, data);
      } catch {
        return send(200, { code: 200, data: { is_loaded: false, model_name: 'Tencent-Hunyuan/Hy-MT2-1.8B' } });
      }
    }

    if (route === '/social-app/api/github/repo-detail' && req.method === 'GET') {
      const urlObj = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
      const repo = urlObj.searchParams.get('repo') || '';
      const forceRefresh = urlObj.searchParams.get('forceRefresh') === 'true';
      return send(200, {status:'ok',data:await getBrowserRepoDetail(github, repo, {forceRefresh})});
    }

    if (route === '/social-app/api/github/search' && req.method === 'POST') {
      const input = await body(req);
      const {token, ...params} = input;
      try {
        const data = await require('./github-search-service.cjs').searchGithubRepositories(params, {token});
        return send(200, data);
      } catch (error) {
        return send(error.status || 502, {error: error.message});
      }
    }

    if (route === '/social-app/api/github/ranking' && req.method === 'GET') {
      const urlObj = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
      const tool = urlObj.searchParams.get('tool') || 'github-discover';
      const period = urlObj.searchParams.get('period') || 'weekly';
      const days = parseInt(urlObj.searchParams.get('days') || '7', 10);
      const minVelocity = urlObj.searchParams.get('minVelocity') ? parseFloat(urlObj.searchParams.get('minVelocity')) : null;
      const maxVelocity = urlObj.searchParams.get('maxVelocity') ? parseFloat(urlObj.searchParams.get('maxVelocity')) : null;
      const minStars = parseInt(urlObj.searchParams.get('minStars') || '20', 10);
      const language = urlObj.searchParams.get('language') || '';
      const page = parseInt(urlObj.searchParams.get('page') || '1', 10);
      const perPage = parseInt(urlObj.searchParams.get('perPage') || urlObj.searchParams.get('limit') || '100', 10);
      const limit = parseInt(urlObj.searchParams.get('limit') || '100', 10);
      const token = urlObj.searchParams.get('token') || '';
      const forceRefresh = urlObj.searchParams.get('forceRefresh') === 'true';
      return send(200, await getGithubRanking({ tool, period, days, minVelocity, maxVelocity, minStars, language, page, perPage, limit, token, forceRefresh }));
    }

    if (route === '/social-app/api/github/rankings' && req.method === 'GET') {
      const urlObj = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
      const period = urlObj.searchParams.get('period') || '7d';
      const sort = urlObj.searchParams.get('sort') || 'avg_daily_stars';
      const page = parseInt(urlObj.searchParams.get('page') || '1', 10);
      const pageSize = parseInt(urlObj.searchParams.get('page_size') || '100', 10);
      const snapshotId = urlObj.searchParams.get('snapshot_id') || '';
      const minStars = parseInt(urlObj.searchParams.get('min_stars') || '20', 10);
      const language = urlObj.searchParams.get('language') || '';
      const token = urlObj.searchParams.get('token') || '';
      const forceRefresh = urlObj.searchParams.get('force_refresh') === 'true';
      const publishedWithinDays = parseInt(urlObj.searchParams.get('published_within_days') || '0', 10);
      return send(200, await getGithubRankingsV2({
        period,
        sort,
        page,
        pageSize,
        snapshotId,
        minStars,
        language,
        token,
        forceRefresh,
        publishedWithinDays,
        calendarDay: urlObj.searchParams.get("calendar_day") === "true",
      }));
    }

    if (route === '/social-app/api/browser/diagnostics' && req.method === 'GET') return send(200, await browser.diagnostics());
    if (route === '/social-app/api/state' && req.method === 'GET') return send(200, await browser.state());
    if (route === '/social-app/api/workflow' && req.method === 'GET') return send(200, {...await agent.state(),briefTasks:autoReviewer.briefTasks()});

    if(route.startsWith('/social-app/api/auto-review/')){
      await agent.ready;
      const action=route.split('/').at(-1);
      if(action==='brief-start'&&req.method==='POST'){const input=await body(req);return send(200,await autoReviewer.startBrief(input.id));}
      if(action==='brief-stop'&&req.method==='POST'){const input=await body(req);return send(200,autoReviewer.stopBrief(input.id));}
      if(action==='models'&&req.method==='GET')return send(200,await require('./decision-brief.cjs').modelCatalog());
      if(action==='brief'&&req.method==='POST'){const input=await body(req);return send(200,await autoReviewer.brief(input.id));}
      if(action==='settings'&&req.method==='GET')return send(200,{settings:await autoReviewer.current(),status:autoReviewer.status});
      if(action==='settings'&&req.method==='POST')return send(200,{settings:await autoReviewer.save(await body(req))});
      if(action==='run'&&req.method==='POST'){
       if(autoReviewer.work)return send(409,{error:'AI审批正在执行'});
       await body(req);
       await autoReviewer.save({...await autoReviewer.current(),enabled:false});
       return send(200,await autoReviewer.run({force:true}));
      }
      if(action==='stop'&&req.method==='POST')return send(200,autoReviewer.stop());
      if(action==='logs'&&req.method==='GET'){
        const query=new URL(req.url,'http://localhost').searchParams,offset=Number(query.get('offset')||0),limit=Number(query.get('limit')||20),noteId=query.get('noteId')||'';
        if(!Number.isInteger(offset)||offset<0||!Number.isInteger(limit)||limit<1||limit>100||noteId&&!/^[a-f0-9]{24}$/.test(noteId))throw Error('日志分页参数无效');
        return send(200,await autoReviewer.logs({offset,limit,noteId}));
      }
    }

    if (route === '/social-app/api/start' && req.method === 'POST') {
      if (publishing) return send(409, {error: '正在准备或提交发布草稿，请稍后启动采集'});
      const input = await body(req);
      await services.ready('browser',process.env.BOOK_LAYA_URL||'http://127.0.0.1:8791');
      return send(200, await agent.start(input.kind, input.rules));
    }

    if (route === '/social-app/api/stop' && req.method === 'POST') return send(200, agent.stop());

    if (route === '/social-app/api/review' && req.method === 'POST') {
      const input = await body(req);
      await agent.ready;
      const result=await agent.pool.review(input.id, input.status, input.instructions, input.scope);
      if(input.status==='approved'||input.status==='queued')await require('./note-images.cjs').download(agent.pool,input.id);
      return send(200, (await agent.pool.snapshot()).notes.find(n=>n.id===result.id));
    }

    if (route === '/social-app/api/open' && req.method === 'POST' && (publishing || agent.work || agent.starting)) {
      return send(409, { error: '代理任务执行中，请先停止' });
    }
    if (route === '/social-app/api/open' && req.method === 'POST') {
      const result=await browser.open();
      if(agent.task.status==='failed'&&/独立浏览器未能在桌面启动|浏览器启动(?:失败|确认超时)|浏览器窗口已启动，但代理连接未就绪/.test(agent.task.error||'')){
        agent.task.status='idle';delete agent.task.error;agent.log('浏览器授权连接已恢复，可重新启动采集。');
      }
      return send(200,result);
    }

    send(404, { error: '不支持的操作。' });
  })().catch((error) => send(400, { error: error.message })).finally(() => { if (publishOperation || analyticsOperation) publishing = false; });
}

module.exports = { middleware, browser, agent, services, publisher, getAiAgentBrowser };
