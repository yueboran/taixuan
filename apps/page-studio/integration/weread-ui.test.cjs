'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {chromium,browserPath}=require('../../browser-runtime/index.cjs');
test('WeRead source tab shares catalog, queue, downloads, edit/history and keyboard navigation',{timeout:60000},async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'shijuan-weread-ui-'));process.env.BOOK_DATA_DIR=root;
 const host=require('./host.cjs');let browser;
 try{
 await host.start(0);const base='http://127.0.0.1:'+host.server.address().port;
 browser=await chromium.launch({executablePath:await browserPath(),headless:true});const context=await browser.newContext({viewport:{width:1440,height:1100}});
 await context.route('https://weread.qq.com/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<meta charset="utf-8"><title>图文测试书 - 正文 - 微信读书</title><button onclick="document.querySelector(\'ul\').hidden=!document.querySelector(\'ul\').hidden">目录</button><ul hidden><li class="readerCatalog_list_item">版权信息</li><li class="readerCatalog_list_item readerCatalog_list_item_selected">正文</li></ul><script>document.addEventListener("click",e=>{if(!e.target.closest("ul,button"))document.querySelector("ul").hidden=true})</script>'}));
 host.engine.contextReady=async()=>context;
 host.engine.wereadReaderFactory=async()=>({setup:async()=>{},navigate:async()=>{},layout:async()=>({rects:[{top:0,bottom:302,left:0,right:600}]}),copy:async()=>'网站官方复制得到的正文，可以选择、搜索并按章节保存。',tailEnd:async()=>300,close:async()=>{}});
 const page=await context.newPage();page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'/studio-app/?view=capture');
 await page.locator('#online-tab').focus();await page.keyboard.press('End');assert.equal(await page.locator('#weread-tab').getAttribute('aria-selected'),'true');await page.keyboard.press('ArrowLeft');assert.equal(await page.locator('#bqg-tab').getAttribute('aria-selected'),'true');await page.keyboard.press('ArrowLeft');assert.equal(await page.locator('#online-tab').getAttribute('aria-selected'),'true');await page.locator('#weread-tab').click();
 const url='https://weread.qq.com/web/reader/7c632ef05a49197c62b53f0kc7e326d0257c7e1249ff682';await page.locator('#weread-url').fill(url);await page.locator('#weread-open').click();await page.locator('#weread-feedback').filter({hasText:'微信读书已打开'}).waitFor();await page.locator('#weread-catalog').click();await page.locator('#weread-feedback').filter({hasText:'共 2 个目录项'}).waitFor();assert.equal(await page.locator('#weread-start').inputValue(),'2');
 await page.locator('#queue-pause').click();await page.locator('#queue-status').filter({hasText:'队列已暂停'}).waitFor();await page.locator('#weread-submit').click();await page.locator('#queue-list strong').filter({hasText:'图文测试书'}).waitFor();let state=await page.evaluate(()=>api('state'));const job=state.jobs[0];assert.equal(job.kind,'weread');assert.equal(job.start,2);assert.equal(job.end,2);
 await page.locator('#queue-run').click();await page.locator('#status-tag').filter({hasText:'已完成'}).waitFor({timeout:15000});await page.locator('#activity-tab').click();const link=await page.getByRole('link',{name:'下载 TXT',exact:true}).getAttribute('href');assert.match(await(await fetch(base+link)).text(),/网站官方复制得到的正文/);
 const same=await page.evaluate(config=>api('start',config),{kind:'weread',url,start:2,end:2});assert.equal(same.reused,true);
 await page.locator('#online-tab').click();await page.locator('.history-row').first().getByRole('button',{name:'当前任务',exact:true}).click({force:true});assert.equal(await page.locator('#weread-tab').getAttribute('aria-selected'),'true');
 await page.locator('#history-list .history-row').first().getByRole('button',{name:'编辑任务：图文测试书',exact:true}).click({force:true});await page.locator('#edit-title').fill('微信读书重命名');await page.locator('#edit-save').click();await page.locator('#edit-dialog').waitFor({state:'hidden'});assert.equal((await host.engine.load(job.id)).title,'微信读书重命名');
 await page.locator('#weread-url').fill('https://example.com/book');await page.locator('#weread-open').click();await page.locator('#weread-feedback').filter({hasText:'微信读书具体书籍'}).waitFor();assert.deepEqual(errors,[]);
 await page.screenshot({path:path.resolve('outputs/拾卷_微信读书Tab_验证.png')});await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }finally{host.queue.stop();await browser?.close();await new Promise(r=>host.server.close(r));}
});


