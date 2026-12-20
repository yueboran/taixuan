const {test}=require('node:test');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {chromium,browserPath}=require('../../browser-runtime/index.cjs');
const {newJob}=require('../lib/book.cjs');

test('horizontal pages keep paragraphs visible after reflow and backwards navigation',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'studio-pages-'));
 process.env.BOOK_DATA_DIR=dir;
 const host=require('./host.cjs');
 let browser;
 try {
  await host.start(0);
  const text=Array.from({length:80},(_,i)=>'正文段落 '+i+' 中文分页测试。'.repeat(12));
  const job=newJob({title:'分页测试',kind:'qq',status:'complete',start:1,end:1,
   chapters:[{number:1,title:'第一章',text,images:[],assets:[],content:text.map(s=>'<p>'+s+'</p>')}]});
  await host.engine.save(job);
  await host.engine.export(job.id);
  browser=await chromium.launch({executablePath:await browserPath(),headless:true});
  const page=await browser.newPage({viewport:{width:1100,height:760}});
  page.setDefaultTimeout(6000);
  await page.goto('http://127.0.0.1:'+host.server.address().port+'/studio-app/?view=reader');
  await page.selectOption('#ps-reader-book',job.id);
  // Layout rectangles exist even for clipped columns. Hit-test the visible page.
  const visible=index=>page.waitForFunction(i=>{
   const c=document.querySelector('#ps-reader-canvas .epub-container');
   const doc=c?.querySelector('iframe')?.contentDocument;
   if(!doc||Math.abs(c.scrollLeft-c.clientWidth*i)>2)return false;
   for(let y=20;y<c.clientHeight;y+=20){
    if(doc.elementFromPoint(c.scrollLeft+c.clientWidth/2,y)?.closest('p'))return true;
   }
   return false;
  },index);
  await visible(0);
  for(const [direction,i] of [['right',1],['right',2],['left',1]]){
   await page.click('#ps-reader-'+direction);
   await visible(i);
  }
 } finally {
  await browser?.close();
  host.queue.stop();
  host.server.closeAllConnections();
  await new Promise(resolve=>host.server.close(resolve));
  await fs.rm(dir,{recursive:true,force:true});
 }
});
