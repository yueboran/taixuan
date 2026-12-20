'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium,browserPath}=require('../../browser-runtime/index.cjs');
const {WereadReader,readWereadCatalog,parseWereadSource}=require('./weread.cjs');
const url='https://weread.qq.com/web/reader/7c632ef05a49197c62b53f0kc7e326d0257c7e1249ff682';
test('real browser selection, website copy button and OS paste yield text; stale clipboard is rejected',{timeout:45000},async()=>{
 const browser=await chromium.launch({executablePath:await browserPath(),headless:true});let reader;
 try{
 const ctx=await browser.newContext({viewport:{width:1100,height:900}});
 const expected='这是来自网站复制按钮的正文，能够直接保存真实文字而不是截图。';
 await ctx.route('https://weread.qq.com/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:`<meta charset="utf-8"><body class="${r.request().url().includes('?scroll=1')?'':'wr_horizontalReader'}"><title>验证书 - 正文 - 微信读书</title><style>.readerChapterContent{margin:100px 200px}canvas{width:600px;height:600px}ul{position:fixed;left:250px;top:20px}#copy{position:fixed;left:450px;top:150px}</style><div class="readerControls"><button id="toc">目录</button>${r.request().url().includes('?scroll=1')?'':'<button class="isHorizontalReader" onclick="location.search=\'scroll=1\'">上下滚动阅读</button>'}</div><ul hidden><li class="readerCatalog_list_item readerCatalog_list_item_selected">正文</li></ul><div class="readerChapterContent"><canvas width="600" height="600"></canvas></div><button id="copy" hidden>复制</button><script>document.querySelector('canvas').getContext('2d').fillText(${JSON.stringify(expected)},10,80);document.querySelector('#toc').onclick=()=>document.querySelector('ul').hidden=!document.querySelector('ul').hidden;document.querySelector('li').onclick=()=>document.querySelector('ul').hidden=true;document.querySelector('canvas').onmouseup=()=>document.querySelector('#copy').hidden=false;document.querySelector('#copy').onclick=()=>{if(!window.breakClipboard){const t=document.createElement('textarea');t.value=${JSON.stringify(expected)};document.body.append(t);t.select();document.execCommand('copy');t.remove();}document.querySelector('#copy').hidden=true;};</script>`}));
 const page=await ctx.newPage();await page.goto(url);const engine={reader:page,stopRequested:false};const source=parseWereadSource(url);
 const cat=await readWereadCatalog(engine,url);assert.equal(cat.total,1);assert.equal(cat.current,1);
 reader=new WereadReader(engine,source);await reader.setup();await reader.navigate(cat.chapters[0]);
 const text=await reader.copy(230,400,220,780);assert.equal(text,expected);
 await page.evaluate(()=>window.breakClipboard=true);
 await assert.rejects(reader.copy(230,400,220,780),/系统剪贴板未收到/);
 }finally{await reader?.close();await browser.close();}
});


