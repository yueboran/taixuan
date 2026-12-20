'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {SocialAgent}=require('./agent.cjs');
test('saved login with no live context restores browser before creating the collection page',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'agent-session-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 let restored=0,created=0,closed=0,discovered=0;
 const page={on:()=>{},close:async()=>{closed++;}};
 const browser={root,context:null,state:async()=>({status:'logged-in',browserActive:false}),ready:async()=>{restored++;const context={newPage:async()=>{created++;return page;}};browser.context=context;return context;},save:async()=>{}};
 const agent=new SocialAgent(browser);agent.discover=async()=>{discovered++;};
 await agent.start('discover',{});await agent.work;
 assert.equal(agent.task.status,'done');assert.equal(restored,1);assert.equal(created,1);assert.equal(discovered,1);assert.equal(closed,1);
});
test('browser restoration failure reports the real error instead of dereferencing null',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'agent-session-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const browser={root,context:null,state:async()=>({status:'logged-in'}),ready:async()=>{throw Error('浏览器连接恢复失败');},save:async()=>{}};
 const agent=new SocialAgent(browser);await agent.start('discover',{});await agent.work;
 assert.equal(agent.task.status,'failed');assert.equal(agent.task.error,'浏览器连接恢复失败');
});
