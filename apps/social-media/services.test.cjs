'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {LayaServices}=require('./services.cjs');
test('startup is shared, launches only unavailable services and waits for health',async()=>{
 const launched=[];const service=new LayaServices({interval:1,timeout:100,launch:kind=>launched.push(kind),request:async url=>({ok:true,json:async()=>({status:url.includes('8810')||launched.includes('browser')?'ok':'unavailable'})})});
 const first=service.ensure();assert.equal(service.ensure(),first);await first;
 assert.deepEqual(launched,['browser']);await service.ensure();assert.deepEqual(launched,['browser']);
});
test('failed startup reports an error and permits retry',async()=>{
 let available=false;const launches=[];
 const service=new LayaServices({interval:1,timeout:5,launch:kind=>launches.push(kind),request:async()=>({ok:available,json:async()=>({status:'ok'})})});
 await assert.rejects(service.ensure(),/启动超时/);
 available=true;await service.ensure();assert.deepEqual(launches.sort(),['browser']);
});
