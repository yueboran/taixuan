const {test} = require('node:test');
const assert = require('node:assert/strict');
const {isOwned, permissions, presentMessage, createAPI} = require('./opencode-chat-api.cjs');
test('ownership requires both exact workspace and application marker', () => {
  const session = {directory: 'J:/project/chat', metadata: {starmapChat: true}};
  assert.equal(isOwned(session, 'J:/project/chat'), true);
  assert.equal(isOwned({...session, directory:'J:/project/other'}, 'J:/project/chat'), false);
  assert.equal(isOwned({...session, metadata:{}}, 'J:/project/chat'), false);
});
test('search off denies all tools; on allows only shared search', () => {
  assert.deepEqual(permissions(false), [{permission:'*', pattern:'*', action:'deny'}]);
  assert.deepEqual(permissions(true).at(-1), {permission:'starmap_search_web_run',pattern:'*',action:'allow'});
  assert.equal(permissions(true).length, 2);
});
test('sources retain each original URL, query, time and evidence type from tool output', () => {
  const message = presentMessage({info:{id:'msg1',role:'assistant'},parts:[{id:'prt1',type:'tool',tool:'starmap_search_web_run',state:{status:'completed',output:JSON.stringify({operations:[{ok:true,kind:'search',query:'test',results:[{id:'source_1',title:'Title',url:'https://example.org/a',fetched_at:'2026-10-25',request_query:'test',citation:{evidence_type:'search_snippet'}}]},{ok:false,kind:'open',error:{message:'timeout'}}]})}},{type:'text',text:'answer'}]});
  assert.equal(message.content,'answer');
  assert.deepEqual(message.sources[0], {id:'prt1:source_1',title:'Title',url:'https://example.org/a',query:'test',retrievedAt:'2026-10-25',evidenceType:'search_snippet',sourceId:'source_1',parentSourceId:null,sha256:null});
  assert.equal(message.tools[0].errors[0], 'timeout');
});
test('malformed outputs and non-HTTP source links are not verified evidence', () => {
  const m = presentMessage({info:{id:'x',role:'assistant',error:{name:'APIError',data:{message:'failed'}}},parts:[{type:'tool',tool:'starmap_search_web_run',state:{status:'completed',output:'bad JSON'}},{type:'text',text:'[fake](https://example.org)'}]});
  assert.equal(m.sources.length,0); assert.match(m.error,/failed/); assert.match(m.tools[0].errors[0],/解析/);
});
test('malformed operation entries never hide otherwise readable conversation', () => {
  for(const operations of [[null],[{ok:true,kind:'search',results:[null,7,{}]}],[{ok:true,kind:'search',results:{}}]]) {
    const m=presentMessage({info:{id:'m',role:'assistant'},parts:[{type:'text',text:'retained'},{type:'tool',tool:'starmap_search_web_run',state:{status:'completed',output:JSON.stringify({operations})}}]});
    assert.equal(m.content,'retained');assert.equal(m.sources.length,0);assert.ok(m.tools[0].errors.length);
  }
});
test('failed tool or incomplete open result cannot claim extracted-page evidence', () => {
  for(const status of ['error','completed']) {
    const state={status,[status==='error'?'error':'output']:JSON.stringify({operations:[{ok:true,kind:'open',url:'https://example.org'}]})};
    const m=presentMessage({info:{id:'m',role:'assistant'},parts:[{type:'tool',tool:'starmap_search_web_run',state}]});
    assert.equal(m.sources.length,0);assert.ok(m.tools[0].errors.length);
  }
});
test('foreign session cannot be mutated even when caller knows ID', async () => {
  const calls=[];
  const api=createAPI({workspace:'J:/chat',ensure:async()=>{},request:async(method,url)=>{calls.push([method,url]);return {id:'ses_foreign',directory:'J:/other',metadata:{starmapChat:true}};}});
  await assert.rejects(()=>api('DELETE','/sessions/ses_foreign'), e=>e.status===404);
  assert.equal(calls.length,1); assert.equal(calls[0][0],'GET');
});
test('turn permissions disable native web tools and restore search off on later turns', async () => {
  const calls=[];
  const api=createAPI({workspace:'J:/chat',ensure:async()=>{},request:async(method,url,body)=>{
    calls.push({method,url,body});
    if(url==='/session/ses_test')return {directory:'J:/chat',metadata:{starmapChat:true}};
    if(url==='/experimental/tool/ids')return ['bash','webfetch','websearch','other_mcp_tool'];
    if(method==='GET')return [{info:{id:'msg_error',role:'assistant',error:{data:{message:'provider unavailable'}}},parts:[]}];
    return {};
  }});
  for (const search of [true,false]) {
    const result=await api('POST','/sessions/ses_test/messages',{text:'test',providerID:'p',modelID:'m',search});
    assert.equal(result[0].error,'provider unavailable');
    assert.equal(result[0].content,'');
    const payload=calls.filter(c=>c.method==='POST').at(-1).body;
    assert.deepEqual(payload.tools,{bash:false,webfetch:false,websearch:false,other_mcp_tool:false,starmap_search_web_run:search});
    assert.deepEqual(calls.filter(c=>c.method==='PATCH').at(-1).body.permission,permissions(search));
  }
});
test('concurrent sends to same session are rejected and busy state clears on failure', async () => {
  let finish;
  const waiting=new Promise(resolve=>{finish=resolve;});
  let started;
  const ready=new Promise(resolve=>{started=resolve;});
  const api=createAPI({workspace:'J:/chat',ensure:async()=>{},request:async(method,url)=>{
    if(url==='/session/ses_test' && method==='GET')return {directory:'J:/chat',metadata:{starmapChat:true}};
    if(url==='/experimental/tool/ids')return [];
    if(method==='POST'){started();await waiting;throw new Error('connection failed');}
    return {};
  }});
  const body={text:'hello',providerID:'p',modelID:'m',search:false};
  const first=api('POST','/sessions/ses_test/messages',body);await ready;
  await assert.rejects(()=>api('POST','/sessions/ses_test/messages',body),e=>e.status===409);
  finish();await assert.rejects(()=>first,/connection failed/);
  await assert.rejects(()=>api('POST','/sessions/ses_test/messages',body),/connection failed/);
});
test('a turn waiting on discovery cannot begin while configuration starts applying',async()=>{
  let release;const waiting=new Promise(resolve=>{release=resolve;});
  const settings={saving:false};const calls=[];
  const api=createAPI({workspace:'J:/chat',settings,ensure:async()=>waiting,request:async(method,url)=>{calls.push(method);return {directory:'J:/chat',metadata:{starmapChat:true}};}});
  const turn=api('POST','/sessions/ses_test/messages',{text:'hello',providerID:'p',modelID:'m',search:true});
  settings.saving=true;release();
  await assert.rejects(()=>turn,e=>e.status===409);
  assert.equal(calls.includes('POST'),false);
});
