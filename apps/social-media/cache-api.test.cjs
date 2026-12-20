'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
test('cache API applies separate byte limits and FIFO without touching notes',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'cache-api-'));process.env.SOCIAL_DATA_DIR=root;
 const {middleware}=require('./host.cjs'),{manager}=require('./cache-store.cjs');
 fs.writeFileSync(path.join(root,'notes.json'),'keep');
 const server=http.createServer((req,res)=>middleware(req,res,()=>{res.writeHead(404);res.end();}));await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port+'/social-app/api/github/cache';
 const call=(suffix='',body)=>fetch(base+suffix,{method:body===undefined?'GET':'POST',headers:{'x-social-request':'1','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 try{
  assert.equal((await fetch(base)).status,403);assert.equal((await call('',{contentMB:-1,translationMB:1})).status,400);
  assert.equal((await call('',{contentMB:2,translationMB:1})).status,200);
  for(const key of ['old','new','latest']){await call('/entry',{bucket:'translation',namespace:'cards',key,value:'中'.repeat(140000)});if(key==='new')assert.notEqual((await(await call('/entry?bucket=translation&namespace=cards&key=old')).json()).value,null);}
  assert.equal((await(await call('/entry?bucket=translation&namespace=cards&key=old')).json()).value,null);
  const stats=await(await call()).json();assert.equal(stats.translation.entries,2);assert.ok(stats.translation.bytes<=1048576);assert.equal(stats.content.entries,0);
  const disabled=await(await call('',{contentMB:2,translationMB:0})).json();assert.equal(disabled.translation.entries,0);assert.equal(fs.readFileSync(path.join(root,'notes.json'),'utf8'),'keep');
  const favorite=(enabled,snapshot)=>fetch(base.replace('/cache','/favorite'),{method:'POST',headers:{'x-social-request':'1','Content-Type':'application/json'},body:JSON.stringify({repo:'Owner/Project',enabled,item:{name:'Owner/Project'},snapshot})});
  assert.equal((await favorite(true,{detail:{readme:'complete'},card:{description:'中文简介'}})).status,200);
  const entry='/entry?bucket=translation&namespace=cards&key=owner%2Fproject';
  assert.equal((await(await call(entry)).json()).value.description,'中文简介');
  assert.equal((await(await call()).json()).translation.bytes,0);
  assert.equal((await(await fetch(base.replace('/cache','/favorite'),{headers:{'x-social-request':'1'}})).json()).items.length,1);
  await favorite(false);assert.equal((await(await call(entry)).json()).value,null);
  assert.equal(manager.projectStore('content','readme').get('owner/project'),undefined);
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));for(const store of [manager.content,manager.translation])clearTimeout(store.timer);assert.ok(path.resolve(root).startsWith(path.join(os.tmpdir(),'cache-api-')));fs.rmSync(root,{recursive:true,force:true});}
});
