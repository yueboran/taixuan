'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
// All platform profiles share the project's pinned, portable Chromium binary.
const {chromium,browserPath}=require('../browser-runtime/index.cjs');
const {showReader}=require('../page-studio/integration/browser.cjs');
const {promisify}=require('node:util');
const execFile=promisify(require('node:child_process').execFile);

// 优先检测系统本地安装的标准版 Chrome/Edge，避免使用 Chrome for Testing 暴露测试版指纹被社交平台（如 Reddit、X）风控拦截
async function resolveSocialBrowserPath() {
  const explicit = process.env.STARMAP_BROWSER_EXECUTABLE || process.env.BOOK_BROWSER;
  if (explicit) {
    try {
      await fs.access(explicit);
      return explicit;
    } catch {}
  }
  if (process.platform === 'win32') {
    const candidates = [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
    ];
    for (const c of candidates) {
      if (!c) continue;
      try {
        await fs.access(c);
        return c;
      } catch {}
    }
  } else if (process.platform === 'darwin') {
    const candidates = [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
    ];
    for (const c of candidates) {
      try {
        await fs.access(c);
        return c;
      } catch {}
    }
  } else if (process.platform === 'linux') {
    const candidates = [
      '/usr/bin/google-chrome-stable',
      '/usr/bin/google-chrome',
      '/usr/bin/chromium-browser',
      '/usr/bin/chromium'
    ];
    for (const c of candidates) {
      try {
        await fs.access(c);
        return c;
      } catch {}
    }
  }
  return await browserPath();
}

