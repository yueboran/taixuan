'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createTranslationService}=require('./translation-fallback.cjs');
const reply=(data,status=200)=>({ok:status===200,status,json:async()=>data});
const local=values=>reply({data:{items:values.map(translated_text=>({translated_text,model:'Hy-MT2-1.8B'}))}});
const cloud=values=>reply({choices:[{message:{content:JSON.stringify(values)}}]});
test('local first, successful cache and duplicate request merging',async()=>{
 let calls=0;const service=createTranslationService({request:async()=>{calls++;return local(['历史证据','项目说明']);}});
 const input={texts:['historical evidence','project description']};
 const [a,b]=await Promise.all([service.handleTranslation(input),service.handleTranslation(input)]);
 assert.equal(a.code,200);assert.equal(a.data.engine,'local');assert.deepEqual(a,b);assert.equal(calls,1);
 assert.equal((await service.handleTranslation(input)).data.cached,true);assert.equal(calls,1);
});
test('passthrough triggers one keyed cloud batch without public translation sites',async()=>{
 const calls=[];const service=createTranslationService({keys:()=>({SiliconFlow:{apiKey:'fixture-key'}}),request:async(url,options)=>{calls.push({url,options});return calls.length===1?reply({data:{items:[{translated_text:'project description',model:'Fallback-Passthrough',warning:'模型禁用'}]}}):cloud(['项目简介']);}});
 const result=await service.handleTranslation({texts:['project description']});assert.equal(result.code,200);assert.equal(result.data.engine,'cloud-fallback');assert.equal(result.data.warnings[0].message,'模型禁用');assert.equal(calls.length,2);
 assert.equal(calls[1].options.headers.Authorization,'Bearer fixture-key');assert.equal(JSON.parse(calls[1].options.body).model,'Qwen/Qwen2.5-7B-Instruct');assert.ok(calls.every(c=>!c.url.includes('mymemory')));
});
test('partial local output falls back only for missing items and preserves order',async()=>{
 let calls=0;const service=createTranslationService({keys:()=>({SiliconFlow:{apiKey:'fixture'}}),request:async(url,options)=>{if(++calls===1)return local(['项目标题','']);assert.deepEqual(JSON.parse(JSON.parse(options.body).messages[1].content),['project description']);return cloud(['项目简介']);}});
 const result=await service.handleTranslation({texts:['project title','project description']});assert.deepEqual(result.data.items.map(i=>i.translated_text),['项目标题','项目简介']);
});
test('failure is explicit, uncached and retryable',async()=>{
 let calls=0;const service=createTranslationService({keys:()=>({}),request:async()=>{calls++;throw Error('offline');}});
 const input={texts:['project description']};assert.equal((await service.handleTranslation(input)).code,503);assert.match((await service.handleTranslation(input)).error,/未配置/);assert.equal(calls,2);assert.equal(service.cache.size,0);
});
test('bad keys, malformed results and untranslated English cannot be cached as success',async()=>{
 for(const output of [reply({},401),reply({choices:[]}),cloud(['project description'])]){
  let count=0;const service=createTranslationService({keys:()=>({SiliconFlow:{apiKey:'secret-fixture'}}),request:async()=>++count===1?reply({},503):output});
  const result=await service.handleTranslation({texts:['project description']});assert.equal(result.code,502);assert.ok(result.error);assert.ok(!JSON.stringify(result).includes('secret-fixture'));assert.equal(service.cache.size,0);
 }
});
test('invalid batches do not invoke a model',async()=>{
 const service=createTranslationService({request:()=>{throw Error('must not call');}});
 for(const input of [{texts:[]},{texts:[42]},{texts:['x'],target_lang:{}}])assert.equal((await service.handleTranslation(input)).code,400);
});
test('a product title may remain English while the description must be translated',async()=>{
 let calls=0;const service=createTranslationService({request:async()=>{calls++;return local(['Cinema 4D','完整的桌面安装包，所有工具均可使用。']);}});
 const result=await service.handleTranslation({texts:['Cinema 4d','Complete desktop installation build, all tools ready to run.'],fields:['title','description']});
 assert.equal(result.code,200);assert.equal(result.data.engine,'local');assert.equal(result.data.items[0].preserved,true);assert.equal(calls,1);
});
test('title preservation cannot hide an untranslated description or reuse another field policy cache',async()=>{
 let calls=0;const service=createTranslationService({keys:()=>({}),request:async()=>{calls++;return local(['Cinema 4D']);}});
 assert.equal((await service.handleTranslation({texts:['Cinema 4d'],fields:['title']})).code,200);
 assert.equal((await service.handleTranslation({texts:['Cinema 4d'],fields:['description']})).code,503);assert.equal(calls,2);
 const unready=createTranslationService({keys:()=>({}),request:async()=>local(['Cinema 4D','A desktop installation build'])});
 assert.equal((await unready.handleTranslation({texts:['Cinema 4D','A desktop installation build'],fields:['title','description']})).code,503);
});
test('cloud fallback can preserve a product title too',async()=>{
 let calls=0;const service=createTranslationService({keys:()=>({SiliconFlow:{apiKey:'fixture'}}),request:async()=>++calls===1?reply({},503):cloud(['Cinema 4D'])});
 const result=await service.handleTranslation({texts:['Cinema 4d'],fields:['title']});assert.equal(result.code,200);assert.equal(result.data.items[0].preserved,true);assert.equal(result.data.engine,'cloud-fallback');
});
