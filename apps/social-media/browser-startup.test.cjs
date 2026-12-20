'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {SocialBrowser,connectNativeBrowser}=require('./browser.cjs');
test('concurrent consumers share one startup and can retry a failed startup',async()=>{
 const service=new SocialBrowser();let count=0,release;
 const context={};service.prepare=async()=>{count++;await new Promise(resolve=>release=resolve);return context;};
 const first=service.ready(),second=service.ready();assert.equal(count,1);release();
 assert.equal(await first,context);assert.equal(await second,context);assert.equal(service.preparing,null);
 service.prepare=async()=>{throw Error('fixture failure');};await assert.rejects(service.ready(),/fixture failure/);assert.equal(service.preparing,null);
 service.prepare=async()=>context;assert.equal(await service.ready(),context);
});
test('transient CDP errors reconnect to the same endpoint without another launch',async()=>{
 const calls=[],browser={};
 const engine={connectOverCDP:async(endpoint,options)=>{calls.push({endpoint,options});if(calls.length<3)throw Error('connectOverCDP Timeout');return browser;}};
 assert.equal(await connectNativeBrowser(engine,'http://127.0.0.1:12345'),browser);
 assert.equal(calls.length,3);assert.ok(calls.every(c=>c.endpoint==='http://127.0.0.1:12345'&&c.options.timeout===10000));
 let count=0;await assert.rejects(connectNativeBrowser({connectOverCDP:async()=>{count++;throw Error('unsupported protocol');}},'invalid'),/unsupported protocol/);assert.equal(count,1);
});
