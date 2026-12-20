'use strict';
const path=require('node:path');
const {execFile}=require('node:child_process');
function showNativeWindow(profile, port = Number(process.env.BOOK_CDP_PORT || 43829)){
  return new Promise((resolve,reject)=>execFile('powershell.exe',['-NoProfile','-WindowStyle','Hidden','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'show-window.ps1'),'-ProfilePath',profile,'-Port',String(port)],{windowsHide:true,timeout:15000},(error,stdout)=>{
    if(error||stdout.trim()!=='visible')return reject(new Error('阅读浏览器窗口未能显示，请重试打开浏览器。'));
    resolve();
  }));
}
async function showReader(page,{showWindow}={}){
  let session;
  let restored=false;
  try{
    session=await page.context().newCDPSession(page);
    const {windowId,bounds}=await session.send('Browser.getWindowForTarget');
    if(bounds.windowState==='minimized'){
      await session.send('Browser.setWindowBounds',{windowId,bounds:{windowState:'normal'}});
      restored=true;
    }
  }catch{/* Other Chromium hosts may not expose native window management. */}
  finally{if(session)await session.detach().catch(()=>{});}
  await page.bringToFront();
  if(showWindow)await showWindow();
  return restored;
}
function installBrowserRecovery(engine,open,options={}){
  const showWindow=options.showWindow||(process.platform==='win32'&&engine.root?()=>showNativeWindow(path.join(engine.root,'浏览器会话')):undefined);
  return async url=>{
    let result;
    try{result=await open(url);}
    catch(error){
      if(engine.current || !/Target (?:page|browser|context).*closed|has been closed|Browser closed|disconnected/i.test(error.message))throw error;
      const stale=engine.context;
      if(stale)await stale.close().catch(()=>{});
      engine.context=null;engine.reader=null;
      result=await open(url);
    }
    let restored;
    try{restored=await showReader(engine.reader,{showWindow});}
    catch(error){
      if(engine.current)throw error;
      // A responsive CDP page can outlive its native window. Reuse the profile,
      // saving session cookies through context.close(), rather than claiming success.
      const stale=engine.context;
      if(stale)await stale.close().catch(()=>{});
      engine.context=null;engine.reader=null;
      result=await open(url);
      await showReader(engine.reader,{showWindow});
      restored=true;
    }
    return {...result,message:restored?'阅读浏览器窗口已从最小化恢复，请在独立窗口中阅读或登录。':result.message};
  };
}
module.exports={showReader,installBrowserRecovery};
