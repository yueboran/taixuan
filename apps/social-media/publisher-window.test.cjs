'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {ensurePublishPage}=require('./publisher.cjs');
test('publishing restores a minimized CDP window before native visibility checks without touching draft',async()=>{
 const calls=[];let restored=false;
 const page={isClosed:()=>false,url:()=> 'https://creator.xiaohongshu.com/publish/publish?target=image',bringToFront:async()=>calls.push('foreground'),context:()=>({newCDPSession:async()=>({send:async(command)=>{calls.push(command);if(command==='Browser.getWindowForTarget')return {windowId:1,bounds:{windowState:'minimized'}};if(command==='Browser.setWindowBounds')restored=true;},detach:async()=>{}})}),locator:()=>({filter:()=>({count:async()=>0})})};
 const browser={ready:async opts=>{calls.push(opts);},context:{pages:()=>[page]},showWindow:async()=>{assert.equal(restored,true);calls.push('visible');}};
 assert.equal(await ensurePublishPage(browser),page);assert.deepEqual(calls[0],{forAuth:true});assert.ok(calls.indexOf('Browser.setWindowBounds')<calls.indexOf('visible'));
});
test('native window failure never leaks raw shell output into publishing errors',async()=>{
 const page={isClosed:()=>false,url:()=> 'https://creator.xiaohongshu.com/publish/publish',bringToFront:async()=>{},context:()=>({newCDPSession:async()=>{throw Error('unsupported');}})};
 const browser={ready:async()=>{},context:{pages:()=>[page]},showWindow:async()=>{throw Error('Command failed: powershell.exe #< CLIXML Dedicated browser window is not visible.');}};
 await assert.rejects(ensurePublishPage(browser),error=>/浏览器窗口/.test(error.message)&&!error.message.includes('CLIXML')&&!error.message.includes('powershell.exe'));
});
