'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {fetchFastSilentReadme}=require('./github-browser-detail.cjs');
test('silent path prefers uppercase underscore Chinese README and cancels other probes',async()=>{
 const original=global.fetch,signals=[];
 global.fetch=async (url,{signal})=>{signals.push(signal);return {ok:url.endsWith('/main/README_ZH-CN.md'),text:async()=> '# 中文工作台'};};
 try{const result=await fetchFastSilentReadme('fixture/chinese');assert.match(result.fileUrl,/README_ZH-CN\.md$/);assert.equal(result.readme,'# 中文工作台');assert.ok(signals.every(signal=>signal.aborted));}finally{global.fetch=original;}
});

test('default README starts while Chinese probes are pending, but Chinese still wins',async()=>{
 const original=global.fetch;
 let releaseChinese,defaultStarted=false;
 const pendingChinese=new Promise(resolve=>{releaseChinese=resolve;});
 global.fetch=async url=>{
  if(url.endsWith('/README.md'))defaultStarted=true;
  if(url.endsWith('/main/README.zh-CN.md')){
   await pendingChinese;
   return {ok:true,text:async()=> '# 中文优先'};
  }
  return {ok:url.endsWith('/main/README.md'),text:async()=> '# English'};
 };
 try{
  const task=fetchFastSilentReadme('fixture/overlap');
  try{assert.equal(defaultStarted,true,'中文请求未结束时就应开始默认文档请求');}finally{releaseChinese();}
  const result=await task;
  assert.equal(result.readme,'# 中文优先');
 }finally{global.fetch=original;}
});

test('all probes failing returns null and cancels request signals',async()=>{
 const original=global.fetch,signals=[];
 global.fetch=async (_url,{signal})=>{signals.push(signal);return {ok:false,status:404};};
 try{assert.equal(await fetchFastSilentReadme('fixture/missing'),null);assert.ok(signals.every(signal=>signal.aborted));}finally{global.fetch=original;}
});
test('silent path checks Chinese names before falling back to standard README',async()=>{
 const original=global.fetch,calls=[];
 global.fetch=async url=>{calls.push(url);return {ok:url.endsWith('/main/README.md'),text:async()=> '# English'};};
 try{const result=await fetchFastSilentReadme('fixture/english');assert.match(result.fileUrl,/README\.md$/);assert.ok(calls.some(url=>url.includes('README_ZH-CN.md')));assert.ok(calls.some(url=>url.includes('README_CN.md')));}finally{global.fetch=original;}
});
