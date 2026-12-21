'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {VisitPacer}=require('./visit-pacer.cjs');
test('first visit is immediate and subsequent visits add a random 0–1000 ms',async()=>{
 let now=0,calls=0;const waits=[],values=[0,0.5,0.999999];
 const pacer=new VisitPacer({now:()=>now,random:()=>{calls++;return values.shift();},sleep:async ms=>{waits.push(ms);now+=ms;}});
 assert.equal((await pacer.wait()).waitedMs,0);assert.equal(calls,0);
 assert.equal((await pacer.wait()).waitedMs,0);
 assert.equal((await pacer.wait()).waitedMs,500);
 now+=5000; // Processing time does not replace the requested additional random gap.
 assert.equal((await pacer.wait()).waitedMs,1000);
 assert.ok(waits.every(ms=>ms<=100));assert.equal(calls,3);
});
test('stop interrupts the gap and never starts the next visit',async()=>{
 let now=0,stop=false;
 const pacer=new VisitPacer({now:()=>now,random:()=>0.999999,sleep:async ms=>{now+=ms;stop=true;}});
 await pacer.wait();assert.deepEqual(await pacer.wait(()=>stop),{stopped:true});assert.equal(now,100);
 assert.deepEqual(await pacer.wait(()=>true),{stopped:true});assert.equal(now,100);
});
