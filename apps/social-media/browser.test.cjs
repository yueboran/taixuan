'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {SocialBrowser}=require('./browser.cjs');
test('BOSS and Xiaohongshu use separate debugging ports',()=>{
 const social=new SocialBrowser(),boss=new SocialBrowser();boss.platform='boss';
 assert.equal(social.debugPort,43830);assert.equal(boss.debugPort,43835);
 boss.options.debugPort=45001;assert.equal(boss.debugPort,45001);
});
test('all supported social platforms use distinct debugging ports and profiles',()=>{
 const platforms=['xiaohongshu','github','1688','xianyu','x','boss'];
 const browsers=platforms.map(platform=>{const b=new SocialBrowser();b.platform=platform;return b;});
 assert.equal(new Set(browsers.map(b=>b.debugPort)).size,platforms.length);
 assert.equal(new Set(browsers.map(b=>b.profile)).size,platforms.length);
 assert.ok(browsers.every(b=>b.debugPort!==43829));
});
test('Xiaohongshu always starts visibly while other platform preferences remain configurable',()=>{
 const browser=new SocialBrowser(undefined,{minimized:true});
 assert.equal(browser.shouldMinimize(),false);assert.equal(browser.shouldMinimize({minimized:true}),false);
 browser.platform='xiaohongshu';assert.equal(browser.shouldMinimize({minimized:true}),false);
 browser.platform='github';assert.equal(browser.shouldMinimize(),true);assert.equal(browser.shouldMinimize({forAuth:true}),false);
});

test('international redirect is diagnosed without claiming domestic login or losing its saved session',async()=>{
 const service=new SocialBrowser();let saved=false;
 const page={isClosed:()=>false,url:()=> 'https://www.rednote.com/',evaluate:async()=>{throw Error('must not inspect another site as domestic login');}};
 service.context={pages:()=>[page]};service.page=page;service.save=async()=>{saved=true;};
 const state=await service.state();
 assert.equal(state.status,'unknown');assert.equal(state.reason,'site-redirect');
 assert.match(state.message,/rednote\.com/);assert.doesNotMatch(state.message,/授权状态：未登录/);
 assert.equal(saved,false);
});
test('international redirect takes precedence over a saved domestic login',async()=>{
 const service=new SocialBrowser();service.inspectSavedSession=async()=>({status:'logged-in'});
 service.context={pages:()=>[{isClosed:()=>false,url:()=> 'https://www.rednote.com/'}]};
 const state=await service.state();assert.equal(state.status,'unknown');assert.equal(state.reason,'site-redirect');assert.match(state.message,/rednote/);
});

test('loading and creator-only pages do not report domestic login expiration',async()=>{
 const service=new SocialBrowser();service.inspectSavedSession=async()=>null;
 const page={isClosed:()=>false,url:()=>service.site+'/explore',evaluate:async()=> 'unknown'};
 service.context={pages:()=>[page]};service.page=page;
 assert.match((await service.state()).message,/检测|加载/);
 page.url=()=> 'https://creator.xiaohongshu.com/home';
 assert.match((await service.state()).message,/社区/);
});

