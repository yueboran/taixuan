'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {showReader,installBrowserRecovery}=require('./browser.cjs');
const fakePage=state=>{const calls=[];return {calls,context:()=>({newCDPSession:async()=>({send:async(method,args)=>{calls.push({method,args});return method==='Browser.getWindowForTarget'?{windowId:7,bounds:{windowState:state}}:{};},detach:async()=>{}})}),bringToFront:async()=>calls.push({method:'focus'})};};
test('missing native window reopens once and never reports false success',async()=>{
 let opens=0,shows=0,closed=0;
 const engine={context:{close:async()=>closed++}};
 const open=installBrowserRecovery(engine,async()=>{opens++;engine.reader=fakePage('normal');engine.context={close:async()=>closed++};return {message:'opened'};},{showWindow:async()=>{if(++shows===1)throw new Error('hidden');}});
 await open('https://book.qq.com/');assert.equal(opens,2);assert.equal(closed,1);assert.equal(shows,2);
 const failed=installBrowserRecovery(engine,async()=>{engine.reader=fakePage('normal');return {};},{showWindow:async()=>{throw new Error('window not visible');}});
 await assert.rejects(failed('https://book.qq.com/'),/window not visible/);

});
test('minimized reader window is restored before focusing its tab',async()=>{const page=fakePage('minimized');assert.equal(await showReader(page),true);assert.deepEqual(page.calls.map(c=>c.method),['Browser.getWindowForTarget','Browser.setWindowBounds','focus']);assert.equal(page.calls[1].args.bounds.windowState,'normal');});
test('closed context is cleared and reopened, unrelated failures are not retried',async()=>{let attempts=0,closed=false;const page=fakePage('normal'),engine={context:{close:async()=>{closed=true;}}};const open=installBrowserRecovery(engine,async()=>{if(++attempts===1)throw new Error('Target page, context or browser has been closed');engine.reader=page;return {message:'opened'};});assert.equal((await open('https://example.com')).message,'opened');assert.equal(attempts,2);assert.equal(closed,true);let failures=0;await assert.rejects(installBrowserRecovery({},async()=>{failures++;throw new Error('navigation timeout');})('https://example.com'),/timeout/);assert.equal(failures,1);});
