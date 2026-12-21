'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
test('auto-review HTTP API enforces local request headers, validates settings and paginates durable manual audit',async()=>{
 process.env.SOCIAL_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'auto-review-api-'));
 const {middleware,agent}=require('./host.cjs');const server=http.createServer((req,res)=>middleware(req,res,()=>{res.writeHead(404);res.end();}));await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/social-app/api/';
 const call=(route,data,headers={})=>fetch(base+route,{method:data===undefined?'GET':'POST',headers:{'x-social-request':'1',...(data===undefined?{}:{'content-type':'application/json'}),...headers},body:data===undefined?undefined:JSON.stringify(data)});
 try{
  assert.equal((await fetch(base+'auto-review/settings')).status,403);
  assert.equal((await call('auto-review/settings',undefined,{origin:'https://evil.example'})).status,403);
  assert.equal((await call('auto-review/settings',{minConfidence:2})).status,400);
  assert.equal((await(await call('browser/network')).json()).mode,'system');
  assert.equal((await call('browser/network',{mode:'proxy',server:'file:///invalid'})).status,400);
  assert.equal((await call('browser/network',{mode:'direct'})).status,200);
  assert.equal((await(await call('browser/network')).json()).mode,'direct');
  const result=await call('auto-review/settings',{topics:'浏览器工具',enabled:false,analysisLimit:200});assert.equal(result.status,200);
  assert.equal((await(await call('auto-review/settings')).json()).settings.analysisLimit,200);
  await agent.ready;const note=await agent.pool.visit('https://www.xiaohongshu.com/explore/abcdefabcdefabcdefabcdef','待审批测试');await agent.pool.update(note.id,{phase:null});
  assert.equal((await call('review',{id:note.id,status:'approved',instructions:'人工核验通过'})).status,200);
  const logs=await(await call('auto-review/logs?noteId='+note.id+'&offset=0&limit=10')).json();assert.equal(logs.total,1);assert.equal(logs.items[0].actor,'user');assert.equal(logs.items[0].instructions,'人工核验通过');
  assert.equal((await call('auto-review/logs?offset=-1')).status,400);
  assert.equal((await call('auto-review/run',{})).status,200);
  assert.equal((await call('score',{id:note.id,preference:'AI'})).status,404);
  const state=await(await call('workflow')).json();assert.equal(state.reviewLogs,undefined);assert.equal(state.notes[0].status,'approved');
  const decision=require('./decision-brief.cjs'),original=decision.generateBrief;let entered;
  const modelStarted=new Promise(resolve=>entered=resolve);
  decision.generateBrief=async(n,c,l,{signal})=>{entered();return new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));};
  try{
   await agent.pool.update(note.id,{preview:'具体内容，验证按卡片异步启动及停止。'});
   const started=await call('auto-review/brief-start',{id:note.id});assert.equal(started.status,200);
   const job=await started.json();assert.equal(job.noteId,note.id);assert.equal(job.status,'running');assert.ok(job.startedAt);await modelStarted;
   const snapshot=await(await call('workflow')).json();assert.ok(snapshot.briefTasks.some(t=>t.noteId===note.id&&t.status==='running'));
   assert.equal((await call('auto-review/brief-stop',{id:note.id})).status,200);
   let stopped;for(let retry=0;retry<20;retry++){stopped=await(await call('workflow')).json();if(stopped.notes[0].decisionBrief.status==='cancelled')break;await new Promise(resolve=>setTimeout(resolve,5));}
   assert.equal(stopped.notes[0].decisionBrief.status,'cancelled');assert.equal(stopped.notes[0].status,'approved');
  }finally{decision.generateBrief=original;}
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