test('a connected page without a visible window is reopened once; persistent display errors fail',async()=>{
 const service=new SocialBrowser();let opens=0,shows=0,closes=0;
 service.ready=async()=>{opens++;service.context={pages:()=>[],close:async()=>{closes++;}};service.page={isClosed:()=>false,url:()=>service.site+'/',context:()=>({newCDPSession:async()=>{throw Error('unsupported');}}),bringToFront:async()=>{}};return service.context;};
 service.showWindow=async()=>{if(++shows===1)throw Error('window not visible');};
 await service.open();assert.equal(opens,2);assert.equal(closes,1);assert.equal(shows,2);
 service.showWindow=async()=>{throw Error('window not visible');};
 await assert.rejects(service.open(),/浏览器打开失败/);
});
test('Xiaohongshu opens once, detects real page signals and restores a session after native close',{timeout:30000},async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'social-browser-'));
 let service=new SocialBrowser(root,{headless:true});
 try{
  assert.equal((await service.state()).status,'closed');
  const ctx=await service.ready();
  await ctx.route('https://www.xiaohongshu.com/**',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:'<button class="login-btn">登录</button>'}));
  await Promise.all([service.open(),service.open()]);
  await service.page.locator('.login-btn').waitFor();
  assert.equal(ctx.pages().length,1);
  assert.equal((await service.state()).status,'logged-out');
  await service.page.setContent('<a href="/user/profile/testaccount">我</a>');
  assert.equal((await service.state()).status,'logged-in');
  await ctx.addCookies([{name:'session_test',value:'fixture',domain:'.xiaohongshu.com',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await service.page.evaluate(()=>localStorage.setItem('fixture','retained'));
  await service.save();
  const closed=new Promise(resolve=>ctx.once('close',resolve));
  const cdp=await ctx.newCDPSession(service.page);await cdp.send('Browser.close').catch(()=>{});await closed;
  service=new SocialBrowser(root,{headless:true});
  const restored=await service.ready();
  assert.equal((await restored.cookies()).find(c=>c.name==='session_test')?.value,'fixture');
  await restored.route('https://www.xiaohongshu.com/**',route=>route.fulfill({body:'<p>加载中</p>',contentType:'text/html'}));
  await service.open();
  assert.equal(await service.page.evaluate(()=>localStorage.getItem('fixture')),'retained');
  assert.equal((await service.state()).status,'unknown');
  await restored.clearCookies();await service.save();await service.close();
  service=new SocialBrowser(root,{headless:true});
  assert.equal((await(await service.ready()).cookies()).some(c=>c.name==='session_test'),false);
 }finally{await service.close();}
});
test('local middleware refuses foreign origins and requests without workspace header',async()=>{
 process.env.SOCIAL_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'social-host-'));
 const {middleware}=require('./host.cjs');
 const invoke=req=>new Promise(resolve=>middleware(req,{writeHead(code){this.code=code;},end(body){resolve({code:this.code,body:JSON.parse(body)});}},()=>resolve({next:true})));
 assert.equal((await invoke({url:'/other',headers:{}})).next,true);
 for(const headers of [{host:'localhost:3000'},{host:'evil.example','x-social-request':'1'},{host:'localhost:3000','x-social-request':'1',origin:'https://evil.example'}])assert.equal((await invoke({url:'/social-app/api/state',method:'GET',headers})).code,403);
 const result=await invoke({url:'/social-app/api/state',method:'GET',headers:{host:'localhost:3000','x-social-request':'1'}});
 assert.equal(result.code,200);assert.equal(result.body.status,'closed');

});
test('opening restores an existing minimized browser window',{timeout:30000},async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'social-window-'));
 const portServer=require('node:net').createServer();
 await new Promise(resolve=>portServer.listen(0,'127.0.0.1',resolve));
 const debugPort=portServer.address().port;
 await new Promise(resolve=>portServer.close(resolve));
 const service=new SocialBrowser(root,{debugPort});
 try{
  const ctx=await service.ready();
  await ctx.route('https://www.xiaohongshu.com/**',r=>r.fulfill({body:'<p>fixture</p>'}));
  await service.open();
  const initialPageCount=ctx.pages().length;
  const page=service.page,session=await ctx.newCDPSession(page);
  const {windowId}=await session.send('Browser.getWindowForTarget');
  await session.send('Browser.setWindowBounds',{windowId,bounds:{windowState:'minimized'}});
  assert.equal((await session.send('Browser.getWindowBounds',{windowId})).bounds.windowState,'minimized');
  const result=await service.open();
  assert.ok(['normal','maximized'].includes((await session.send('Browser.getWindowBounds',{windowId})).bounds.windowState));
  assert.equal(service.page,page);assert.equal(ctx.pages().length,initialPageCount);
  assert.match(result.message,/恢复/);
  await session.detach();
 }finally{await service.close();}
});

test('GitHub keeps separate cookies and local storage across browser restarts',{timeout:30000},async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'github-browser-'));
 const make=()=>{const service=new SocialBrowser(root,{headless:true});service.platform='github';return service;};
 let service=make();
 try{
  const ctx=await service.ready();await ctx.route('https://github.com/**',r=>r.fulfill({contentType:'text/html',body:'<a href="/login">Sign in</a>'}));
  await service.open();assert.equal((await service.state()).status,'logged-out');
  await service.page.setContent('<meta name="user-login" content="fixture-user">');assert.equal((await service.state()).status,'logged-in');
  await ctx.addCookies([{name:'fixture_session',value:'test-only',domain:'.github.com',path:'/',httpOnly:true,secure:true,sameSite:'Lax'},{name:'other_platform',value:'must-not-save',domain:'.xiaohongshu.com',path:'/'}]);
  await service.page.evaluate(()=>localStorage.setItem('github-fixture','retained'));
  await service.close();
  const saved=JSON.parse(await fs.readFile(path.join(root,'github-session.json'),'utf8'));assert.equal(saved.cookies.length,1);assert.equal(saved.cookies[0].name,'fixture_session');
  service=make();const next=await service.ready();assert.equal((await next.cookies()).some(c=>c.name==='fixture_session'),true);
  await next.route('https://github.com/**',r=>r.fulfill({contentType:'text/html',body:'<body class="logged-in">GitHub</body>'}));await service.open();
  assert.equal(await service.page.evaluate(()=>localStorage.getItem('github-fixture')),'retained');assert.equal((await service.state()).status,'logged-in');
  assert.notEqual(service.profile,new SocialBrowser(root).profile);
  await next.clearCookies();await service.close();service=make();assert.equal((await(await service.ready()).cookies()).some(c=>c.name==='fixture_session'),false);
 }finally{await service.close();}
});
test('AI status requires current page evidence even with a saved session',async()=>{
 const service=new SocialBrowser();service.platform='ai-gemini';service.inspectSavedSession=async()=>({status:'logged-in'});
 assert.equal((await service.state()).status,'unknown');
 const page={isClosed:()=>false,url:()=>service.site+'/app',evaluate:async()=> 'logged-out'};
 service.context={pages:()=>[page]};service.page=page;service.save=async()=>{};
 assert.equal((await service.state()).status,'logged-out');
 page.evaluate=async()=> 'unknown';assert.equal((await service.state()).status,'unknown');
 page.evaluate=async()=>{throw Error('disconnected')};assert.equal((await service.state()).status,'unknown');
 page.evaluate=async()=> 'logged-in';assert.equal((await service.state()).status,'logged-in');
});
