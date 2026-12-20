'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {Pool,noteId,count,dateValue,config,screen}=require('./pool.cjs');
const {SocialAgent,choose}=require('./agent.cjs');
const URL1='https://www.xiaohongshu.com/explore/aaaaaaaaaaaaaaaaaaaaaaaa';
const URL2='https://www.xiaohongshu.com/explore/bbbbbbbbbbbbbbbbbbbbbbbb';
test('metrics, dates, thresholds and content preferences distinguish rejection from manual verification',()=>{
 assert.equal(count('1.2万'),12000);assert.equal(count('2,000'),2000);assert.equal(count('收藏'),null);assert.equal(count('0'),0);
 const now=new Date('2026-10-16T12:00:00+08:00');assert.ok(dateValue('昨天 上海',now));assert.equal(dateValue('02-30',now),null);
 const rules=config({topics:'AI，工具',minLikes:100,publishedAfter:'2026-10-01'}),note={title:'AI工具',preview:'内容',likes:200,collects:10,comments:3,publishedAt:'2026-10-15T00:00:00+08:00'};
 assert.equal(screen(note,rules,now).status,'pending');assert.equal(screen({...note,likes:1},rules,now).status,'ignored');
 assert.equal(screen({...note,collects:null},rules,now).status,'pending');assert.match(screen({...note,collects:null},rules,now).reason,/人工核验/);
 assert.equal(screen({...note,title:'Graphify',preview:''},rules,now).status,'pending');
 assert.equal(screen({...note,publishedAt:'2026-09-01'},rules,now).status,'ignored');
 assert.throws(()=>config({mode:'search'}),/关键词/);assert.throws(()=>noteId('https://evil.example/explore/aaaaaaaaaaaaaaaaaaaaaaaa'));
});
test('pool deduplicates note IDs, enforces approval, serializes writes and recovers interrupted work',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'social-pool-')),pool=new Pool(root);
 const created=await Promise.all([pool.visit(URL1,'标题'),pool.visit(URL1+'?xsec_token=test','重复')]);assert.equal(created.filter(Boolean).length,1);
 const id=noteId(URL1);await pool.update(id,{phase:null});
 await assert.rejects(pool.review(id,'done'),/不允许/);
 await pool.review(id,'queued','只提取正文',{body:true,comments:false});
 assert.ok(await pool.claim(id));assert.equal(await pool.claim(id),null);await assert.rejects(pool.review(id,'pending'),/不允许/);
 const restarted=new Pool(root);await restarted.recover();const saved=(await restarted.snapshot()).notes[0];assert.equal(saved.status,'queued');assert.equal(saved.phase,null);assert.equal(saved.instructions,'只提取正文');
 await restarted.review(id,'pending');await assert.rejects(restarted.review(id,'queued','',{body:false,comments:false}),/至少/);
 const incomplete=await restarted.visit(URL2,'旧记录');await restarted.update(incomplete.id,{phase:null,status:'ignored',preview:'',reason:'主题关键词未匹配'});
 assert.equal(await restarted.repairIncomplete(),1);assert.equal((await restarted.snapshot()).notes[0].status,'pending');assert.equal(await restarted.repairIncomplete(),0);
});