// 跨平台/Docker 通用反自动化指纹注入脚本：抹除 webdriver、模拟正规运行时环境与插件列表
const STEALTH_INIT_SCRIPT = `(() => {
  try {
    // 1. 深度隐藏 navigator.webdriver
    Object.defineProperty(navigator, 'webdriver', {
      get: () => undefined,
      configurable: true
    });

    // 2. 模拟真实 Chrome 运行时属性
    if (!window.chrome) {
      window.chrome = {};
    }
    if (!window.chrome.app) {
      window.chrome.app = {
        isInstalled: false,
        InstallState: { DISABLED: 'Disabled', INSTALLED: 'Installed', NOT_INSTALLED: 'NotInstalled' },
        RunningState: { CANNOT_RUN: 'CannotRun', READY_TO_RUN: 'ReadyToRun', RUNNING: 'Running' }
      };
    }
    if (!window.chrome.runtime) {
      window.chrome.runtime = {
        OnInstalledReason: { CHROME_UPDATE: 'chrome_update', INSTALL: 'install', SHARED_MODULE_UPDATE: 'shared_module_update', UPDATE: 'update' },
        OnRestartRequiredReason: { APP_UPDATE: 'app_update', OS_UPDATE: 'os_update', PERIODIC: 'periodic' },
        PlatformArch: { ARM: 'arm', ARM64: 'arm64', MIPS: 'mips', MIPS64: 'mips64', X86_32: 'x86-32', X86_64: 'x86-64' },
        PlatformNaclArch: { ARM: 'arm', MIPS: 'mips', MIPS64: 'mips64', X86_32: 'x86-32', X86_64: 'x86-64' },
        PlatformOs: { ANDROID: 'android', CROS: 'cros', LINUX: 'linux', MAC: 'mac', OPENBSD: 'openbsd', WIN: 'win' }
      };
    }
    window.chrome.loadTimes = window.chrome.loadTimes || function() {};
    window.chrome.csi = window.chrome.csi || function() {};

    // 3. 模拟真实插件列表，避免 headless/容器环境 plugins 为空触发风控
    if (!navigator.plugins || navigator.plugins.length === 0) {
      const fakePlugins = [
        { name: 'PDF Viewer', filename: 'internal-pdf-viewer', description: 'Portable Document Format' },
        { name: 'Chrome PDF Viewer', filename: 'internal-pdf-viewer', description: 'Portable Document Format' },
        { name: 'Chromium PDF Viewer', filename: 'internal-pdf-viewer', description: 'Portable Document Format' }
      ];
      Object.defineProperty(navigator, 'plugins', {
        get: () => fakePlugins,
        configurable: true
      });
    }

    // 4. 模拟正常语言环境
    if (!navigator.languages || navigator.languages.length === 0) {
      Object.defineProperty(navigator, 'languages', {
        get: () => ['zh-CN', 'zh', 'en-US', 'en'],
        configurable: true
      });
    }

    // 5. 修复权限查询特征
    if (navigator.permissions && navigator.permissions.query) {
      const originalQuery = navigator.permissions.query.bind(navigator.permissions);
      navigator.permissions.query = (parameters) => (
        parameters && parameters.name === 'notifications' ?
          Promise.resolve({ state: Notification.permission }) :
          originalQuery(parameters)
      );
    }
  } catch (e) {}
})();`;
const SITE='https://www.xiaohongshu.com';
const siteCookie=c=>/(^|\.)xiaohongshu\.com$/.test(c.domain.replace(/^\./,''));
function isBossPage(page) {
  return page && !page.isClosed() && /^https:\/\/(?:[a-z0-9-]+\.)*zhipin\.com(?:\/|$)/i.test(page.url());
}
function inspectBossLogin() {
  const visible = selector => Array.from(document.querySelectorAll(selector)).some(el =>
    el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
  if (/安全验证|请完成验证|访问过于频繁|访问受限/.test(document.body?.innerText || '')) return 'unknown';
  if (visible('.login-register-box, .login-box, .sign-form, input[type="tel"], .login-qrcode')) return 'logged-out';
  if (visible('#header .nav-figure, .user-nav .nav-figure, .nav-figure img, a[href*="/web/user/logout"], .user-center .user-avatar')) return 'logged-in';
  if (visible('a[href*="/web/user/"], .btn-login, .login-btn') ||
      /扫码登录|手机号登录|登录\/注册/.test(document.body?.innerText || '')) return 'logged-out';
  return 'unknown';
}
function killOrphanBrowsers(profileDir){
 if(process.platform!=='win32')return;
 try{
  const {spawnSync}=require('node:child_process');
  const psScript=`$clean='${profileDir}'.Replace('/','\\\\');$procs=Get-CimInstance Win32_Process -Filter "name = 'chrome.exe' OR name = 'msedge.exe'" | Where-Object { $_.CommandLine -and ($_.CommandLine.Contains($clean) -or $_.CommandLine.Contains('${profileDir}')) }; foreach($p in $procs){ Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }`;
  const encoded=Buffer.from(psScript,'utf16le').toString('base64');
  spawnSync('powershell.exe',['-NoProfile','-EncodedCommand',encoded],{stdio:'ignore'});
 }catch{}
}
async function connectNativeBrowser(engine,endpoint){
 let last;
 for(let attempt=0;attempt<3;attempt++){
  try{return await engine.connectOverCDP(endpoint,{timeout:10000});}
  catch(error){last=error;if(!/Timeout|timed out|ECONNREFUSED|ECONNRESET|closed|disconnected|socket/i.test(error.message))throw error;}
 }
 throw last;
}
function inspectGithubLogin(){
 if(document.querySelector('meta[name="user-login"]')?.content||document.body.classList.contains('logged-in'))return 'logged-in';
 if(document.querySelector('input[name="login"],a[href="/login"],a[href^="/login?"]'))return 'logged-out';
 return 'unknown';
}
function inspectTwitterLogin(){
 if(document.querySelector('[data-testid="SideNav_AccountSwitcher_Button"],[data-testid="AppTabBar_Profile_Link"],[data-testid="SideNav_NewTweet_Button"],a[aria-label="Profile"],a[aria-label="个人资料"]'))return 'logged-in';
 if(document.querySelector('[data-testid="loginButton"],[data-testid="signupButton"],a[href="/login"],a[href*="/i/flow/login"],input[autocomplete="username"]'))return 'logged-out';
 return 'unknown';
}
function inspectRedditLogin(){
 if(document.querySelector('button[aria-label*="User account"], #USER_DROPDOWN_ID, [id*="user-drawer"], [id*="expand-user-drawer-button"], [data-testid="user-profile-button"]'))return 'logged-in';
 if(document.querySelector('a[href*="/login"], button[id*="login-button"], a[href*="accounts.reddit.com"]'))return 'logged-out';
 if(typeof document !== 'undefined' && document.cookie && (document.cookie.includes('token_v2') || document.cookie.includes('reddit_session')))return 'logged-in';
 return 'unknown';
}
function inspectWechatLogin() {
  if (/[?&]token=\d+/.test(location.search)) return 'logged-in';
  if (document.querySelector('.weui-desktop-account__name, .weui-desktop-layout__main, a[href*="cgi-bin/home"]')) return 'logged-in';
  if (typeof document !== 'undefined' && document.cookie && (document.cookie.includes('slave_sid') || document.cookie.includes('data_ticket'))) return 'logged-in';
  if (document.querySelector('.login__type__container, .login_frame, input[name="account"], img[src*="scanloginqrcode"]')) return 'logged-out';
  return 'unknown';
}
function inspectAiLogin() {
  const visible = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const controls = [...document.querySelectorAll('button, a, [role="button"]')].filter(visible);
  if (controls.some(el => /^(登录|立即登录|登錄|log in|sign in)$/i.test((el.innerText || el.getAttribute('aria-label') || '').trim()))) return 'logged-out';
  if (/accounts\.google\.com$/i.test(location.hostname)) return 'logged-out';
  const account = [...document.querySelectorAll('[data-testid="profile-button"], [data-testid="user-menu-button"], [aria-label*="Google Account"], [aria-label*="Google 帐号"], [aria-label*="Google 账号"], [aria-label*="个人资料"], [aria-label*="Account menu"], img[alt*="profile" i]')].some(visible);
  const deepseekAccount = location.hostname.endsWith('deepseek.com') && [...document.querySelectorAll('body *')].some(el => el.children.length === 0 && visible(el) && /^\d{3}\*{3,}\d{2,4}$/.test(el.textContent.trim()));
  return account || deepseekAccount ? 'logged-in' : 'unknown';
}

function inspectLogin(){
 const visible=el=>el&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
 const links=[...document.querySelectorAll('a[href*="/user/profile/"]')];
 const self=links.find(el=>visible(el)&&/^(我|我的|个人主页)$/.test(el.innerText.trim()));
 if(self&&/\/user\/profile\/[a-zA-Z0-9]+/.test(self.getAttribute('href')))return 'logged-in';
 const login=[...document.querySelectorAll('button,.login-btn,.login-container')].some(el=>visible(el)&&/^(登录|立即登录|登录后推荐更多笔记)$/.test(el.innerText.trim()));
 if(login)return 'logged-out';
 return 'unknown';
}
const AI_AGENT_CONFIGS = {
  'ai-chatgpt': { name: 'ChatGPT', site: 'https://chatgpt.com', domain: /(^|\.)chatgpt\.com$|(^|\.)openai\.com$/, port: 43840 },
  'ai-gemini': { name: 'Gemini', site: 'https://gemini.google.com', domain: /(^|\.)google\.com$/, port: 43841 },
  'ai-claude': { name: 'Claude', site: 'https://claude.ai', domain: /(^|\.)claude\.ai$|(^|\.)anthropic\.com$/, port: 43842 },
  'ai-grok': { name: 'Grok', site: 'https://grok.com', domain: /(^|\.)grok\.com$|(^|\.)x\.com$/, port: 43843 },
  'ai-qianwen': { name: '通义千问', site: 'https://www.qianwen.com/', domain: /(^|\.)qianwen\.com$|(^|\.)aliyun\.com$/, port: 43844 },
  'ai-deepseek': { name: 'DeepSeek', site: 'https://chat.deepseek.com', domain: /(^|\.)deepseek\.com$/, port: 43845 },
  'ai-kimi': { name: 'Kimi', site: 'https://kimi.moonshot.cn', domain: /(^|\.)moonshot\.cn$|(^|\.)kimi\.ai$/, port: 43846 },
  'ai-doubao': { name: '豆包', site: 'https://www.doubao.com', domain: /(^|\.)doubao\.com$/, port: 43847 },
};

class SocialBrowser{
 get site() {
   if (this.customSite) return this.customSite;
   if (this.platform && AI_AGENT_CONFIGS[this.platform]) return AI_AGENT_CONFIGS[this.platform].site;
   if (this.platform === 'github') return 'https://github.com';
   if (this.platform === '1688') return 'https://www.1688.com';
   if (this.platform === 'xianyu') return 'https://2.taobao.com';
   if (this.platform === 'x') return 'https://x.com';
   if (this.platform === 'boss') return 'https://www.zhipin.com';
   if (this.platform === 'reddit') return 'https://www.reddit.com';
   if (this.platform === 'wechat') return 'https://mp.weixin.qq.com/';
   return SITE;
 }
 get label() {
   if (this.customLabel) return this.customLabel;
   if (this.platform && AI_AGENT_CONFIGS[this.platform]) return AI_AGENT_CONFIGS[this.platform].name;
   if (this.platform === 'github') return 'GitHub';
   if (this.platform === '1688') return '1688';
   if (this.platform === 'xianyu') return '闲鱼';
   if (this.platform === 'x') return 'X';
   if (this.platform === 'boss') return 'BOSS直聘';
   if (this.platform === 'reddit') return 'Reddit';
   if (this.platform === 'wechat') return '微信公众号';
   return '小红书';
 }
 get safeAccountSuffix() {
   if (!this.accountId || this.accountId === 'default') return '';
   return String(this.accountId).replace(/[^a-zA-Z0-9_-]/g, '_');
 }
 get profile() {
   const suffix = this.safeAccountSuffix ? `--${this.safeAccountSuffix}` : '';
   const baseLabel = String(this.label).replace(/[\\/:*?"<>|]/g, '_');
   return path.join(this.root, baseLabel + '浏览器会话' + suffix);
 }
 get sessionFile() {
   const suffix = this.safeAccountSuffix ? `--${this.safeAccountSuffix}` : '';
   const basePlat = String(this.platform || 'xiaohongshu').replace(/[^a-zA-Z0-9_-]/g, '_');
   return path.join(this.root, basePlat + suffix + '-session.json');
 }
 get debugPort() {
   if (this._resolvedPort) return this._resolvedPort;
   const basePort = this.options.debugPort || (
     (this.platform && AI_AGENT_CONFIGS[this.platform]) ? AI_AGENT_CONFIGS[this.platform].port :
     this.platform === 'github' ? 43831 :
     this.platform === '1688' ? 43832 :
     this.platform === 'xianyu' ? 43833 :
     this.platform === 'x' ? 43834 :
     this.platform === 'boss' ? 43835 :
     this.platform === 'reddit' ? 43836 :
     this.platform === 'wechat' ? 43837 :
     this.customPort || 43830
   );
   if (!this.safeAccountSuffix) return basePort;
   let hash = 0;
   for (const ch of this.safeAccountSuffix) hash = (hash * 31 + ch.charCodeAt(0)) % 400;
   return basePort + 100 + hash;
 }
 ownsCookie(cookie) {
   const domain = cookie.domain.replace(/^\./, '');
   if (this.customDomain) return this.customDomain.test(domain);
   if (this.platform && AI_AGENT_CONFIGS[this.platform]) return AI_AGENT_CONFIGS[this.platform].domain.test(domain);
   if (this.platform === 'github') return /(^|\.)github\.com$/.test(domain);
   if (this.platform === '1688') return /(^|\.)1688\.com$/.test(domain);
   if (this.platform === 'xianyu') return /(^|\.)taobao\.com$|(^|\.)goofish\.com$/.test(domain);
   if (this.platform === 'x') return /(^|\.)x\.com$|(^|\.)twitter\.com$/.test(domain);
   if (this.platform === 'boss') return /(^|\.)zhipin\.com$/.test(domain);
   if (this.platform === 'reddit') return /(^|\.)reddit\.com$/.test(domain);
   if (this.platform === 'wechat') return /(^|\.)weixin\.qq\.com$/.test(domain);
   return siteCookie(cookie);
 }
   // 检查本地持久化会话文件中的有效身份凭证
  async inspectSavedSession() {
    try {
      const raw = await fs.readFile(this.sessionFile, 'utf8');
      const data = JSON.parse(raw);
      if (!Array.isArray(data.cookies) || !data.cookies.length) return null;
      const now = Date.now() / 1000;
      const validCookies = data.cookies.filter(c => this.ownsCookie(c) && (c.expires === -1 || c.expires > now));
      if (!validCookies.length) return null;

      const cookieMap = new Map(validCookies.map(c => [c.name, c.value]));
      if (this.platform === 'github') {
        const loggedIn = cookieMap.get('logged_in') === 'yes';
        const hasSession = cookieMap.has('user_session');
        const user = cookieMap.get('dotcom_user');
        if (loggedIn || hasSession || user) {
          return { status: 'logged-in', user: user || '', cookiesCount: validCookies.length };
        }
      } else if (this.platform === '1688') {
        const loggedIn = cookieMap.get('__cn_logon__') === 'true';
        const hasCookie2 = cookieMap.has('cookie2');
        const hasUnb = cookieMap.has('unb');
        const user = cookieMap.get('__cn_logon_id__') || cookieMap.get('lid');
        if (loggedIn || hasCookie2 || hasUnb) {
          let decodedUser = user || '';
          try { decodedUser = decodeURIComponent(decodedUser); } catch {}
          return { status: 'logged-in', user: decodedUser, cookiesCount: validCookies.length };
        }
      } else if (this.platform === 'xianyu') {
        const hasCookie2 = cookieMap.has('cookie2');
        const hasUnb = cookieMap.has('unb');
        if (hasCookie2 || hasUnb) {
          return { status: 'logged-in', cookiesCount: validCookies.length };
        }
      } else if (this.platform === 'x') {
        const hasAuthToken = cookieMap.has('auth_token');
        const hasTwid = cookieMap.has('twid');
        if (hasAuthToken || hasTwid) {
          return { status: 'logged-in', cookiesCount: validCookies.length };
        }
      } else if (this.platform === 'boss') {
        // BOSS直聘身份认证凭证检查
        const hasZpToken = cookieMap.has('zp_token') || cookieMap.has('wt2') || cookieMap.has('wbg');
        const user = cookieMap.get('bst') || cookieMap.get('nickName') || '';
        if (hasZpToken) {
          return { status: 'logged-in', user, cookiesCount: validCookies.length };
        }
      } else if (this.platform === 'reddit') {
        // Reddit 官方身份认证凭证持久化检查
        const hasToken = cookieMap.has('token_v2') || cookieMap.has('reddit_session');
        const user = cookieMap.get('reddit_user') || '';
        if (hasToken) {
          return { status: 'logged-in', user, cookiesCount: validCookies.length };
        }
      } else if (this.platform === 'wechat') {
        // 微信公众号平台身份认证凭证持久化检查
        const hasWechatToken = cookieMap.has('slave_sid') || cookieMap.has('data_ticket') || cookieMap.has('bizuin');
        const user = cookieMap.get('slave_user') || '';
        if (hasWechatToken) {
          return { status: 'logged-in', user, cookiesCount: validCookies.length };
        }
      } else if (this.platform && this.platform.startsWith('ai-')) {
        // Saved cookies alone cannot establish that an AI service is logged in.
        return null;
      } else {
        // 小红书平台 (xiaohongshu)
        const hasWebSession = cookieMap.has('web_session');
        const hasA1 = cookieMap.has('a1');
        const hasCustomerSso = cookieMap.has('customer-sso-sid');
        if (hasWebSession || (hasA1 && hasCustomerSso)) {
          return { status: 'logged-in', cookiesCount: validCookies.length };
        }
      }
    } catch {}
    return null;
  }
  constructor(root=path.join(__dirname,'数据'),options={}){this.root=root;this.options=options;this.context=null;this.page=null;this.opening=null;this.pending=Promise.resolve();this.saveError=false;}
 async save(){
  const ctx=this.context;if(!ctx)return;
  this.pending=this.pending.catch(()=>{}).then(async()=>{
   if(this.context!==ctx)return;
   const cookies=(await ctx.cookies()).filter(cookie=>this.ownsCookie(cookie));
   const file=this.sessionFile;
   await fs.writeFile(file+'.tmp',JSON.stringify({version:1,cookies}),{mode:0o600});
   await fs.rename(file+'.tmp',file);this.saveError=false;
  });
  await this.pending.catch(()=>{this.saveError=true;});
 }
 async ready(opts={}){
  if(this.preparing)return this.preparing;
  if(this.context)return this.context;
  this.preparing=this.prepare(opts);
  try{return await this.preparing;}finally{this.preparing=null;}
 }
 async prepare(opts={}){
  if(this.context)return this.context;
  await fs.mkdir(this.root,{recursive:true});
  const isOverseasAi = ['ai-chatgpt', 'ai-gemini', 'ai-claude', 'ai-grok'].includes(this.platform);
  const networkConfig=(!this.platform||this.platform==='xiaohongshu'||this.platform==='x'||this.platform==='reddit'||this.platform==='boss'||isOverseasAi||this.customSite)?await require('./browser-network.cjs').load(this.root):{mode:'system',server:''};
  const networkOptions=require('./browser-network.cjs').launchOptions(networkConfig);
  let ctx;
  if(process.platform==='win32'&&!this.options.headless&&!process.env.PLAYWRIGHT_FORCE_PERSISTENT){
    try{
      const port = this.debugPort;
      // 优先尝试直接复接已在运行的同账号独立浏览器，避免强杀重启
      let connected=false;
      try{
        const probe=await fetch(`http://127.0.0.1:${port}/json/version`,{signal:AbortSignal.timeout(300)});
        if(probe.ok) connected=true;
      }catch{}
      if(!connected){
        if(this.platform!=='boss')killOrphanBrowsers(this.profile);
        const executablePath=await resolveSocialBrowserPath();
        const os=require('node:os');
        const crypto=require('node:crypto');
        const psScript=path.join(__dirname,'launch-chrome.ps1');
        const tempCfg=path.join(os.tmpdir(),`social-chrome-${crypto.randomUUID()}.json`);
        const isMinimized = this.shouldMinimize(opts);
        const startUrl = opts.forAuth && this.platform!=='boss' ? (opts.targetUrl || this.site) : 'about:blank';
        await fs.writeFile(tempCfg,JSON.stringify({PreserveExisting:this.platform==='boss',ExecutablePath:executablePath,ProfilePath:this.profile,Port:port,Url:startUrl,Minimized:isMinimized,NetworkMode:networkConfig.mode,ProxyServer:networkConfig.server}),'utf8');
        try{
         const result=await execFile('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',psScript,'-ConfigFile',tempCfg],{windowsHide:true,timeout:45000});
         if(!/^SUCCESS:\d+\s*$/m.test(result.stdout))throw Error('原生浏览器启动未返回成功确认');
        }finally{await fs.unlink(tempCfg).catch(()=>{});}
        for(let i=0;i<40;i++){
          try{
            const r=await fetch(`http://127.0.0.1:${port}/json/version`,{signal:AbortSignal.timeout(500)});
            if(r.ok){connected=true;break;}
          }catch{}
          await new Promise(r=>setTimeout(r,120));
        }
      }
      if(connected){
        const browser=await connectNativeBrowser(chromium,`http://127.0.0.1:${port}`);
        ctx=browser.contexts()[0]||await browser.newContext({viewport:null,...this.options});
        this.browser=browser;
        const originalClose=ctx.close.bind(ctx);
        ctx.close=async(...args)=>{
          try{return await originalClose(...args);}finally{await browser.close().catch(()=>{});}
        };
        browser.on('disconnected',()=>{if(this.context===ctx){this.context=null;this.page=null;this.browser=null;}});
      }
      if(!ctx)throw Error('独立浏览器调试连接未就绪');
    }catch(error){
     console.error('[原生浏览器启动失败]',error);
     const detail=/connectOverCDP|websocket|调试连接|Timeout/i.test(error.message)?'浏览器窗口已启动，但代理连接未就绪；请再次点击授权登录。':error.killed?'浏览器启动确认超时；请检查已打开的窗口后重试。':'浏览器启动失败：'+String(error.message||error).split('\n')[0].slice(0,180);
     throw new Error(detail,{cause:error});
    }
  }
  if(!ctx){
    const args=[...(this.options.args||[]),...(networkOptions.args||[])];
    if(this.platform!=='boss'&&!args.includes('--disable-blink-features=AutomationControlled')) args.push('--disable-blink-features=AutomationControlled');
    if(!this.platform||this.platform==='xiaohongshu'){
     for(let i=args.length-1;i>=0;i--)if(args[i]==='--start-minimized')args.splice(i,1);
     if(!this.options.headless)args.push('--start-maximized');
    }
    ctx=await chromium.launchPersistentContext(this.profile,{executablePath:await resolveSocialBrowserPath(),headless:false,viewport:null,...this.options,...networkOptions,args});
  }
  this.startupBlanks=new Set(ctx.pages().filter(p=>p.url()==='about:blank'));
  this.context=ctx;
  if(this.platform!=='boss')try {
    await ctx.addInitScript(STEALTH_INIT_SCRIPT);
    for (const p of ctx.pages()) {
      await p.evaluate(STEALTH_INIT_SCRIPT).catch(() => {});
    }
  } catch {}
  try{
   const data=JSON.parse(await fs.readFile(this.sessionFile,'utf8'));
   const current=await ctx.cookies(),key=c=>[c.name,c.domain,c.path].join('\n'),existing=new Set(current.map(key));
   const cookies=data.cookies.filter(c=>this.ownsCookie(c)&&!existing.has(key(c))&&(c.expires===-1||c.expires>Date.now()/1000));
   if(cookies.length)await ctx.addCookies(cookies);
  }catch(error){if(error.code!=='ENOENT'&&this.platform!=='boss'){await ctx.close();this.context=null;throw new Error('本地登录会话恢复失败，请检查会话文件。');}}
  const timer=this.timer=setInterval(()=>this.save(),this.platform==='boss'?15000:1000);timer.unref?.();
  const close=ctx.close.bind(ctx);ctx.close=async(...args)=>{await this.save();return close(...args);};
  ctx.once('close',()=>{clearInterval(timer);if(this.context===ctx){this.context=null;this.page=null;}});
  return ctx;
 }
 async cleanupStartupBlanks(keep,{temporary=false}={}){
  const blanks=this.startupBlanks||new Set();
  const hasAnchor=this.context?.pages().some(p=>p!==keep&&!p.isClosed()&&!blanks.has(p));
  const anchor=temporary&&!hasAnchor?[...blanks].find(p=>p!==keep&&!p.isClosed()&&p.url()==='about:blank'):null;
  for(const page of [...(this.startupBlanks||[])]){
   if(page===keep||page===anchor)continue;
   if(page.isClosed()||page.url()!=='about:blank'){this.startupBlanks.delete(page);continue;}
   try{
    const empty=await page.evaluate(()=>!document.title&&!document.body?.textContent?.trim()&&!document.querySelector('input,textarea,canvas,iframe'));
    if(empty&&page.url()==='about:blank')await page.close({runBeforeUnload:false});
    this.startupBlanks.delete(page);
   }catch{if(page.isClosed())this.startupBlanks.delete(page);}
  }
 }
 shouldMinimize(opts={}){
  if(!this.platform||this.platform==='xiaohongshu'||(this.platform&&this.platform.startsWith('ai-')))return false;
  return opts.forAuth===true||opts.minimized===false?false:this.options?.minimized===true||opts.minimized===true;
 }
 get nativeBoss() {
   return this.platform==='boss' && process.platform==='win32' && !this.options.headless;
 }
 get bossProfile() {
   return path.resolve(this.root,'BOSS授权浏览器'+(this.safeAccountSuffix?'--'+this.safeAccountSuffix:''));
 }
 async bossWindow(open=false, searchURL) {
   const profile=this.bossProfile;
   const args=['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',
     path.join(__dirname,'boss-window.ps1'),'-ProfilePath',profile];
   if(open){
     const network=await require('./browser-network.cjs').load(this.root);
     args.push('-ExecutablePath',await resolveSocialBrowserPath(),'-NetworkMode',network.mode);
     if(network.server)args.push('-ProxyServer',network.server);
     if(searchURL)args.push('-SearchURL',searchURL);
   }
   const {stdout}=await execFile('powershell.exe',args,{windowsHide:true,timeout:open?25000:6500});
   const status=stdout.trim();
   if(open){
     if(status==='profile-busy')throw Error('请先关闭 BOSS 专用授权窗口，再启动后台采集。也可选择直接采集当前搜索页。');
     if(status!==(searchURL?'started':'visible'))throw Error('未能确认 BOSS 直聘窗口可见，请检查浏览器。');
     return {message:searchURL?'已在独立浏览器打开职位搜索，请在网页中查看结果。':'已打开 BOSS 直聘独立窗口，请在窗口中完成登录。'};
   }
   const messages={
     'logged-in':'已检测到 BOSS 直聘账户入口。',
     'logged-out':'请在 BOSS 直聘独立窗口完成登录。',
     'closed':'独立浏览器未打开，请点击授权登录。',
     'unknown':'请在独立窗口确认登录状态，保持 BOSS 页面在前台后重新检测。'
   };
   return {status:Object.hasOwn(messages,status)?status:'unknown',message:messages[status]||messages.unknown,browserActive:status!=='closed'};
 }
 async open(targetUrl){
  if(this.opening)return this.opening;
  this.opening=(async()=>{
   if(this.nativeBoss)return this.bossWindow(true);
   for(let attempt=0;attempt<2;attempt++){
   try{
   const wasAlreadyOpen = Boolean(this.context);
   const ctx=await this.ready({forAuth:true,targetUrl:targetUrl||this.site});
   if(this.platform==='boss'){
     const existing=ctx.pages().find(isBossPage);
     this.page=existing||ctx.pages().find(p=>!p.isClosed()&&p.url()==='about:blank')||await ctx.newPage();
     if(!existing)await this.page.goto(this.site+'/web/user/?ka=header-login',{waitUntil:'commit',timeout:20000});
   }
   if(!this.page||this.page.isClosed())this.page=ctx.pages().find(p=>p.url().startsWith(this.site+'/'))||ctx.pages().find(p=>p.url()&&p.url()!=='about:blank')||ctx.pages()[0]||await ctx.newPage();
   const dest=targetUrl||this.site;
   const currentUrl=this.page.url()||'';
   const alreadyAtSite = currentUrl && currentUrl !== 'about:blank' && (currentUrl.startsWith(dest) || this.ownsCookie({ domain: (() => { try { return new URL(currentUrl).hostname; } catch { return ''; } })() }));
   if(this.platform!=='boss'&&!alreadyAtSite){
     try{await this.page.goto(dest,{waitUntil:'commit',timeout:15000});}catch(navErr){console.warn(`[${this.label}导航非致命提醒]`,navErr?.message);}
   }
   await this.page.bringToFront().catch(()=>{});
   if(wasAlreadyOpen){
     void this.showWindow().catch(()=>{});
     return {desktopUrl:process.env.STARMAP_BROWSER_DESKTOP||undefined,message:process.env.STARMAP_BROWSER_DESKTOP?'浏览器已打开，请进入浏览器桌面完成登录。':this.label+'浏览器已置前，请查看独立浏览器窗口。'};
   }
   await this.cleanupStartupBlanks(this.page).catch(()=>{});
   const restored=await showReader(this.page).catch(()=>false);
   await this.showWindow().catch(err=>console.warn('[置前窗口警告]',err?.message));
   return {desktopUrl:process.env.STARMAP_BROWSER_DESKTOP||undefined,message:process.env.STARMAP_BROWSER_DESKTOP?'浏览器已打开，请进入浏览器桌面完成登录。':restored?this.label+'浏览器已从最小化恢复。':this.label+'浏览器已置前，请查看独立浏览器窗口。'};
   }catch(error){
    if(attempt||!(/Target .*closed|has been closed|disconnected/i.test(error.message)))throw error;
    if(this.platform==='boss')throw error;
    if(this.context)await this.context.close().catch(()=>{});
    this.context=null;this.page=null;
   }
   }
  })();
  try{return await this.opening;}catch(error){throw new Error(this.label+'浏览器打开失败：'+String(error.message||error).split('\n')[0].slice(0,220),{cause:error});}finally{this.opening=null;}
 }
 async showWindow(){
  if(process.platform!=='win32'||this.options.headless)return;
  const port = this.debugPort;
  try{
   const {stdout}=await execFile('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'show-window.ps1'),'-ProfilePath',this.profile,'-Port',String(port)],{windowsHide:true,timeout:20000});
   if(stdout.trim()!=='visible')throw new Error('窗口可见性验证未通过');
  }catch(error){console.error('[独立浏览器窗口检测失败]',error);throw new Error('独立浏览器窗口未能显示，请重新打开授权浏览器后重试。');}
 }
 async diagnostics(){
  const pages=this.context?.pages()||[];
  return {connected:!!this.context,pages:await Promise.all(pages.map(async page=>{
   try{return await page.evaluate(()=>({url:location.origin+location.pathname,title:document.title,links:document.querySelectorAll('a[href*="/explore/"],a[href*="/search_result/"]').length,login:!!document.querySelector('input[type="password"],.login-container'),verification:/安全验证|滑块验证|访问频繁|请完成验证|网络异常/.test(document.body?.innerText||''),empty:!(document.body?.innerText||'').trim()}));}
   catch{return {status:'unavailable'};}
  }))};
 }
 async state(){
  if(this.nativeBoss)return this.bossWindow();
   const result=(status,message,extra={})=>({status,message,persistence:this.saveError?'error':'local',desktopUrl:process.env.STARMAP_BROWSER_DESKTOP||undefined,...extra});
  if(this.platform==='boss'){
    if(!this.context)return result('closed','独立浏览器未连接，请点击授权登录打开或重连。',{browserActive:false});
    const page=this.context.pages().find(isBossPage);
    if(!page)return result('unknown','尚未找到 BOSS 直聘页面，请检查浏览器窗口。',{browserActive:true});
    let timer;
    try{
      const status=await Promise.race([page.evaluate(inspectBossLogin),new Promise(resolve=>{timer=setTimeout(()=>resolve('unknown'),2000);})]);
      return result(status,status==='logged-in'?'已在 BOSS 直聘页面确认登录。':status==='logged-out'?'请在独立浏览器中完成登录。':'请检查页面是否正在加载或需要手动验证。',{browserActive:true});
    }catch{return result('unknown','页面正在切换，请稍后重新检测。',{browserActive:true});}
    finally{clearTimeout(timer);}
  }
  if (this.platform && this.platform.startsWith('ai-')) {
    if (!this.context) return result('unknown', '浏览器未连接，请打开浏览器验证当前登录状态。', {browserActive:false});
    const pages = this.context.pages();
    const page = [this.page, ...pages].find(p => p && !p.isClosed() && (p.url().startsWith(this.site + '/') || (this.platform === 'ai-gemini' && /^https:\/\/accounts\.google\.com\//.test(p.url()))));
    if (!page) return result('unknown', '未找到平台页面，请打开浏览器验证登录状态。', {browserActive:true});
    let timer;
    try {
      const status = await Promise.race([page.evaluate(inspectAiLogin), new Promise(resolve => { timer = setTimeout(() => resolve('unknown'), 2000); })]);
      if (status === 'logged-in') await this.save().catch(() => {});
      return result(status, status === 'logged-in' ? '已在当前页面确认登录。' : status === 'logged-out' ? '当前页面显示尚未登录。' : '无法确认登录状态，请打开浏览器检查。', {browserActive:true});
    } catch { return result('unknown', '页面切换中或连接异常，请重新检测。', {browserActive:true}); }
    finally { clearTimeout(timer); }
  }
   if(!this.context){
     const saved=await this.inspectSavedSession();
     if(saved&&saved.status==='logged-in'){
       const userText=saved.user?(' ('+saved.user+')'):'';
       return result('logged-in','授权状态：已检测到'+this.label+'登录态'+userText+'（本地持久化会话有效）',{user:saved.user,browserActive:false});
     }
     return result('closed','独立浏览器未打开，未检测到有效登录态；本地会话仍保留，请点击授权登录恢复浏览器。',{browserActive:false});
   }
   await this.save().catch(()=>{});
   const pages=this.context.pages();
   const matchSiteUrl=url=>this.platform==='x'?/^https:\/\/(?:www\.)?(?:x|twitter)\.com(?:\/|$)/.test(url):url.startsWith(this.site+'/');
   const page=[this.page,...pages].find(p=>p&&!p.isClosed()&&matchSiteUrl(p.url()));
   if(!page){
    const redirected=[this.page,...pages].find(p=>p&&!p.isClosed()&&/^https:\/\/www\.rednote\.com(?:\/|$)/.test(p.url()));
    if((!this.platform||this.platform==='xiaohongshu')&&redirected)return {...result('unknown','小红书国内站已跳转至国际站 rednote.com，本地保存的登录信息不能证明当前页面已登录。请检查网络出口或代理分流，恢复 www.xiaohongshu.com 后重新检测。'),reason:'site-redirect',browserActive:true};
    const saved=await this.inspectSavedSession();
    if(saved&&saved.status==='logged-in'){
      const userText=saved.user?(' ('+saved.user+')'):'';
      return result('logged-in','授权状态：已检测到'+this.label+'登录态'+userText+'（本地持久化会话有效）',{user:saved.user,browserActive:true});
    }
    if(!this.platform||this.platform==='xiaohongshu'){
     const redirected=[this.page,...pages].find(p=>p&&!p.isClosed()&&/^https:\/\/www\.rednote\.com(?:\/|$)/.test(p.url()));
     if(redirected)return {...result('unknown','小红书社区已跳转至国际站 rednote.com，国内站登录态无法在该页面验证。请检查网络出口或代理分流，让小红书国内站正常打开后重新检测；创作服务平台登录需单独验证。'),reason:'site-redirect',browserActive:true};
    }
    return result('unknown','尚未打开可检测的社区页面，请点击授权登录后等待页面加载；创作平台登录不代表社区已登录。',{browserActive:true});
   }
   let timer;
   try{
    const domInspector=this.platform==='github'?inspectGithubLogin:this.platform==='x'?inspectTwitterLogin:this.platform==='reddit'?inspectRedditLogin:this.platform==='wechat'?inspectWechatLogin:(this.platform&&this.platform.startsWith('ai-'))?inspectAiLogin:inspectLogin;
    const status=await Promise.race([page.evaluate(domInspector),new Promise(resolve=>{timer=setTimeout(()=>resolve('unknown'),2000);})]);
    if(status==='logged-in'){
      await this.save();
      const saved=await this.inspectSavedSession();
      const userText=saved?.user?(' ('+saved.user+')'):'';
      return result(status,this.saveError?'授权状态：已登录，但本地保存失败':'授权状态：已检测到'+this.label+'登录态'+userText,{user:saved?.user,browserActive:true});
    }
    if(status==='logged-out')return result(status,'授权状态：未登录',{browserActive:true});
    const saved=await this.inspectSavedSession();
    if(saved&&saved.status==='logged-in'){
      const userText=saved.user?(' ('+saved.user+')'):'';
      return result('logged-in','授权状态：已检测到'+this.label+'登录态'+userText+'（本地持久化会话有效）',{user:saved.user,browserActive:true});
    }
    return result('unknown','登录态暂无法检测，请等待社区页面加载完成，或在独立浏览器检查网络与验证提示后重新检测。',{browserActive:true});
   }catch{
    const saved=await this.inspectSavedSession();
    if(saved&&saved.status==='logged-in'){
      const userText=saved.user?(' ('+saved.user+')'):'';
      return result('logged-in','授权状态：已检测到'+this.label+'登录态'+userText+'（本地持久化会话有效）',{user:saved.user,browserActive:true});
    }
    return result('unknown','授权状态：页面切换中或连接异常',{browserActive:true});
   }
   finally{clearTimeout(timer);}
  }
  async hasSavedCookies(cookieSource) {
    try {
      const cookies = cookieSource ? await cookieSource.cookies() : JSON.parse(await fs.readFile(this.sessionFile, 'utf8')).cookies;
      if (!Array.isArray(cookies) || !cookies.length) return { hasCookies: false, cookiesCount: 0 };
      const now = Date.now() / 1000;
      const validCookies = cookies.filter(c => this.ownsCookie(c) && (c.expires === -1 || c.expires > now));
      if (!validCookies.length) return { hasCookies: false, cookiesCount: 0 };
      if (this.platform === 'ai-gemini') {
        const names = new Set(validCookies.map(c => c.name));
        const hasAuth = names.has('__Secure-1PSID') || names.has('__Secure-3PSID') || names.has('SID') || names.has('SAPISID');
        return { hasCookies: hasAuth, cookiesCount: validCookies.length };
      }
      return { hasCookies: validCookies.length > 0, cookiesCount: validCookies.length };
    } catch {
      return { hasCookies: false, cookiesCount: 0 };
    }
  }
  async fastOpen(targetUrl, { connectOnly = false } = {}) {
    if (process.platform !== 'win32' || this.options.headless || process.env.PLAYWRIGHT_FORCE_PERSISTENT) {
      return connectOnly ? null : this.open(targetUrl);
    }
    if (this.opening) return this.opening;
    this.opening = (async () => {
      await this.fastAttaching;
      const dest = targetUrl || this.site;
      // 1. 若上下文已在内存中，直接置前并按需导航，不重启浏览器
      if (this.context) {
        if (connectOnly) return true;
        try {
          const pages = this.context.pages().filter((p) => !p.isClosed());
          if (pages.length > 0) {
            this.page = pages.find((p) => p.url().startsWith(this.site + '/')) || pages.find((p) => p.url() && p.url() !== 'about:blank') || pages[0];
            const currentUrl = this.page.url() || '';
            const alreadyAtSite = currentUrl && currentUrl !== 'about:blank' && (currentUrl.startsWith(dest) || this.ownsCookie({ domain: (() => { try { return new URL(currentUrl).hostname; } catch { return ''; } })() }));
            if (!alreadyAtSite && dest !== 'about:blank') {
              this.page.goto(dest, { waitUntil: 'commit', timeout: 15000 }).catch(() => {});
            }
            await this.page.bringToFront().catch(() => {});
            void this.showWindow().catch(() => {});
            return { message: `${this.label}浏览器已置前，请查看独立浏览器窗口。` };
          }
        } catch {
          this.context = null;
          this.page = null;
        }
      }

      // 2. 重连时用配置目录记录的 WebSocket 路径确认浏览器身份。
      let port = this.debugPort;
      const activeEndpoint = await fs.readFile(path.join(this.profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
      const [, profilePort, socketPath] = /^(\d{1,5})\r?\n(\/devtools\/browser\/[a-f0-9-]+)\s*$/.exec(activeEndpoint) || [];
      if (profilePort) port = Number(profilePort);
      let alreadyListening = false;
      try {
        const probe = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(250) });
        if (probe.ok) {
          const info = await probe.json();
          alreadyListening = !socketPath || new URL(info.webSocketDebuggerUrl).pathname === socketPath;
        }
      } catch {}
      if (alreadyListening) {
        try {
          const browser = await connectNativeBrowser(chromium, `http://127.0.0.1:${port}`);
          const ctx = browser.contexts()[0] || await browser.newContext({ viewport: null, ...this.options });
          const pages = ctx.pages().filter((p) => !p.isClosed());
          const targetPage = pages.find((p) => p.url().startsWith(this.site + '/')) || pages[0];
          const isSameSite = targetPage && targetPage.url() && this.ownsCookie({ domain: (() => { try { return new URL(targetPage.url()).hostname; } catch { return ''; } })() });
          if (targetPage && (socketPath || isSameSite)) {
            this._resolvedPort = port;
            this.browser = browser;
            this.context = ctx;
            this.page = targetPage;
            if (!connectOnly) {
              if (!isSameSite && dest !== 'about:blank') targetPage.goto(dest, { waitUntil: 'commit', timeout: 15000 }).catch(() => {});
              await this.page.bringToFront().catch(() => {});
              void this.showWindow().catch(() => {});
            }
            this.timer = setInterval(() => this.save(), 1000);
            this.timer.unref?.();
            ctx.once('close', () => { clearInterval(this.timer); if (this.context === ctx) { this.context = null; this.page = null; this.browser = null; } });
            return { message: `${this.label}浏览器已恢复置前。` };
          }
          await browser.close().catch(() => {});
        } catch {}
      }
      if (connectOnly) return null;

      // 3. 让 Chromium 自行分配端口并直接打开目标地址。
      await fs.mkdir(this.root, { recursive: true });
      const isOverseasAi = ['ai-chatgpt', 'ai-gemini', 'ai-claude', 'ai-grok'].includes(this.platform);
      const networkConfig = (!this.platform || this.platform === 'xiaohongshu' || this.platform === 'x' || this.platform === 'reddit' || isOverseasAi || this.customSite)
        ? await require('./browser-network.cjs').load(this.root)
        : { mode: 'system', server: '' };
      const executablePath = await resolveSocialBrowserPath();
      const os = require('node:os');
      const crypto = require('node:crypto');
      const psScript = path.join(__dirname, 'launch-chrome.ps1');
      const tempCfg = path.join(os.tmpdir(), `social-chrome-${crypto.randomUUID()}.json`);
      await fs.writeFile(
        tempCfg,
        JSON.stringify({
          ExecutablePath: executablePath,
          ProfilePath: this.profile,
          QuickLaunch: true,
          Url: dest,
          Minimized: false,
          NetworkMode: networkConfig.mode,
          ProxyServer: networkConfig.server,
        }),
        'utf8'
      );
      try {
        const result = await execFile(
          'powershell.exe',
          ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', psScript, '-ConfigFile', tempCfg],
          { windowsHide: true, timeout: 45000 }
        );
        const started = /^SUCCESS:\d+:(\d+)\s*$/m.exec(result.stdout);
        if (!started) {
          throw new Error('原生浏览器启动未返回成功确认');
        }
        port = Number(started[1]);
        this._resolvedPort = port;
      } finally {
        await fs.unlink(tempCfg).catch(() => {});
      }

      // 后台异步挂载 CDP 会话与 Cookie 定时持久化，不阻塞按钮响应
      this.fastAttaching = (async () => {
        try {
          const browser = await connectNativeBrowser(chromium, `http://127.0.0.1:${port}`);
          const ctx = browser.contexts()[0];
          if (ctx) {
            this.browser = browser;
            this.context = ctx;
            this.page = ctx.pages()[0] || null;
            try { await ctx.addInitScript(STEALTH_INIT_SCRIPT); } catch {}
            try {
              const raw = await fs.readFile(this.sessionFile, 'utf8');
              const data = JSON.parse(raw);
              const current = await ctx.cookies();
              const key = (c) => [c.name, c.domain, c.path].join('\n');
              const existing = new Set(current.map(key));
              const cookies = (data.cookies || []).filter((c) => this.ownsCookie(c) && !existing.has(key(c)) && (c.expires === -1 || c.expires > Date.now() / 1000));
              if (cookies.length) await ctx.addCookies(cookies);
            } catch {}
            this.timer = setInterval(() => this.save(), 1000);
            this.timer.unref?.();
            browser.on('disconnected', () => { clearInterval(this.timer); if (this.context === ctx) { this.context = null; this.page = null; this.browser = null; } });
          }
        } catch {}
      })().finally(() => { this.fastAttaching = null; });

      return { message: `已拉起${this.label}独立浏览器窗口。` };
    })();
    try {
      return await this.opening;
    } finally {
      this.opening = null;
    }
  }
  async resetSession() {
    await this.close().catch(() => {});
    await fs.unlink(this.sessionFile).catch(() => {});
    await fs.rm(this.profile, { recursive: true, force: true }).catch(() => {});
  }
  async close(){await this.opening?.catch(()=>{});await this.fastAttaching;await this.save();if(this.context)await this.context.close();}
}
module.exports={SocialBrowser,inspectLogin,inspectAiLogin,connectNativeBrowser,AI_AGENT_CONFIGS,resolveSocialBrowserPath};
