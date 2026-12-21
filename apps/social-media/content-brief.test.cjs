'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {Pool}=require('./pool.cjs');
const {AutoReviewer}=require('./auto-review.cjs');
const {inputHash}=require('./match.cjs');
const id='abcdefabcdefabcdefabcdef';
async function fixture(){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'content-brief-')),pool=new Pool(root);await pool.init();
 const note={id,title:'React组件实测',url:'https://www.xiaohongshu.com/explore/'+id,preview:'实现表单交互。',status:'pending',history:[],likes:70,collects:54,comments:3};
 await pool.mutate(data=>{data.notes.push(note);data.autoReviewSettings={topics:Array.from({length:30},(_,i)=>'候选'+i).join('，')};});
 return {root,pool,note};
}
const output={source:'opencode',status:'ready',decision:'approved',reviewVerdict:'agree',confidence:0.95,topic:'前端',summary:'介绍React表单交互',analysis:'有具体实现方法',scoreReview:'结合已有标签复核',reason:'有实际内容',providerID:'test',modelID:'m'};
test('content brief excludes manual labels',async t=>{
 const {root,pool,note}=await fixture();t.after(()=>fs.rm(root,{recursive:true,force:true}));
 await pool.update(id,{manualTags:{topics:['科技 / 前端开发'],source:'human',inputHash:inputHash(note),at:new Date().toISOString()}});
 const reviewer=new AutoReviewer(pool,{brief:async(n,c,laya)=>{assert.equal(laya,undefined);return output;}});
 assert.equal((await reviewer.brief(id)).brief.status,'ready');
});
test('manual brief ignores candidate count and automatic minimum body size; never calls Laya',async t=>{
 const {root,pool}=await fixture();t.after(()=>fs.rm(root,{recursive:true,force:true}));let generated=0;
 const reviewer=new AutoReviewer(pool,{ensure:async()=>{throw Error('must not ensure Laya');},request:async()=>{throw Error('must not call Laya');},brief:async(note,config,laya)=>{generated++;assert.equal(note.likes,70);assert.equal(laya,undefined);assert.equal(config.topics,'');return output;}});
 const result=await reviewer.brief(id);assert.equal(generated,1);assert.equal(result.brief.status,'ready');assert.equal((await pool.snapshot()).notes[0].status,'pending');
});
test('manual brief ignores all saved native tags and confidences',async t=>{
 const {root,pool,note}=await fixture();t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const topics=[{topic:'科技 / AI',confidence:0.91},{topic:'科技 / 前端开发',confidence:0.87}];
 await pool.update(id,{match:{status:'matched',rubricVersion:'hierarchical-label-v2',inputHash:inputHash(note),topics,bestTopic:topics[0].topic,confidence:0.91}});
 const reviewer=new AutoReviewer(pool,{request:async()=>{throw Error('must not call Laya');},brief:async(n,c,laya)=>{assert.equal(laya,undefined);return output;}});
 assert.equal((await reviewer.brief(id)).brief.status,'ready');
});
test('stale and failed tags are excluded from content analysis',async t=>{
 const {root,pool}=await fixture();t.after(()=>fs.rm(root,{recursive:true,force:true}));
 for(const match of [{status:'matched',rubricVersion:'native-label-v1',inputHash:'stale',topics:[{topic:'旧标签',confidence:0.99}]},{status:'unavailable',reason:'最多支持20个候选标签'}]){
  await pool.update(id,{match});
  const reviewer=new AutoReviewer(pool,{brief:async(n,c,laya)=>{assert.equal(laya,undefined);return output;}});
  assert.equal((await reviewer.brief(id)).brief.status,'ready');
 }
});
test('candidate configuration changes during generation do not invalidate a content brief',async t=>{
 const {root,pool}=await fixture();t.after(()=>fs.rm(root,{recursive:true,force:true}));let release,entered;
 const started=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
 const reviewer=new AutoReviewer(pool,{brief:async()=>{entered();await gate;return output;}});
 const pending=reviewer.brief(id);await started;
 await pool.mutate(data=>{data.autoReviewSettings.topics='重新选择的候选';data.autoReviewSettings.tagDefinitions=[{invalid:'候选配置与手动简报无关'}];});
 release();assert.equal((await pending).brief.status,'ready');
});
test('content or engagement changes during generation invalidate the stale result',async t=>{
 const {root,pool}=await fixture();t.after(()=>fs.rm(root,{recursive:true,force:true}));let release,entered;
 const started=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
 const reviewer=new AutoReviewer(pool,{brief:async()=>{entered();await gate;return output;}});
 const pending=reviewer.brief(id);await started;await pool.update(id,{likes:999});release();
 await assert.rejects(pending,/笔记或设置已变化/);assert.equal((await pool.snapshot()).notes[0].decisionBrief.status,'conflict');
});
test('brief jobs identify their note, clear previous failure, and cancel without accepting late output',async t=>{
 const {root,pool}=await fixture();t.after(()=>fs.rm(root,{recursive:true,force:true}));let release,entered;
 await pool.update(id,{decisionBrief:{source:'opencode',status:'failed',error:'最多支持20个候选标签'}});
 const started=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
 let signal;
 const reviewer=new AutoReviewer(pool,{brief:async(n,c,l,options)=>{signal=options.signal;entered();await gate;return output;}});
 const pending=reviewer.brief(id);await started;
 const task=reviewer.briefTasks().find(t=>t.noteId===id);assert.equal(task.status,'running');assert.equal(task.title,'React组件实测');assert.ok(task.startedAt);
 assert.equal((await pool.snapshot()).notes[0].decisionBrief.error,undefined);
 await reviewer.stopBrief(id);assert.equal(signal.aborted,true);release();
 await assert.rejects(pending,/停止/);
 assert.equal((await pool.snapshot()).notes[0].decisionBrief.status,'cancelled');assert.equal((await pool.snapshot()).notes[0].status,'pending');
 assert.equal(reviewer.briefTasks().find(t=>t.noteId===id).status,'cancelled');
});