test('blank pages recover to the saved list and note state supplies delayed content with zero metrics',{timeout:15000},async()=>{
 const {SocialBrowser}=require('./browser.cjs'),{restoreList,readNote}=require('./agent.cjs');
 const browser=new SocialBrowser(await fs.mkdtemp(path.join(os.tmpdir(),'social-recover-')),{headless:true});
 try{
  const ctx=await browser.ready(),page=await ctx.newPage();let loads=0;
  await ctx.route('https://www.xiaohongshu.com/**',route=>{loads++;return route.fulfill({contentType:'text/html; charset=utf-8',body:'<div id="noteContainer"><div class="comment-item"><span class="like-wrapper"><span class="count">999999</span></span></div><h1 id="detail-title">Graphify</h1><div id="detail-desc"></div></div>'});});
  await restoreList(page,'https://www.xiaohongshu.com/explore');assert.equal(page.url(),'https://www.xiaohongshu.com/explore');await restoreList(page,'https://www.xiaohongshu.com/explore');assert.equal(loads,1);
  await page.goto(URL1);
  await page.evaluate(()=>{window.__INITIAL_STATE__={note:{noteDetailMap:{aaaaaaaaaaaaaaaaaaaaaaaa:{note:{desc:'AI工具内容',interactInfo:{likedCount:0,collectedCount:'12',commentCount:'3'}}}}}};});
  const note=await page.evaluate(readNote);assert.equal(note.preview,'AI工具内容');assert.equal(note.likesRaw,0);assert.equal(note.collectsRaw,'12');
 }finally{await browser.close();}
});
test('Laya cannot select an unlisted or low-confidence target or issue another operation',async()=>{
 const page={url:()=>URL1,title:async()=> '笔记'},items=[{ref:'one',role:'link',name:'AI'}];
 const response=answer=>async()=>({ok:true,json:async()=>answer});
 for(const answer of [{operation:'CLICK',target_ref:'other',confidence:1},{operation:'CLICK',target_ref:'one',confidence:0.2},{operation:'TYPE_TEXT',target_ref:'one',confidence:1}])await assert.rejects(choose(page,'点笔记',items,'CLICK','',response(answer)),/可靠/);
 assert.equal((await choose(page,'点笔记',items,'CLICK','',response({operation:'CLICK',target_ref:'one',confidence:0.95}))).target.ref,'one');
});
test('browser pipeline discovers, skips visited notes, waits for approval and extracts only queued links',{timeout:30000},async()=>{
 const {SocialBrowser}=require('./browser.cjs');const root=await fs.mkdtemp(path.join(os.tmpdir(),'social-agent-'));
 const browser=new SocialBrowser(root,{headless:true});
 try{
  const ctx=await browser.ready();
  let searched=false;
  await ctx.route('https://www.xiaohongshu.com/**',async route=>{
   const url=new URL(route.request().url());
   const home=`<input hidden id="search-input" placeholder="搜索小红书"><textarea aria-hidden="true" tabindex="-1" placeholder="搜索小红书" style="opacity:0.00001;position:absolute;z-index:-1"></textarea><a hidden href="https://www.xiaohongshu.com/explore/dddddddddddddddddddddddd"></a>
   <form hidden action="/search_result_ai" onsubmit="event.preventDefault();location.href=this.action+'?keyword='+encodeURIComponent(encodeURIComponent(this.elements.keyword.value))">
   <textarea id="search-input-in-feeds" name="keyword" placeholder="与电影夜奔" oninput="const replacement=this.cloneNode();replacement.value=this.value;replacement.removeAttribute('data-social-ref');this.replaceWith(replacement)" onkeydown="if(event.key==='Enter'){event.preventDefault();this.form.requestSubmit()}"></textarea></form>
   <script>setTimeout(()=>document.querySelector('form').hidden=false,150)</script><a href="${URL1}">AI工具教程</a><a href="${URL2}">其他笔记</a>`;
   if(url.pathname==='/search_result_ai')searched=decodeURIComponent(url.searchParams.get('keyword'))==='A股';
   const note='<div id="noteContainer"><div class="comment-item"><span class="like-wrapper"><span class="count">999999</span></span></div><h1 id="detail-title">'+(url.href===URL1?'AI工具教程':'其他笔记')+'</h1><div id="detail-desc">AI工具的正文与操作说明</div><div class="like-wrapper"><span class="count">'+(url.href===URL1?'1000':'2')+'</span></div><div class="collect-wrapper"><span class="count">300</span></div><div class="chat-wrapper"><span class="count">20</span></div><span class="date">2026-10-15</span><div class="comments-container"><div class="comment-item" id="comment-1"><div class="content">第一条评论</div></div></div></div>';
   await route.fulfill({contentType:'text/html; charset=utf-8',body:url.pathname==='/explore'?home:url.pathname==='/search_result_ai'?'<a href="https://www.xiaohongshu.com/explore/cccccccccccccccccccccccc">搜索结果</a>':note});
  });
  browser.state=async()=>({status:'logged-in'});
  const decisions=[];
  let first=true;
  const agent=new SocialAgent(browser,{score:async()=>({status:'scored',score:75}),choose:async(page,goal,items,operation)=>{decisions.push(operation);if(first&&operation==='CLICK'){first=false;throw Error('Laya未能可靠识别目标（低置信度）');}return {target:items[0],confidence:0.99};}});
  await agent.start('discover',{limit:2,minLikes:100,topics:'AI'});await agent.work;
  assert.equal(agent.task.status,'done');
  assert.ok(agent.task.logs.some(log=>log.message.includes('只读链接规则')));
  let snapshot=await agent.state();assert.equal(snapshot.notes.length,2);
  const approved=snapshot.notes.find(n=>n.id===noteId(URL1));assert.equal(approved.status,'pending');assert.equal(approved.likes,1000);assert.equal(snapshot.notes.find(n=>n.id===noteId(URL2)).status,'ignored');
  await agent.start('extract');await agent.work;assert.equal((await agent.state()).notes.find(n=>n.id===approved.id).result,undefined);
  await agent.pool.review(approved.id,'queued','提取正文和可见评论',{body:true,comments:true});
  await agent.start('extract');await agent.work;snapshot=await agent.state();
  assert.equal(agent.task.status,'done');const result=snapshot.notes.find(n=>n.id===approved.id);assert.equal(result.status,'done');assert.match(result.result.body,/正文/);assert.equal(result.result.comments.length,1);assert.ok(decisions.includes('SCROLL_DOWN'));
  assert.equal(ctx.pages().length,1); // Original blank tab is preserved.
  assert.equal((await agent.pool.visit(URL1,'重复')),null);
  await agent.start('discover',{mode:'search',keyword:'A股',limit:1});await agent.work;
  assert.equal(agent.task.status,'done');assert.equal(searched,true);assert.equal((await agent.state()).notes.length,3);
 }finally{await browser.close();}
});

