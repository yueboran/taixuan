const {test}=require('node:test');
const assert=require('node:assert/strict');
const {SocialBrowser}=require('./browser.cjs');
test('BOSS native login coalesces requests and polling never navigates or attaches',async()=>{
 const browser=new SocialBrowser();
 browser.platform='boss';
 Object.defineProperty(browser,'nativeBoss',{value:true});
 const calls=[];
 browser.bossWindow=async(open=false)=>{calls.push(open);return {status:'logged-out'};};
 browser.ready=()=>assert.fail('must not attach to the native login window');
 await Promise.all([browser.open(),browser.open()]);
 assert.equal((await browser.state()).status,'logged-out');
 await browser.state();
 assert.deepEqual(calls,[true,false,false]);
});
test('existing BOSS page survives repeated open and status checks',async()=>{
 const browser=new SocialBrowser(undefined,{headless:true});
 browser.platform='boss';
 const page={url:()=> 'https://www.zhipin.com/web/user/',isClosed:()=>false,
   bringToFront:async()=>{},evaluate:async()=> 'logged-out'};
 browser.context={pages:()=>[page]};
 await browser.open();
 await browser.open();
 assert.equal((await browser.state()).status,'logged-out');
});
