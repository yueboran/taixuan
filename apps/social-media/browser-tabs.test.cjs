'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {SocialBrowser}=require('./browser.cjs');
function tab(url='about:blank',empty=true){let closed=false;return {url:()=>url,isClosed:()=>closed,evaluate:async()=>empty,close:async()=>{closed=true;}};}
test('cleanup closes only recorded empty startup tabs, preserving live tasks and user content',async()=>{
 const service=new SocialBrowser(),empty=tab(),keep=tab(),task=tab(),document=tab('about:blank',false),navigated=tab('https://github.com/owner/repo');
 service.startupBlanks=new Set([empty,keep,document,navigated]);
 await service.cleanupStartupBlanks(keep);
 assert.equal(empty.isClosed(),true);assert.equal(keep.isClosed(),false);assert.equal(task.isClosed(),false);assert.equal(document.isClosed(),false);assert.equal(navigated.isClosed(),false);
 await service.cleanupStartupBlanks(keep);assert.equal(keep.isClosed(),false);
});
test('background work retains one startup anchor until a durable page exists',async()=>{
 const service=new SocialBrowser(),first=tab(),extra=tab(),task=tab();
 service.startupBlanks=new Set([first,extra]);service.context={pages:()=>[first,extra,task].filter(p=>!p.isClosed())};
 await service.cleanupStartupBlanks(task,{temporary:true});assert.equal(first.isClosed(),false);assert.equal(extra.isClosed(),true);
 const main=tab('https://github.com/');service.context.pages=()=>[first,main,task];
 await service.cleanupStartupBlanks(task,{temporary:true});assert.equal(first.isClosed(),true);assert.equal(main.isClosed(),false);assert.equal(task.isClosed(),false);
});
