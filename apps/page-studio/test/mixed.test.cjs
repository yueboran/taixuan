'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {chromium}=require('playwright-core'),{CaptureEngine,browserPath}=require('../lib/capture.cjs'),{newJob,buildBook}=require('../lib/book.cjs');
test('reads explicitly named glyphs from compressed WOFF tables and rejects unnamed glyphs',async()=>{
 const {deflateSync}=require('node:zlib');
 const {fontMap}=require('../lib/font-restore.cjs');
 const ttf=await fs.readFile(path.join(__dirname,'fixtures/genuine-x.ttf'));
 const tables=[];
 for(let i=0;i<ttf.readUInt16BE(4);i++){
  const entry=12+i*16,tag=ttf.toString('ascii',entry,entry+4);
  if(!['post','cmap'].includes(tag))continue;
  const offset=ttf.readUInt32BE(entry+8);
  tables.push({tag,data:ttf.subarray(offset,offset+ttf.readUInt32BE(entry+12))});
 }
 const directory=Buffer.alloc(44+tables.length*20);
 directory.write('wOFF');
 directory.writeUInt16BE(tables.length,12);
 let offset=directory.length;
 const chunks=[directory];
 for(const [i,{tag,data}] of tables.entries()){
  const compressed=deflateSync(data);
  const chunk=compressed.length<data.length?compressed:data;
  const entry=44+i*20;
  directory.write(tag,entry);
  directory.writeUInt32BE(offset,entry+4);
  directory.writeUInt32BE(chunk.length,entry+8);
  directory.writeUInt32BE(data.length,entry+12);
  chunks.push(chunk);
  offset+=chunk.length;
 }
 assert.equal(fontMap(Buffer.concat(chunks))['䍶'],'x');
 const header=Buffer.alloc(48);
 header.write('wOF2');
 header.writeUInt16BE(tables.length,12);
 const entries=[];
 for(const {tag,data} of tables){
  const length=[data.length&127];
  for(let rest=data.length>>>7;rest;rest>>>=7)length.unshift(128|(rest&127));
  entries.push(Buffer.from([tag==='post'?7:0,...length]));
 }
 const compressedTables=require('node:zlib').brotliCompressSync(Buffer.concat(tables.map(table=>table.data)));
 header.writeUInt32BE(compressedTables.length,20);
 assert.equal(fontMap(Buffer.concat([header,...entries,compressedTables]))['䍶'],'x');
 tables.find(table=>table.tag==='post').data.writeUInt32BE(0x30000);
 assert.throws(()=>fontMap(ttf),/post 3\.0/);
});
test('unused mapping fonts do not block normal text; actual body mapping remains blocked',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'font-scope-')),browser=await chromium.launch({executablePath:await browserPath(),headless:true});
 try{
  const page=await browser.newPage();await page.setContent('<main><p>Normal chapter text.</p></main>');
  await page.evaluate(async()=>{const font=new FontFace('GenuineUnused','local("Arial")');await font.load();document.fonts.add(font);});
  const engine=new CaptureEngine(dir);await engine.init();const job=newJob({format:'mixed',kind:'article',url:'https://example.com',title:'Font test',start:1,end:1});await engine.save(job);
  const chapter=await engine.captureChapter(page,page.locator('main'),job,1);assert.equal(chapter.encrypted,false);assert.match(chapter.content.join(''),/Normal chapter text/);
  await page.locator('p').evaluate(el=>el.style.fontFamily='GenuineUnused');
  await assert.rejects(engine.captureChapter(page,page.locator('main'),job,1),/字体还原未通过/);
  await page.locator('p').evaluate(el=>{el.style.fontFamily='Arial';el.className='font-encrypt';});
  await assert.rejects(engine.captureChapter(page,page.locator('main'),job,1),/字体还原未通过/);
 }finally{await browser.close();}
});
test('mixed EPUB contains restored selectable text, table, inline independent image and no UI or screenshots',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'mixed-book-')),browser=await chromium.launch({executablePath:await browserPath(),headless:true});try{
 const page=await browser.newPage();await page.setContent('<main><p>这是可复制的<strong>教材正文</strong>。</p><table><tr><td>渠道</td><td>价值</td></tr></table><img style="width:320px;height:0" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3ioAAAAASUVORK5CYII="/><p>图前<img width="2" height="2" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3ioAAAAASUVORK5CYII="/>图后</p><button>摸鱼模式</button><script>window.secret=1</script></main>');
 const engine=new CaptureEngine(dir);await engine.init();const job=newJob({format:'mixed',kind:'article',url:'https://example.com',title:'教材',start:1,end:1});await engine.save(job);const chapter=await engine.captureChapter(page,page.locator('main'),job,1);assert.equal(chapter.images.length,0);assert.equal(chapter.assets.length,1);assert.equal((chapter.content.join('').match(/<img/g)||[]).length,2);assert.match(chapter.content.join(''),/<table>/);assert.match(chapter.content.join(''),/这是可复制的/);assert.doesNotMatch(chapter.content.join(''),/摸鱼模式|window.secret/);job.chapters=[chapter];job.status='complete';const files=await buildBook(job,path.join(engine.jobsDir,job.id));const html=await fs.readFile(path.join(engine.jobsDir,job.id,files.find(f=>f.endsWith('.html'))),'utf8');assert.match(html,/教材正文/);assert.match(html,/data:image\/png;base64/);assert.match(html,/<td>渠道<\/td>/);const epub=await fs.readFile(path.join(engine.jobsDir,job.id,files.find(f=>f.endsWith('.epub'))));assert.ok(epub.includes(Buffer.from('这是可复制的')));assert.ok(!epub.includes(Buffer.from('图片正文')));
 }finally{await browser.close();}
});


