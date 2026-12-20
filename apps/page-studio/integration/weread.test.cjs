'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {parseWereadSource,appendFragment,collectChapter,previewOnly}=require('./weread.cjs');const {taskIdentity}=require('./task-identity.cjs');
const url='https://weread.qq.com/web/reader/7c632ef05a49197c62b53f0kc7e326d0257c7e1249ff682';
test('WeRead URL validation and chapter-independent task identity',()=>{const a=parseWereadSource(url),b=parseWereadSource(url.replace('c7e326d0257c7e1249ff682','2b4324802732b44928aee17'));assert.equal(a.kind,'weread');assert.equal(a.bookId,b.bookId);assert.equal(taskIdentity({...a,start:3,end:11,format:'mixed'}),taskIdentity({...b,start:3,end:11,format:'mixed'}));for(const u of ['https://weread.qq.com.evil/web/reader/abc','http://weread.qq.com/web/reader/'+url.split('/').at(-1),'https://a:b@weread.qq.com/web/reader/abc', 'https://weread.qq.com/'])assert.throws(()=>parseWereadSource(u));});
test('official fragments enforce 500 chars and exact overlap without guessed words',()=>{const a='开始的一段文字用于严格验证拼接时是否完整正确。',b=a.slice(-14)+'后续正文。';assert.deepEqual(appendFragment(a,b),{text:a+'后续正文。',overlap:14});assert.throws(()=>appendFragment(a,'不相干的内容'),/精确衔接/);assert.throws(()=>appendFragment('','字'.repeat(501)),/500/);assert.equal(appendFragment('','\u200b真实文字').text,'真实文字');assert.equal(previewOnly('试读内容...'),true);});
test('rechecking the real tail captures text beyond initial canvas; fragment order stays exact',async()=>{const text=Array.from({length:620},(_,i)=>String.fromCharCode(0x4e00+i)).join('');const fragments=[text.slice(0,240),text.slice(200,280),text.slice(240,500),text.slice(460)];let tails=0;const records=[];const reader={navigate:async()=>{},layout:async()=>({rects:[{top:0,bottom:432,left:0,right:600}]}),copy:async()=>fragments.shift(),tailEnd:async()=>{tails++;return 730;}};const e={stopRequested:false},j={};const c=await collectChapter(reader,e,j,{number:3,title:'正文'},async f=>records.push(f));assert.equal(c.text[0],text);assert.equal(records.length,4);assert.equal(tails,2);assert.equal(c.evidence[0].tailVerified,true);assert.equal(c.images.length,0);});
test('short preview or a paused chapter is never committed as complete',async()=>{const base={navigate:async()=>{},layout:async()=>({rects:[{top:0,bottom:302,left:0,right:600}]}),tailEnd:async()=>300};await assert.rejects(collectChapter({...base,copy:async()=>'这是试读...'}, {stopRequested:false},{},{number:1,title:'测试'},async()=>{}),/短试读/);assert.equal(await collectChapter(base,{stopRequested:true},{},{number:1},async()=>{}),null);});

test('WeRead pause commits complete chapters and resume skips them; failed preview keeps earlier chapters',async()=>{
 const {CaptureEngine}=require('../lib/capture.cjs'),{newJob}=require('../lib/book.cjs'),{runWeread}=require('./weread.cjs');
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'weread-resume-')),e=new CaptureEngine(root);await e.init();
 const entries=[{index:0,number:1,title:'第一章'},{index:1,number:2,title:'第二章'}];
 const items={first(){return this;},isVisible:async()=>true,waitFor:async()=>{},evaluateAll:async()=>entries};
 e.reader={waitForFunction:async()=>{},isClosed:()=>false,url:()=>url,locator:()=>items,mouse:{click:async()=>{}},title:async()=>'测试书 - 第一章 - 微信读书'};
 let active,pausedOnce=false;const visits=[];
 e.wereadReaderFactory=async()=>({setup:async()=>{},navigate:async entry=>{active=entry.number;visits.push(active);},layout:async()=>({rects:[{top:0,bottom:302,left:0,right:600}]}),copy:async()=>{if(!pausedOnce){pausedOnce=true;e.stopRequested=true;}return '这是第'+active+'章的完整测试正文。';},tailEnd:async()=>300,close:async()=>{}});
 const job=newJob({...parseWereadSource(url),title:'续抓验证',format:'mixed',start:1,end:2});await e.save(job);e.current=job;await runWeread(e,job);assert.equal(job.status,'paused');assert.equal(job.chapters.length,1);assert.equal(e.current,null);
 e.stopRequested=false;e.current=job;await runWeread(e,job);assert.equal(job.status,'complete');assert.deepEqual(visits,[1,2]);assert.equal(job.chapters.length,2);assert.ok(job.artifacts.some(a=>a.endsWith('.epub')));
 const partial=newJob({...parseWereadSource(url),title:'试读停止验证',format:'mixed',start:1,end:2,chapters:[job.chapters[0]]});await e.save(partial);e.wereadReaderFactory=async()=>({setup:async()=>{},navigate:async()=>{},layout:async()=>({rects:[{top:0,bottom:302,left:0,right:600}]}),copy:async()=>'后续仅可试读...',tailEnd:async()=>300,close:async()=>{}});e.current=partial;await runWeread(e,partial);assert.equal(partial.status,'failed');assert.equal(partial.chapters.length,1);assert.match(partial.error,/短试读/);assert.ok(partial.artifacts.some(a=>a.endsWith('.txt')));assert.equal(e.current,null);
});



test('collapsed directory is readable without opening a drawer; image covers do not shift text indices',async()=>{
 const {readWereadCatalog}=require('./weread.cjs');
 const items={evaluateAll:async()=>[{index:0,number:1,title:'扉页',selected:false},{index:1,number:2,title:'版权信息',selected:false},{index:2,number:3,title:'第1章',selected:true}]};
 const page={url:()=>url,isClosed:()=>false,waitForFunction:async()=>{},locator:()=>items,getByRole:()=>{throw Error('目录读取不应依赖展开菜单');},mouse:{click:async()=>{}},title:async()=>'测试书 - 第1章 - 微信读书'};
 const cat=await readWereadCatalog({reader:page},url);assert.equal(cat.total,2);assert.equal(cat.current,2);assert.deepEqual(cat.chapters.map(c=>({number:c.number,index:c.index,title:c.title})),[{number:1,index:1,title:'版权信息'},{number:2,index:2,title:'第1章'}]);
});
