'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {buildBook,esc}=require('../lib/book.cjs');
const {scanCanvasLines,recoverParagraphs}=require('../lib/weread-paragraphs.cjs');
function parseWereadSource(input){
 let u;try{u=new URL(String(input).trim());}catch{throw new Error('请输入完整的微信读书阅读网址。');}
 const m=u.pathname.match(/^\/web\/reader\/([a-zA-Z0-9]{24,160})\/?$/);
 if(u.protocol!=='https:'||u.hostname!=='weread.qq.com'||u.port||u.username||u.password||!m||!m[1].includes('k'))throw new Error('请填写 https://weread.qq.com/web/reader/… 格式的阅读链接。');
 return {kind:'weread',url:u.origin+u.pathname,bookId:m[1].split('k')[0],chapter:1,wereadDirectoryVersion:2};
}
const normalize=text=>String(text).replace(/[\u200b\ufeff]/g,'');
function appendFragment(merged,raw){
 if(!raw||[...raw].length>500)throw new Error('官方复制必须返回1—500个字符。');
 const text=normalize(raw);if(!text.trim())throw new Error('复制结果为空。');let overlap=0;
 if(merged){for(let n=Math.min(merged.length,text.length);n>=12;n--)if(merged.endsWith(text.slice(0,n))){overlap=n;break;}if(!overlap)throw new Error('复制片段无法精确衔接，已停止，避免漏字或重复。');}
 return {text:merged+text.slice(overlap),overlap};
}
function previewOnly(text){return text.length<500&&/(?:\.{3}|…)\s*$/.test(text);}
async function assertBook(page,source){let actual;try{actual=parseWereadSource(page.url());}catch{}if(!actual||actual.bookId!==source.bookId)throw new Error('阅读浏览器中的书籍与输入链接不一致，请重新打开该书。');}
async function openCatalog(page){
 // WeRead renders its toolbar before chapter initialization; clicks made while
 // the full-page loading layer is visible are ignored by the website.
 try{await page.waitForFunction(()=>![...document.querySelectorAll('.readerChapterContentLoading')].some(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden';}),null,{timeout:90000});}
 catch{throw new Error('微信读书正文仍在加载，请待阅读窗口中的加载动画结束后重试。');}
 const items=page.locator('.readerCatalog_list_item');
 for(let attempt=0;attempt<3;attempt++){
  if(await items.first().isVisible())return items;
  await page.getByRole('button',{name:'目录',exact:true}).click();
  try{await items.first().waitFor({state:'visible',timeout:4000});return items;}catch{await page.waitForTimeout(400);}
 }
 throw new Error('目录尚未展开，请等阅读页加载完成后重试读取目录。');
}
async function readWereadCatalog(engine,url){
 const source=parseWereadSource(url),p=engine.reader;
 if(!p||p.isClosed())throw new Error('请先打开微信读书阅读浏览器。');
 if(engine.current||engine.opening)throw new Error('请等待当前任务完成或暂停。');
 await assertBook(p,source);
 // Directory labels are ordinary page DOM even while the drawer is collapsed.
 // Reading them must not depend on the first off-screen item becoming visible.
 try{await p.waitForFunction(()=>document.querySelectorAll('.readerCatalog_list_item').length>0,null,{timeout:30000});}catch{throw new Error('微信读书目录尚未加载，请确认阅读窗口已打开该书。');}
 const items=p.locator('.readerCatalog_list_item');
 const rawEntries=await items.evaluateAll(els=>els.map((el,index)=>({index,number:index+1,title:(el.querySelector('.readerCatalog_list_item_title_text')||el).textContent.replace(/\+\s*书签/g,'').trim(),selected:el.classList.contains('readerCatalog_list_item_selected')})));
 const entries=rawEntries.filter(e=>!/^(?:扉页|封面|封底|书籍封面)$/.test(e.title)).map((e,i)=>({...e,number:i+1}));
 if(!entries.length||entries.some(x=>!x.title))throw new Error('微信读书没有返回有效目录。');
 const selected=entries.find(x=>x.selected)?.number||1;
 await p.mouse.click(50,180);
 return {title:(await p.title()).split(' - ')[0],total:entries.length,current:selected,chapters:entries};
}
class WereadReader{
 constructor(engine,job){this.engine=engine;this.job=job;this.page=engine.reader;this.inbox=null;}
 async setup(){
  const p=this.page;await assertBook(p,this.job);await p.setViewportSize({width:1100,height:900});
  await p.waitForFunction(()=>document.querySelector('.readerControls'),null,{timeout:30000});
  if(await p.locator('.wr_horizontalReader').count()){
   // The official mode switch can reload the document. Do not start selection
   // in its old execution context while that navigation is still pending.
   const switched=p.waitForEvent('framenavigated',{predicate:f=>f===p.mainFrame(),timeout:3000}).catch(()=>null);
   await p.locator('button.isHorizontalReader').click();await switched;
   await p.waitForLoadState('domcontentloaded');
   try{await p.waitForFunction(()=>!document.querySelector('.wr_horizontalReader')&&!!document.querySelector('.readerControls'),null,{timeout:90000});}catch{throw new Error('微信读书尚未完成上下滚动模式切换，请保持阅读窗口打开后继续任务。');}
  }
  this.inbox=await p.context().newPage();await this.inbox.setContent('<meta charset="utf-8"><title>拾卷本地正文接收区</title><textarea aria-label="本地正文接收区"></textarea>');
  await p.bringToFront();
 }
 async navigate(entry){
  const p=this.page;await assertBook(p,this.job);const items=await openCatalog(p);
  const item=items.nth(entry.index);
  try{await item.waitFor({state:'visible',timeout:8000});}catch{throw new Error('所选目录项未展开：'+entry.title+'。请保留阅读窗口后继续任务。');}const title=await item.evaluate(el=>(el.querySelector('.readerCatalog_list_item_title_text')||el).textContent.replace(/\+\s*书签/g,'').trim());
  if(title!==entry.title)throw new Error('目录发生变化，请重新读取目录并新建任务。');
  await item.click();await p.mouse.click(50,180);await p.waitForFunction(title=>document.title.includes(title),entry.title,{timeout:45000});
  await p.waitForFunction(()=>[...document.querySelectorAll('.readerChapterContent canvas')].some(c=>c.getBoundingClientRect().height>10)&&![...document.querySelectorAll('.readerChapterContentLoading')].some(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0;})||/试读结束|登录后获得专属福利/.test(document.body.innerText),null,{timeout:45000});
  await p.waitForTimeout(500);
  if(await this.restricted())throw new Error('当前章节显示试读结束或登录入口；只保存完整可读正文，不保存试读片段。');
  await p.evaluate(()=>document.fonts.ready);await p.keyboard.press('Control+Home');await p.waitForTimeout(350);
 }
 async restricted(){return this.page.evaluate(()=>/试读结束|登录后获得专属福利/.test(document.body.innerText));}
 async layout(){return this.page.evaluate(()=>({height:innerHeight,rects:[...document.querySelectorAll('.readerChapterContent canvas')].filter(c=>{const r=c.getBoundingClientRect();return r.width>10&&r.height>10;}).map(c=>{const r=c.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top+scrollY,bottom:r.bottom+scrollY};})}));}
 async paragraphLines(){return this.page.evaluate(scanCanvasLines);}
 async copy(start,stop,left,right){
  const p=this.page,box=this.inbox.locator('textarea'),sentinel='SHIJUAN_'+crypto.randomUUID();
  await this.inbox.bringToFront();await box.fill(sentinel);await box.press('Control+A');await box.press('Control+C');
  let copied=false;
  for(let recovery=0;recovery<2&&!copied;recovery++){
   if(this.engine.stopRequested)throw new Error('已请求暂停。');
   await p.bringToFront();
   // Native window changes or another CDP client can clear the viewport override.
   // Restore the chapter's reading width before reusing document coordinates.
   const view=await p.evaluate(()=>({width:innerWidth,height:innerHeight}));
   if(view.width!==1100||view.height!==900){
    await p.setViewportSize({width:1100,height:900});
    await p.waitForFunction(()=>innerWidth===1100&&innerHeight===900,null,{timeout:5000});
    await p.waitForTimeout(300);
   }
   await p.keyboard.press('Escape');await p.mouse.click(12,180);
   // Wheel animation could keep moving the page during the drag. Instant scroll
   // and animation-frame settling make the document-to-viewport conversion exact.
   await p.evaluate(top=>window.scrollTo({top,behavior:'instant'}),Math.max(0,start-180));
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   for(const shift of [0,-8,8,-18,18,-30,30]){
    if(this.engine.stopRequested)throw new Error('已请求暂停。');
    await p.mouse.click(12,180);
    const y=await p.evaluate(()=>scrollY);
    await p.mouse.move(left,start-y+shift);await p.mouse.down();await p.mouse.move(right,stop-y,{steps:16});await p.mouse.up();
    try{await p.getByRole('button',{name:'复制',exact:true}).click({timeout:900});copied=true;break;}catch{}
   }
  }
  if(!copied){
   if(this.engine.jobsDir&&this.job.id){
    const view=await p.evaluate(()=>({width:innerWidth,height:innerHeight,scrollY,focused:document.hasFocus(),visibility:document.visibilityState,canvas:[...document.querySelectorAll('.readerChapterContent canvas')].map(c=>c.getBoundingClientRect().toJSON())}));
    await fs.writeFile(path.join(this.engine.jobsDir,this.job.id,'微信读书_复制失败诊断.json'),JSON.stringify({at:new Date().toISOString(),chapter:this.job.progress?.chapter,segment:(this.job.progress?.paragraph||0)+1,start,stop,left,right,recoveryAttempts:2,view},null,2)).catch(()=>{});
   }
   throw new Error('复制菜单未出现：已恢复阅读尺寸并重新定位2次，本段未跳过，已完成章节保留。');
  }
  await this.inbox.bringToFront();await box.fill('');await box.press('Control+V');const text=await box.inputValue();
  if(!text||text===sentinel)throw new Error('系统剪贴板未收到官方复制文字，已停止，未保存空白正文。');
  return text;
 }
 async tailEnd(){await this.page.bringToFront();await this.page.keyboard.press('Control+End');await this.page.waitForTimeout(600);const l=await this.layout();return Math.max(...l.rects.map(r=>r.bottom))-2;}
 async imagePage(entry,dir){
  if(!/^(?:扉页|封面|封底|书籍封面)$/.test(entry.title))return null;
  const images=await this.page.locator('.readerChapterContent img').evaluateAll(els=>els.map(e=>({url:e.currentSrc||e.src,alt:e.alt||'封面'})).filter(e=>/^https?:/.test(e.url)));
  if(!images.length)throw new Error('目录第'+entry.number+'项为图片扉页，但未取得原始图片；请从正文目录项开始，不能用截图冒充原图。');
  const assets=[],content=[];await fs.mkdir(path.join(dir,'assets'),{recursive:true});
  for(const [i,image] of images.entries()){
   const r=await this.page.context().request.get(image.url,{timeout:45000});const mime=(r.headers()['content-type']||'').split(';')[0],ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'})[mime];
   if(!r.ok()||!ext)throw new Error('扉页原始图片未能下载，已停止，避免保存空白页。');
   const data=await r.body();if(!data.length)throw new Error('扉页图片为空。');const file='assets/weread-'+entry.number+'-'+i+'.'+ext;await fs.writeFile(path.join(dir,file),data);assets.push({file,mime});content.push('<img src="'+file+'" alt="'+esc(image.alt)+'"/>');
  }
  return {number:entry.number,title:entry.title,text:[],content,assets,images:[],encrypted:false,evidence:[{source:'weread-original-image',count:assets.length}]};
 }
 async close(){await this.inbox?.close().catch(()=>{});}
}
async function collectChapter(reader,engine,job,entry,saveFragment){
 await reader.navigate(entry);if(reader.imagePage){const image=await reader.imagePage(entry,path.join(engine.jobsDir,job.id));if(image)return image;}const layout=await reader.layout();
 if(!layout.rects.length)throw new Error('当前页没有可选择的文字画布，不能以截图代替正文。');
 const first=Math.min(...layout.rects.map(r=>r.top))+2,left=Math.min(...layout.rects.map(r=>r.left))+1,right=Math.max(...layout.rects.map(r=>r.right))-1;
 let end=Math.max(...layout.rects.map(r=>r.bottom))-2,start=first,text='',retries=0,seq=0,lastStop=0;
 const fragments=[];
 while(start<end){
  if(engine.stopRequested)return null;
  const stop=Math.min(start+370,end);let raw;try{raw=await reader.copy(start,stop,left,right);}catch(e){if(engine.stopRequested)return null;throw e;}
  let result;try{result=appendFragment(text,raw);}catch(e){
   if(text&&[...raw].length<=500&&retries++<2){start=Math.max(first,start-120);continue;}throw e;
  }
  retries=0;text=result.text;
  const fragment={chapter:entry.number,segment:++seq,raw,overlap:result.overlap,start,stop};fragments.push(fragment);await saveFragment(fragment);
  job.progress={chapter:entry.number,paragraph:seq,total:Math.max(seq,Math.ceil((end-first)/230))};job.message=`微信读书 · ${entry.title} · 已拼接 ${text.length} 字（第 ${seq} 段）`;
  if(stop>=end){const actual=await reader.tailEnd();if(!Number.isFinite(actual))throw new Error('章尾画布不可见，不能确认正文完整。');if(actual>end+1){end=actual;lastStop=stop;start=stop-140;continue;}break;}
  if(stop<=lastStop)throw new Error('复制位置没有前进，已停止以避免重复。');lastStop=stop;start=stop-140;
 }
 if(!seq||!text.trim())throw new Error('未取得正文，本章未标记为完成。');
 if(previewOnly(text))throw new Error('当前章节只有短试读片段；按设置不保存试读，已停止并保留此前完整章节。');
 const chapter=require('../lib/chapter-titles.cjs').normalizeChapterTitles({number:entry.number,title:entry.title,text:[text],content:['<p>'+esc(text)+'</p>'],assets:[],images:[],encrypted:false,evidence:[{source:'weread-official-copy',segments:seq,maxCopy:Math.max(...fragments.map(f=>[...f.raw].length)),sha256:crypto.createHash('sha256').update(text).digest('hex'),overlapVerified:true,tailVerified:true}]},'weread');
 if(reader.paragraphLines){
  const paragraphs=await recoverParagraphs(reader,chapter.text.join(''),entry.title,(current,total)=>{job.message='微信读书 · '+entry.title+' · 原分段校验 '+current+' / '+total;job.progress={chapter:entry.number,paragraph:current,total};});
  chapter.text=paragraphs.text;chapter.content=paragraphs.text.map(p=>'<p>'+esc(p)+'</p>');
  chapter.paragraphs={version:1,status:paragraphs.status,boundaries:paragraphs.boundaries};
  chapter.evidence.push({source:'weread-visual-paragraphs',status:paragraphs.status,paragraphs:paragraphs.text.length,candidates:paragraphs.anchors.length,verified:paragraphs.anchors.filter(a=>a.verified).length});
  if(engine.jobsDir&&job.id)await fs.writeFile(path.join(engine.jobsDir,job.id,'微信读书_第'+entry.number+'章_分段证据.json'),JSON.stringify(paragraphs,null,2));
 }
 return chapter;
}
async function runWeread(engine,job){
 let reader;const dir=path.join(engine.jobsDir,job.id);
 try{
  job.status='running';job.error=null;job.message='微信读书：正在读取目录…';await engine.save(job);
  const catalog=await readWereadCatalog({...engine,current:null},job.url);
  if(!job.wereadDirectoryVersion&&!job.chapters.length&&job.end===catalog.total+1){job.start=Math.max(1,job.start-1);job.end--;job.directoryMigration='旧版目录包含扉页；已对齐为不含纯图扉页的滚动阅读目录，保留版权信息及全部正文。';}
  job.wereadDirectoryVersion=2;
  if(job.end>catalog.total)throw new Error('结束序号超过当前目录范围（共'+catalog.total+'项），请编辑任务范围。');
  if(!job.title)job.title=catalog.title;job.catalogTotal=catalog.total;await engine.save(job);
  reader=engine.wereadReaderFactory?await engine.wereadReaderFactory(engine,job):new WereadReader(engine,job);
  job.message='微信读书：正在切换上下滚动阅读模式…';await reader.setup();
  for(let n=job.start;n<=job.end;n++){
   if(engine.stopRequested)break;if(job.chapters.some(c=>c.number===n))continue;
   const entry=catalog.chapters[n-1],file=path.join(dir,`微信读书_第${n}章_复制片段.jsonl`);
   await fs.writeFile(file,'');
   job.message='微信读书：正在打开目录第'+n+'项（'+entry.title+'）…';job.progress={chapter:n,paragraph:0,total:0};const chapter=await collectChapter(reader,engine,job,entry,f=>fs.appendFile(file,JSON.stringify(f)+'\n'));
   if(!chapter)break;job.chapters.push(chapter);await engine.save(job);
  }
  job.status=engine.stopRequested?'paused':'complete';
 }catch(e){job.status=engine.stopRequested?'paused':'failed';job.error=engine.stopRequested?null:(/Timeout|timeout/.test(e.message)?job.message.replace(/…$/,'')+'：页面等待超时，已完成章节保留。':String(e.message).split(/Call log:|\n/)[0].replace(/https?:\/\/\S+/g,'[资源地址已隐藏]'));}
 finally{
  await reader?.close().catch(()=>{});
  try{if(job.chapters.length)job.artifacts=await buildBook(job,dir);job.message=job.status==='complete'?'微信读书正文已拼接并生成电子书。':job.status==='paused'?'已暂停，已完成章节保留。':'微信读书采集停止；已完成章节保留，试读片段未加入电子书。';await engine.save(job);}finally{engine.current=null;}
 }
}
function installWereadEngine(engine){
 if(engine.wereadInstalled)return;engine.wereadInstalled=true;
 const open=engine.open.bind(engine),catalog=engine.catalog.bind(engine),update=engine.update.bind(engine);
 engine.open=async url=>{
  if(!/^https:\/\/weread\.qq\.com\//i.test(String(url)))return open(url);
  const source=parseWereadSource(url);if(engine.current||engine.opening||engine.editing)throw new Error('请先暂停当前任务。');
  engine.opening=(async()=>{const ctx=await engine.contextReady();engine.reader=ctx.pages().find(p=>p.url().includes('weread.qq.com/web/reader/'))||await ctx.newPage();if(engine.reader.url()!==source.url)await engine.reader.goto(source.url,{waitUntil:'commit',timeout:45000});await engine.reader.bringToFront();return {...source,message:'微信读书已打开，可直接采集公开可读正文；需要账号权限时请在该窗口登录。'};})();try{return await engine.opening;}finally{engine.opening=null;}
 };
 engine.catalog=(url,kind)=>kind==='weread'||/^https:\/\/weread\.qq\.com\//i.test(String(url))?readWereadCatalog(engine,url):catalog(url,kind);
 engine.update=async config=>{
  const job=await engine.load(config.id);if(job.kind!=='weread')return update(config);
  if(engine.current||engine.opening||engine.editing)throw new Error('请先暂停正在运行的任务。');engine.editing=true;
  try{const source=parseWereadSource(config.url??job.url),start=Number(config.start??job.start),end=Number(config.end??job.end),title=String(config.title??job.title).trim();require('./bqg.cjs').validateRange(start,end);if(!title||title.length>120)throw new Error('任务名称需为1—120字。');if(job.chapters.length&&(source.bookId!==job.bookId||job.chapters.some(c=>c.number<start||c.number>end)))throw new Error('修改不能换书或排除已保存章节。');Object.assign(job,source,{title,start,end,error:null,status:job.chapters.length===end-start+1?'complete':'paused'});if(job.chapters.length)job.artifacts=await buildBook(job,path.join(engine.jobsDir,job.id));await engine.save(job);return job;}finally{engine.editing=false;}
 };
}
module.exports={parseWereadSource,appendFragment,previewOnly,readWereadCatalog,WereadReader,collectChapter,runWeread,installWereadEngine};
