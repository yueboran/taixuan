'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {SocialAgent}=require('./agent.cjs');
test('international redirect stops discovery immediately instead of waiting for domestic links',async()=>{
 const agent=Object.create(SocialAgent.prototype);let waited=false;
 const page={goto:async()=>{},url:()=> 'https://www.rednote.com/',waitForFunction:async()=>{},locator:()=>{waited=true;throw Error('must not wait for links');}};
 await assert.rejects(agent.discover(page,{mode:'home',limit:10},new Set()),/rednote\.com/);assert.equal(waited,false);
});
