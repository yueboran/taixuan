'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const root=process.env.STUDIO_TEST_ROOT||path.resolve(__dirname,'..');
const {normalizeChapterTitles:normalize}=require(root+'/lib/chapter-titles.cjs');
const chapter=(title,content,text)=>({number:1,title,content,text,images:[],assets:[],encrypted:false,evidence:[{sha256:'original-source-evidence'}]});
test('QQ removes only leading matching title blocks; nested text, images and later headings remain',()=>{
 const c=chapter('版权信息',['<div><h1><span>版 权</span><br/>信息</h1><p>书名：测试</p><h2>版权信息</h2><img src="cover.png"/></div>'],['版权信息','书名：测试','版权信息']);
 const fixed=normalize(c,'qq');assert.equal(fixed.content[0],'<div><p>书名：测试</p><h2>版权信息</h2><img src="cover.png"/></div>');assert.deepEqual(fixed.text,['书名：测试','版权信息']);assert.deepEqual(fixed.evidence,c.evidence);assert.match(c.content[0],/<h1>/);assert.deepEqual(normalize(fixed,'qq'),fixed);
});
test('QQ preserves different subheadings, title mentions in sentences, images and unrelated sources',()=>{
 for(const markup of ['<h2>一、阅读方法</h2><p>版权信息说明本书来源。</p>','<p>版权信息说明本书来源。</p>','<p><img src="c.png"/>版权信息</p>']){const c=chapter('版权信息',[markup],['版权信息说明本书来源。']);assert.equal(normalize(c,'qq').content[0],markup);assert.deepEqual(normalize(c,'qq').text,c.text);assert.equal(normalize(c,'article'),c);}
});
test('WeRead strips glued or spaced copied title and preserves the first body character and later mentions',()=>{
 for(const title of ['第2章','第十二章 无形的手','版权信息']){const raw=title+'这天，正文提到'+title+'，完整保留。';const c=chapter(title,['<p>'+raw+'</p>'],[raw]),fixed=normalize(c,'weread');assert.equal(fixed.text[0],'这天，正文提到'+title+'，完整保留。');assert.equal(fixed.content[0],'<p>'+fixed.text[0]+'</p>');assert.deepEqual(normalize(fixed,'weread'),fixed);}
 const c=chapter('第2章',['<p>第 2 章\n一、前言 &amp; 正文。</p>'],['第 2 章\n一、前言 & 正文。']);assert.equal(normalize(c,'weread').content[0],'<p>一、前言 &amp; 正文。</p>');
});
test('WeRead does not consume a short title that is part of the opening sentence',()=>{
 const c=chapter('春',['<p>春天来了。</p>'],['春天来了。']);assert.equal(normalize(c,'weread').text[0],'春天来了。');
});
test('QQ new captures remove the native heading before saving; body and subheadings survive',async()=>{
 const {CaptureEngine,browserPath}=require(root+'/lib/capture.cjs'),{chromium}=require(root+'/../browser-runtime/index.cjs');const dir=await fs.mkdtemp(path.join(os.tmpdir(),'qq-title-')),browser=await chromium.launch({executablePath:await browserPath(),headless:true});
 try{const page=await browser.newPage();await page.setContent('<title>测试书_版权信息在线阅读-QQ阅读</title><main><h1>版权信息</h1><p>书名：测试书</p><h2>声明</h2><p>版权信息在正文中出现，应保留。</p></main>');const e=new CaptureEngine(dir);await e.init();const job={id:require('node:crypto').randomUUID(),kind:'qq',format:'mixed',title:'测试书'};const c=await e.captureChapter(page,page.locator('main'),job,1);assert.equal(c.title,'版权信息');assert.doesNotMatch(c.content.join(''),/<h1/);assert.match(c.content.join(''),/<h2[^>]*>声明<\/h2>/);assert.deepEqual(c.text,['书名：测试书','声明','版权信息在正文中出现，应保留。']);}finally{await browser.close();}
});
test('bilingual QQ headings are preserved exactly once in all export formats',async()=>{
 const {buildBook}=require(root+'/lib/book.cjs'),dir=await fs.mkdtemp(path.join(os.tmpdir(),'qq-bilingual-'));const c=chapter('第1章 营销渠道认知',['<h1>CHAPTER 1<br/>第1章 营销渠道认知</h1>','<p>章首语及教材正文。</p>'],['CHAPTER 1\n第1章 营销渠道认知','章首语及教材正文。']);const files=await buildBook({id:'test',title:'验证',kind:'qq',status:'complete',chapters:[c],start:1,end:1},dir),html=await fs.readFile(path.join(dir,files.find(f=>f.endsWith('.html'))),'utf8'),txt=await fs.readFile(path.join(dir,files.find(f=>f.endsWith('.txt'))),'utf8');assert.match(html,/<section id="c1"><h1>CHAPTER 1<br\/>第1章 营销渠道认知<\/h1>/);assert.equal(txt,'CHAPTER 1\n第1章 营销渠道认知\n\n章首语及教材正文。');
});
test('new official-copy captures normalize before saving and keep source evidence intact',async()=>{
 const raw='第2章这天，初中同学来到了三山坳。',records=[];
 const reader={navigate:async()=>{},layout:async()=>({rects:[{top:0,bottom:302,left:0,right:600}]}),copy:async()=>raw,tailEnd:async()=>300};
 const c=await require(root+'/integration/weread.cjs').collectChapter(reader,{stopRequested:false},{},{number:2,title:'第2章'},async f=>records.push(f));
 assert.equal(c.text[0],raw.slice(3));assert.equal(c.content[0],'<p>'+raw.slice(3)+'</p>');assert.equal(records[0].raw,raw);assert.equal(c.evidence[0].sha256,require('node:crypto').createHash('sha256').update(raw).digest('hex'));
});
test('old QQ and WeRead jobs export one heading in EPUB/HTML/TXT without modifying stored chapters',async()=>{
 const {buildBook}=require(root+'/lib/book.cjs');
 for(const kind of ['qq','weread']){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'studio-title-')),title=kind==='qq'?'版权信息':'第2章',body='这天，正文和后面提到的'+title+'都要保留。';const c=chapter(title,kind==='qq'?['<h1>'+title+'</h1>','<p>'+body+'</p>']:['<p>'+title+body+'</p>'],kind==='qq'?[title,body]:[title+body]),snapshot=JSON.stringify(c);
 const files=await buildBook({id:'test',title:'验证',kind,status:'complete',chapters:[c],start:1,end:1},dir);const html=await fs.readFile(path.join(dir,files.find(f=>f.endsWith('.html'))),'utf8'),txt=await fs.readFile(path.join(dir,files.find(f=>f.endsWith('.txt'))),'utf8'),epub=await fs.readFile(path.join(dir,files.find(f=>f.endsWith('.epub'))));
 assert.match(html,new RegExp('<section id="c1"><h2>'+title+'</h2>\\s*<p>'+body+'</p>'));assert.equal(txt,title+'\n\n'+body);assert.ok(epub.includes(Buffer.from('<body><h1>'+title+'</h1>\n<p>'+body+'</p>'))||epub.includes(Buffer.from('<body><h1>'+title+'</h1><p>'+body+'</p>')));assert.equal(JSON.stringify(c),snapshot);
 }
});
