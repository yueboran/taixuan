'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
function validate(input={}){
 const mode=input.mode||'system';if(!['system','direct','proxy'].includes(mode))throw Error('网络模式无效');
 let server='';
 if(mode==='proxy'){
  try{const u=new URL(input.server);if(!['http:','https:','socks5:'].includes(u.protocol)||u.username||u.password||!u.hostname||u.pathname!=='/'&&u.pathname!==''||u.search||u.hash)throw Error();server=u.origin==='null'?`${u.protocol}//${u.host}`:u.origin;}
  catch{throw Error('请填写有效的HTTP或SOCKS5代理地址（不含账号、密码或路径）');}
 }
 return {mode,server};
}
async function load(root){try{return validate(JSON.parse(await fs.readFile(path.join(root,'browser-network.json'),'utf8')));}catch(e){if(e.code==='ENOENT')return validate();throw e;}}
async function save(root,input){const value=validate(input);await fs.mkdir(root,{recursive:true});const file=path.join(root,'browser-network.json');await fs.writeFile(file+'.tmp',JSON.stringify(value,null,2));await fs.rename(file+'.tmp',file);return value;}
function launchOptions(input){const config=validate(input);return config.mode==='direct'?{args:['--no-proxy-server']}:config.mode==='proxy'?{proxy:{server:config.server}}:{};}
async function testConnection(input){
 const config=validate(input),{chromium,browserPath}=require('../browser-runtime/index.cjs');
 const browser=await chromium.launch({executablePath:await browserPath(),headless:true,timeout:15000,...launchOptions(config)}),started=Date.now();
 try{
  const page=await browser.newPage();await page.goto('https://www.xiaohongshu.com/explore',{waitUntil:'domcontentloaded',timeout:25000});
  const url=new URL(page.url()),redirected=/(^|\.)rednote\.com$/.test(url.hostname),domestic=url.hostname==='www.xiaohongshu.com';
  const blocked=await page.evaluate(()=>/安全验证|访问频繁|请完成验证|网络异常/.test(document.body?.innerText||''));
  return {mode:config.mode,status:redirected?'redirected':domestic?(blocked?'verification':'domestic'):'unexpected',url:url.origin+url.pathname,durationMs:Date.now()-started,message:redirected?'仍被跳转到国际站；浏览器直连无法绕过VPN的TUN或系统路由，请使用合适的网络出口。':domestic?(blocked?'国内站可达，但出现验证或网络提示，请在授权浏览器中检查。':'国内站可达；此测试不代表已登录。'):'未到达预期国内站，请检查网络。'};
 }catch{return {mode:config.mode,status:'failed',durationMs:Date.now()-started,message:'连接失败或超时，请检查代理地址、端口及网络。'};}
 finally{await browser.close();}
}
module.exports={validate,load,save,launchOptions,testConnection};
