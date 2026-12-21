'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {scoreMatch}=require('./match.cjs');
const definitions=[{id:'ai',name:'AI',parent:'科技',description:'人工智能应用与模型',exclude:'仅提及AI不算',examples:'模型部署'},{id:'web',name:'前端',parent:'科技',description:'浏览器页面开发',exclude:'纯后端',examples:'React界面'}];
test('hierarchical labels allow multiple independent native choices and transmit descriptions',async()=>{
 const result=await scoreMatch({title:'AI生成React页面',preview:'模型生成前端组件'},'科技 / AI，科技 / 前端',async(url,options)=>{
  const payload=JSON.parse(options.body);if(payload.state.classificationLevel==='child'){assert.ok(options.body.includes('人工智能应用与模型'));assert.ok(options.body.includes('纯后端'));}
  return {ok:true,json:async()=>({answers:Object.fromEntries(Object.keys(payload.questions).map(key=>[key,{type:'choice',choice:'yes',confidence:0.92}]))})};
 },definitions);
 assert.equal(result.rubricVersion,'hierarchical-label-v3');assert.equal(result.topics.length,2);assert.equal(result.topics[0].parent,'科技');
});
test('incomplete multi-label responses never publish a partial success',async()=>{
 const result=await scoreMatch({title:'内容'},'科技 / AI，科技 / 前端',async()=>({ok:true,json:async()=>({answers:{}})}),definitions);
 assert.equal(result.status,'unavailable');
});
test('more than 20 candidates are batched and uncertainty is retained without a false winner',async()=>{
 const defs=Array.from({length:25},(_,i)=>({...definitions[0],id:'id'+i,name:'标签'+i}));let calls=0;
 const result=await scoreMatch({title:'内容'},defs.map(d=>'科技 / '+d.name).join('，'),async(u,o)=>{
  calls++;const {questions,state}=JSON.parse(o.body);assert.ok(Object.keys(questions).length<=10);
  return {ok:true,json:async()=>({answers:Object.fromEntries(Object.keys(questions).map(k=>[k,{type:'choice',choice:state.classificationLevel==='parent'?'yes':'uncertain',confidence:0.8}]))})};
 },defs);
 assert.equal(calls,4);assert.equal(result.choice,'uncertain');assert.equal(result.confidence,null);assert.equal(result.uncertain.length,25);assert.deepEqual(result.topics,[]);
});
test('description edits invalidate cached native decisions during approval',async()=>{
 const {assess,defaults,settings}=require('./auto-review.cjs');let calls=0;
 const request=async(u,o)=>{calls++;return {ok:true,json:async()=>({answers:Object.fromEntries(Object.keys(JSON.parse(o.body).questions).map(k=>[k,{type:'choice',choice:'yes',confidence:0.9}]))})};};
 const config=settings({...defaults,topics:'科技 / AI，科技 / 前端',tagDefinitions:definitions,minContent:1});
 const note={title:'AI前端',preview:'实现模型生成界面'};
 const original=await scoreMatch(note,config.topics,request,config.tagDefinitions);
 await assess({...note,match:original},config,request);assert.equal(calls,2);
 const edited=settings({...config,tagDefinitions:config.tagDefinitions.map(d=>({...d,description:d.description+'新范围'}))});
 const result=await assess({...note,match:original},edited,request);assert.equal(calls,4);assert.equal(result.labels.length,2);
});
test('hierarchical candidates never become literal content filters',()=>{
 const {config,screen}=require('./pool.cjs');
 const rules=config({topics:'',tagDefinitions:definitions});
 const result=screen({title:'React教程',preview:'组件渲染与交互实现',likes:1,collects:1,comments:1,publishedAt:new Date().toISOString()},rules);
 assert.equal(result.status,'pending');assert.ok(!result.reason.includes('关键词未匹配'));
});
test('low-confidence native yes remains uncertain and its original value is preserved',async()=>{
 const result=await scoreMatch({title:'内容'},'科技 / AI',async(u,o)=>({ok:true,json:async()=>({answers:{tag_0:{type:'choice',choice:'yes',confidence:JSON.parse(o.body).state.classificationLevel==='parent'?0.9:0.31}}})}),[definitions[0]]);
 assert.equal(result.choice,'uncertain');assert.deepEqual(result.topics,[]);assert.equal(result.uncertain[0].choice,'yes');assert.equal(result.uncertain[0].confidence,0.31);
});
