'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('../page-studio/node_modules/playwright-core');
const {browserPath}=require('../page-studio/lib/capture.cjs');
const {getBrowserRepoDetail,validateRepo,githubUrl}=require('./github-browser-detail.cjs');
let browser;
before(async()=>{browser=await chromium.launch({executablePath:await browserPath(),headless:true});});
after(async()=>{await browser.close();});
test('rejects invalid repository names and offsite document links',()=>{
 for(const repo of ['../secret','https://github.com/a/b','a/b/extra','a/..'])assert.throws(()=>validateRepo(repo));
 assert.throws(()=>githubUrl('https://example.com/a/b/blob/main/README.md','a/b','blob'));
 assert.throws(()=>githubUrl('/other/repo/blob/main/README.md','a/b','blob'));
});
async function fixture({empty=false,failed=false,chinese=false,english=false,chineseFile='README.zh-CN.md'}={}){
 const context=await browser.newContext();await context.addCookies([{name:'fixture_session',value:'authorized',url:'https://github.com'}]);let visits=0;let cookie='';
 await context.route('https://github.com/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/test/repo') {visits++;cookie=route.request().headers().cookie||'';return route.fulfill({contentType:'text/html; charset=utf-8',body:`<meta name="octolytics-dimension-repository_nwo" content="test/repo"><meta property="og:description" content="真实简介">${chinese?'<a href="/test/repo/blob/main/'+chineseFile+'">简体中文</a>':''}${english?'<a href="/test/repo/blob/main/README.en.md">English</a>':''}<a href="/test/repo/blob/main/package.json">package.json</a>${empty?'':'<a href="/test/repo/blob/main/README.md">README.md</a><article class="markdown-body">已渲染的正文</article><a href="/test/repo/blob/main/LICENSE">MIT</a>'}`});}
  if(path.includes('/blob/'))return route.fulfill({contentType:'text/html; charset=utf-8',body:`<a data-testid="raw-button" href="https://github.com/test/repo/raw/refs/heads/main/${path.split('/').at(-1)}">Raw</a>`});
  if(path.includes('/raw/'))return route.fulfill({status:failed?503:200,contentType:'text/plain',body:failed?'error':'# README\n\n完整原文\n'.repeat(2000)});
  return route.abort();
 });
 return {context,ready:async()=>{},visits:()=>visits,cookie:()=>cookie};
}
test('uses browser cookies and actual README link, preserves full markdown, and closes only its own tab',async()=>{
 const ctx=await fixture();const existing=await ctx.context.newPage();
 try{const [a,b]=await Promise.all([getBrowserRepoDetail(ctx,'test/repo'),getBrowserRepoDetail(ctx,'test/repo')]);assert.equal(ctx.visits(),1);assert.match(ctx.cookie(),/fixture_session=authorized/);assert.equal(a,b);assert.equal(a.fetched_via,'browser-session');assert.equal(a.readme_status,'available');assert.ok(a.readme.length>16000);assert.equal(a.license,'MIT');assert.equal(a.description,'真实简介');assert.equal(ctx.context.pages().length,1);assert.equal(existing.isClosed(),false);}finally{await ctx.context.close();}
});
test('no README is a legitimate missing result, never a fabricated MIT license',async()=>{
 const ctx=await fixture({empty:true});try{const r=await getBrowserRepoDetail(ctx,'test/repo');assert.equal(r.readme_status,'missing');assert.equal(r.license,'');assert.equal(r.readme,'');}finally{await ctx.context.close();}
});
test('raw failure returns explicitly labelled visible text rather than claiming markdown success',async()=>{
 const ctx=await fixture({failed:true});try{const r=await getBrowserRepoDetail(ctx,'test/repo');assert.equal(r.readme_status,'rendered');assert.equal(r.readme_format,'text');assert.equal(r.readme,'已渲染的正文');assert.match(r.warning,/原文读取失败/);}finally{await ctx.context.close();}
});
test('a forbidden repository response fails without any success fallback',async()=>{
 const ctx=await fixture();await ctx.context.unrouteAll();await ctx.context.route('**/*',r=>r.fulfill({status:404,body:'Not Found'}));try{await assert.rejects(getBrowserRepoDetail(ctx,'test/repo'),/无访问权限/);assert.equal(ctx.context.pages().length,0);}finally{await ctx.context.close();}
});

test('prefers README.zh-CN.md even when the link label is Chinese',async()=>{
 const ctx=await fixture({chinese:true,english:true});try{const r=await getBrowserRepoDetail(ctx,'test/repo');assert.match(r.readme_file_url,/README\.zh-CN\.md$/);assert.match(r.readme_source,/README\.zh-CN\.md$/);}finally{await ctx.context.close();}
});
test('falls back to explicit English README when Chinese is absent',async()=>{
 const ctx=await fixture({english:true});try{const r=await getBrowserRepoDetail(ctx,'test/repo');assert.match(r.readme_file_url,/README\.en\.md$/);}finally{await ctx.context.close();}
});

test('browser path recognizes Chinese README names with underscores',async()=>{
 for(const chineseFile of ['README_ZH-CN.md','README_zh_CN.md']){const ctx=await fixture({chinese:true,english:true,chineseFile});try{const r=await getBrowserRepoDetail(ctx,'test/repo');assert.ok(r.readme_file_url.endsWith('/'+chineseFile));assert.ok(r.readme_source.endsWith('/'+chineseFile));}finally{await ctx.context.close();}}
});