test('feed traversal closes overlays outside the card without reloading or reordering',{timeout:15000},async()=>{
 const {SocialBrowser}=require('./browser.cjs');
 const browser=new SocialBrowser(await fs.mkdtemp(path.join(os.tmpdir(),'social-overlay-')),{headless:true});
 try{
  const ctx=await browser.ready();let loads=0;
  const html=`<div id="app"></div><div class="note-container" style="width:100px;height:50px">列表容器</div><a href="${URL1}" data-title="旅行">旅行</a><a href="${URL2}" data-title="AI教程">AI教程</a><a href="${URL2}">重复入口</a>
  <script>window.__INITIAL_STATE__={};setTimeout(()=>{document.querySelectorAll('a').forEach(a=>a.onclick=e=>{e.preventDefault();history.pushState({},'',a.href);const m=document.createElement('div');m.className='note-detail-mask';m.style='position:fixed;inset:0;background:#0004;z-index:100';m.innerHTML='<div id="noteContainer" style="position:absolute;left:100px;top:100px;width:500px;height:300px;background:white"><h1 id="detail-title">'+a.dataset.title+'</h1><div id="detail-desc">'+a.dataset.title+'内容</div></div>';m.onclick=e=>{if(e.target===m){m.style.visibility='hidden';history.replaceState({},'',"/explore");}};document.body.append(m);});document.querySelector('#app').__vue_app__={};},300);</script>`;
  await ctx.route('https://www.xiaohongshu.com/**',route=>{loads++;return route.fulfill({contentType:'text/html; charset=utf-8',body:html});});
  browser.state=async()=>({status:'logged-in'});const order=[];
  const agent=new SocialAgent(browser,{score:async()=>({status:'scored',score:75}),choose:async(p,g,items)=>{order.push(items[0].href);await p.evaluate(()=>document.querySelectorAll('[data-social-ref]').forEach(e=>e.removeAttribute('data-social-ref')));return {target:items[0],confidence:0.99};}});
  await agent.start('discover',{topics:'AI',limit:3});await agent.work;
  assert.equal(agent.task.status,'done',agent.task.error);assert.deepEqual(order,[URL1,URL2]);assert.equal(loads,1);
  const notes=(await agent.state()).notes;assert.equal(notes.length,2);assert.equal(notes.find(n=>n.id===noteId(URL1)).status,'ignored');assert.equal(notes.find(n=>n.id===noteId(URL2)).status,'pending');
 }finally{await browser.close();}
});

for(const recovery of ['escape','history','blocked']){
 test(`moving and rerendered close buttons recover via ${recovery} without losing saved notes`,{timeout:20000},async()=>{
  const {SocialBrowser}=require('./browser.cjs');
  const browser=new SocialBrowser(await fs.mkdtemp(path.join(os.tmpdir(),'social-moving-close-')),{headless:true});
  try{
   const ctx=await browser.ready();let loads=0;
   const html=`<style>@keyframes moving{from{transform:translateX(0)}to{transform:translateX(200px)}}.close-circle{position:absolute;top:10px;left:10px;width:40px;height:40px;animation:moving .2s infinite alternate}</style>
   <a href="${URL1}">AI教程一</a><a href="${URL2}">AI教程二</a>
   <script>
   let active,timer;
   function dismiss(){if(active){active.remove();active=null;clearInterval(timer);}}
   window.addEventListener('popstate',()=>{if('${recovery}'==='history')dismiss();});
   window.addEventListener('keydown',e=>{if(e.key==='Escape'&&'${recovery}'==='escape'){dismiss();history.replaceState({},'','/explore');}});
   document.querySelectorAll('a').forEach(a=>a.onclick=e=>{e.preventDefault();history.pushState({},'',a.href);active=document.createElement('div');active.className='note-detail-mask';active.style='position:fixed;inset:0;background:#0004';active.innerHTML='<button class="close-circle">关闭</button><div id="noteContainer"><h1 id="detail-title">'+a.textContent+'</h1><div id="detail-desc">AI工具内容</div></div>';document.body.append(active);timer=setInterval(()=>{const b=active?.querySelector('.close-circle');if(b)b.replaceWith(b.cloneNode(true));},40);});
   </script>`;
   await ctx.route('https://www.xiaohongshu.com/**',route=>{loads++;return route.fulfill({contentType:'text/html; charset=utf-8',body:html});});
   browser.state=async()=>({status:'logged-in'});
   const agent=new SocialAgent(browser,{score:async()=>({status:'scored',score:75}),choose:async(p,g,items)=>({target:items[0],confidence:.99})});
   await agent.start('discover',{topics:'AI',limit:2});await agent.work;
   const state=await agent.state();
   if(recovery==='blocked'){
    assert.equal(agent.task.status,'failed');assert.match(agent.task.error,/笔记详情未能关闭/);assert.doesNotMatch(agent.task.error,/locator\.click|Call log|\u001b/);
    assert.equal(state.notes.length,1);assert.equal(state.notes[0].preview,'AI工具内容');
   }else{
    assert.equal(agent.task.status,'done',agent.task.error);assert.equal(state.notes.length,2);assert.equal(loads,1);
    assert.ok(state.notes.every(n=>n.preview==='AI工具内容'));
   }
  }finally{await browser.close();}
 });
}