test('restores explicitly named glyphs and excludes zero-size interference from HTML and text',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'font-restored-')),browser=await chromium.launch({executablePath:await browserPath(),headless:true});try{
 const page=await browser.newPage(),font=(await fs.readFile(path.join(__dirname,'fixtures/genuine-x.ttf'))).toString('base64');
 await page.setContent(`<style>@font-face{font-family:Genuine;src:url(data:font/ttf;base64,${font})}main{font-family:Genuine}.noise{font-size:0}</style><main class="font-encrypt"><p>£ de䍶terity<span class="noise">爐虜</span></p></main>`);
 const engine=new CaptureEngine(dir);await engine.init();const job=newJob({kind:'article',format:'mixed',url:'https://example.com',title:'Verified font',start:1,end:1});await engine.save(job);
 const chapter=await engine.captureChapter(page,page.locator('main'),job,1);assert.equal(chapter.encrypted,false);assert.equal(chapter.text.join(''),'£ dexterity');assert.doesNotMatch(chapter.content.join(''),/[䍶爐虜]/);
 }finally{await browser.close();}
});
test('restores explicit CSS pseudo-characters in visual flex order',async()=>{
 const browser=await chromium.launch({executablePath:await browserPath(),headless:true});try{
 const page=await browser.newPage();await page.setContent('<style>p{display:flex}a{order:2}b{order:1}a::after{content:"B"}b::after{content:"A"}</style><p><a>㐂</a><b>㐆</b></p>');await page.locator('p').evaluate(e=>e.initHTML=e.innerHTML);
 assert.equal(await require('../lib/font-restore.cjs').restoreCssText(page.locator('p')),true);assert.equal(await page.locator('p').innerText(),'AB');
 }finally{await browser.close();}
});
test('exports a rendered paragraph as an image when its font has no glyph names',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'font-image-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const browser=await chromium.launch({executablePath:await browserPath(),headless:true});
 try{
  const font=await fs.readFile(path.join(__dirname,'fixtures/genuine-x.ttf'));
  for(let i=0;i<font.readUInt16BE(4);i++){
   const entry=12+i*16;
   if(font.toString('ascii',entry,entry+4)==='post')font.writeUInt32BE(0x30000,font.readUInt32BE(entry+8));
  }
  const page=await browser.newPage();
  await page.setContent(`<style>@font-face{font-family:Genuine;src:url(data:font/ttf;base64,${font.toString('base64')})}main p:first-child{font-family:Genuine}</style><main class="font-encrypt"><p>de䍶terity</p><p>Next paragraph</p></main>`);
  await page.evaluate(()=>document.fonts.ready);
  const engine=new CaptureEngine(dir);
  await engine.init();
  const job=newJob({format:'mixed',kind:'article',url:'https://example.com',title:'Font image',start:1,end:1});
  await engine.save(job);
  const chapter=await engine.captureChapter(page,page.locator('main'),job,1);
  assert.equal(chapter.evidence[0].restored,false);
  assert.equal(chapter.assets[0].mime,'image/png');
  assert.match(chapter.content[0],/<img /);
  assert.deepEqual(chapter.text,['Next paragraph']);
  job.chapters=[chapter];
  job.status='complete';
  const jobDir=path.join(engine.jobsDir,job.id);
  const files=await buildBook(job,jobDir);
  assert.match(await fs.readFile(path.join(jobDir,files.find(file=>file.endsWith('.html'))),'utf8'),/src="data:image\/png;base64,/);
 }finally{await browser.close();}
});
test('QQ retries the failed chapter with a fresh root and preserves saved chapters',async()=>{
 const engine=Object.create(CaptureEngine.prototype);
 const urls=[],roots=[];
 engine.reader={goto:async url=>urls.push(url)};
 engine.save=async()=>{};
 engine.waitForArticle=async()=>({attempt:urls.length});
 engine.captureChapter=async(page,root)=>{
  roots.push(root.attempt);
  if(roots.length===1)throw Object.assign(new Error('加载失败'),{code:'BODY_FONT'});
  throw new Error('其他错误');
 };
 const job={kind:'qq',bookId:'123',start:1,end:2,chapters:[{number:1}]};
 await engine.run(job);
 assert.deepEqual(roots,[1,2]);
 assert.equal(urls[0],urls[1]);
 assert.deepEqual(job.chapters,[{number:1}]);
 assert.equal(job.error,'其他错误');
});
