'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {scoreMatch}=require('./match.cjs');
const defs=[{id:'web',name:'前端',parent:'科技',description:'Web界面'},{id:'stock',name:'股票',parent:'财经',description:'证券投资'},{id:'ball',name:'篮球',parent:'体育',description:'篮球比赛'}];
const pref=defs.map(d=>d.parent+' / '+d.name).join('，');
test('only accepted parent categories reach second-stage classification; explicit no never enters pending',async()=>{
 const stages=[];
 const result=await scoreMatch({title:'CSS动画'},pref,async(u,o)=>{
  const p=JSON.parse(o.body);stages.push(p.state.classificationLevel);
  const answers=Object.fromEntries(Object.keys(p.questions).map((key,i)=>[key,{type:'choice',choice:p.state.classificationLevel==='parent'?(i===0?'yes':'no'):'yes',confidence:p.state.classificationLevel==='parent'&&i>0?0.2:0.9}]));
  if(p.state.classificationLevel==='child'){assert.equal(Object.keys(p.questions).length,1);assert.ok(o.body.includes('科技 / 前端'));assert.ok(!o.body.includes('财经 / 股票'));}
  return {ok:true,json:async()=>({answers})};
 },defs);
 assert.deepEqual(stages,['parent','child']);assert.equal(result.rubricVersion,'hierarchical-label-v3');assert.deepEqual(result.topics.map(t=>t.topic),['科技 / 前端']);assert.deepEqual(result.uncertain,[]);assert.equal(result.parentEvaluations.length,3);
});
test('uncertain parent never triggers child calls or floods pending with its children',async()=>{
 let calls=0;const r=await scoreMatch({title:'不确定内容'},pref,async(u,o)=>{calls++;return {ok:true,json:async()=>({answers:Object.fromEntries(Object.keys(JSON.parse(o.body).questions).map(k=>[k,{type:'choice',choice:'uncertain',confidence:0.7}]))})};},defs);
 assert.equal(calls,1);assert.deepEqual(r.evaluations,[]);assert.deepEqual(r.uncertain,[]);assert.equal(r.parentUncertain.length,3);assert.equal(r.choice,'uncertain');
});
