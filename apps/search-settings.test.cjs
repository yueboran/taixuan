const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const http=require('node:http');
const {createMiddleware}=require('./opencode-chat-api.cjs');
const {createSearchSettings,validateSettings}=require('./search-settings.cjs');
const settings={url:'http://127.0.0.1:8081/',engines:['bing','github'],timeoutMs:20000,proxyUrl:''};
function cleanup(project){
  const resolved=path.resolve(project);
  assert.equal(path.dirname(resolved),path.resolve(os.tmpdir()));
  assert.ok(path.basename(resolved).startsWith('starmap-settings-'));
  fs.rmSync(resolved,{recursive:true,force:true});
}
test('validates actual search parameters and rejects credential-bearing or malformed URLs',()=>{
  assert.deepEqual(validateSettings(settings),{...settings,resultLimit:10});
  assert.equal(validateSettings({...settings,resultLimit:35}).resultLimit,35);
  assert.throws(()=>validateSettings({...settings,resultLimit:101}),e=>e.status===400);
  for(const input of [{...settings,url:'file:///tmp/a'},{...settings,url:'http://user:password@localhost'},{...settings,timeoutMs:0},{...settings,engines:['']},{...settings,proxyUrl:'socks5://localhost:7890'}])assert.throws(()=>validateSettings(input),e=>e.status===400);
});
test('save preserves unrelated config, backs up original, applies runtime, and is idempotent',async()=>{
  const project=fs.mkdtempSync(path.join(os.tmpdir(),'starmap-settings-'));
  try {
    const original={$schema:'x',model:'existing/model',mcp:{other:{enabled:true},starmap_search:{type:'local',command:['node','/search/src/server.js'],timeout:60000,environment:{KEEP:'value',SEARXNG_URL:'http://old:8080/'}}}};
    const file=path.join(project,'opencode.json');fs.writeFileSync(file,JSON.stringify(original));
    let applied=0;
    const owner=createSearchSettings({project,isBusy:async()=>false,apply:async()=>{applied++;}});
    await owner.save(settings);
    const saved=JSON.parse(fs.readFileSync(file));
    assert.equal(saved.model,original.model);assert.deepEqual(saved.mcp.other,original.mcp.other);
    assert.equal(saved.mcp.starmap_search.environment.KEEP,'value');
    assert.equal(saved.mcp.starmap_search.environment.SEARXNG_URL,settings.url);
    assert.equal(owner.read().proxyUrl,'');assert.equal(applied,1);
    assert.equal(fs.readdirSync(project).filter(f=>f.endsWith('.bak')).length,1);
    await owner.save(settings);assert.equal(fs.readdirSync(project).filter(f=>f.endsWith('.bak')).length,1);
  }finally{cleanup(project);}
});
test('active conversations block configuration changes before writing',async()=>{
  const owner=createSearchSettings({project:'unused',isBusy:async()=>true,apply:async()=>{throw Error('must not apply');}});
  await assert.rejects(()=>owner.save(settings),e=>e.status===409);
});
test('runtime apply failure restores original config and reports failure',async()=>{
  const project=fs.mkdtempSync(path.join(os.tmpdir(),'starmap-settings-'));
  try{
    const original=JSON.stringify({mcp:{starmap_search:{environment:{SEARXNG_URL:'http://old:8080/'}}}});
    fs.writeFileSync(path.join(project,'opencode.json'),original);
    const owner=createSearchSettings({project,isBusy:async()=>false,apply:async()=>{throw Error('offline');}});
    await assert.rejects(()=>owner.save(settings),/应用失败/);
    assert.equal(fs.readFileSync(path.join(project,'opencode.json'),'utf8'),original);
  }finally{cleanup(project);}
});
test('HTTP success with failed MCP status rolls back instead of claiming save succeeded',async()=>{
  const project=fs.mkdtempSync(path.join(os.tmpdir(),'starmap-settings-'));
  let upstream,server;
  try{
    const original=JSON.stringify({mcp:{starmap_search:{type:'local',command:['node','/search/server.js'],environment:{SEARXNG_URL:'http://old:8080/'}}}});
    fs.writeFileSync(path.join(project,'opencode.json'),original);
    upstream=http.createServer((req,res)=>{
      res.setHeader('Content-Type','application/json');
      const route=req.url.split('?')[0];
      res.end(JSON.stringify(route==='/session'?[]:route==='/session/status'?{}:route==='/mcp'?{starmap_search:{status:'failed',error:'connection refused'}}:true));
    });
    await new Promise(resolve=>upstream.listen(0,'127.0.0.1',resolve));
    const middleware=createMiddleware({project,workspace:path.join(project,'chat'),base:`http://127.0.0.1:${upstream.address().port}`,ensure:async()=>{}});
    server=http.createServer((req,res)=>middleware(req,res,()=>{res.statusCode=404;res.end();}));
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const response=await fetch(`http://127.0.0.1:${server.address().port}/opencode-api/search-settings`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(settings)});
    assert.equal(response.status,503);assert.match((await response.json()).error,/应用失败/);
    assert.equal(fs.readFileSync(path.join(project,'opencode.json'),'utf8'),original);
  }finally{
    if(server)await new Promise(resolve=>server.close(resolve));
    if(upstream)await new Promise(resolve=>upstream.close(resolve));
    cleanup(project);
  }
});
