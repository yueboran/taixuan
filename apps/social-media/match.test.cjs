'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {scoreMatch,inputHash}=require('./match.cjs');
const note={title:'Python工具',preview:'安装Python编写自动化工具的具体步骤'};
test('one native choice call returns only original label and confidence',async()=>{
 let calls=0;const r=await scoreMatch(note,'科技，财经',async(u,o)=>{calls++;const p=JSON.parse(o.body);assert.deepEqual(Object.keys(p.questions),['label']);assert.equal(p.questions.label.type,'choice');assert.deepEqual(p.questions.label.criteria,{tag_0:'科技',tag_1:'财经',none:'以上标签均不适合'});assert.ok(!o.body.includes('weight'));return {ok:true,json:async()=>({answers:{label:{type:'choice',choice:'tag_0',confidence:0.8765}}})};});
 assert.equal(calls,1);assert.equal(r.bestTopic,'科技');assert.equal(r.confidence,0.8765);assert.equal(r.inputHash,inputHash(note));assert.equal(r.dimensions,undefined);assert.equal(r.weights,undefined);
});
test('none is retained without inventing a winner',async()=>{const r=await scoreMatch(note,'科技',async()=>({ok:true,json:async()=>({answers:{label:{type:'choice',choice:'none',confidence:0.9}}})}));assert.equal(r.bestTopic,null);assert.deepEqual(r.topics,[]);assert.equal(r.confidence,0.9);});
test('missing input and invalid answers fail closed',async()=>{
 assert.equal((await scoreMatch(note,'')).status,'not-configured');
 for(const answer of [{type:'score',score:3,confidence:0.8},{type:'choice',choice:'bad',confidence:0.8},{type:'choice',choice:'tag_0',confidence:2}])assert.equal((await scoreMatch(note,'科技',async()=>({ok:true,json:async()=>({answers:{label:answer}})}))).status,'unavailable');
});
test('automatic review reuses a saved native choice without invoking Laya again',async()=>{
 const {assess,defaults}=require('./auto-review.cjs');const stored={status:'matched',rubricVersion:'native-label-v1',inputHash:inputHash(note),preference:'科技',bestTopic:'科技',confidence:0.9};
 const r=await assess({...note,match:stored},{...defaults,topics:'科技',minContent:1},async()=>{throw Error('must not call Laya');});assert.equal(r.label,'科技');assert.equal(r.confidence,0.9);assert.equal(r.score,null);
});
