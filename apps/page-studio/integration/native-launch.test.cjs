'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {promisify}=require('node:util'),execFile=promisify(require('node:child_process').execFile);
const {browserPath}=require('../lib/capture.cjs');
const {chromium}=require('playwright-core');
const quote=value=>"'"+value.replaceAll("'","''")+"'";
for(const relative of ['launch-chrome.ps1','../../social-media/launch-chrome.ps1']){
 test(`occupied port is reported without terminating its owner: ${relative}`,{skip:process.platform!=='win32',timeout:30000},async()=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'browser-port-test-'));
  const server=require('node:net').createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const port=server.address().port,config=path.join(root,'config.json');
  try{
   await fs.writeFile(config,JSON.stringify({ExecutablePath:await browserPath(),ProfilePath:path.join(root,'profile'),Port:port,Url:'about:blank'}));
   await assert.rejects(execFile('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.resolve(__dirname,relative),'-ConfigFile',config],{windowsHide:true,timeout:20000}),/already in use/);
   assert.equal(server.listening,true);
  }finally{await new Promise(resolve=>server.close(resolve));await fs.rm(root,{recursive:true,force:true});}
 });
 test(`browser launched from a private desktop appears on the user desktop: ${relative}`,{skip:process.platform!=='win32',timeout:60000},async()=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'native browser 中文 '));
  const server=require('node:net').createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const port=server.address().port;await new Promise(resolve=>server.close(resolve));
  const config=path.join(root,'config.json');
  await fs.writeFile(config,JSON.stringify({ExecutablePath:await browserPath(),ProfilePath:path.join(root,'profile 中文'),Port:port,Url:'about:blank'}));
  const log=path.join(root,'launch.log');
  const show=path.join(path.dirname(path.resolve(__dirname,relative)),'show-window.ps1');
  const child=`try { & ${quote(path.resolve(__dirname,relative))} -ConfigFile ${quote(config)} *>&1 | Out-File -Encoding utf8 ${quote(log)}; & ${quote(show)} -Port ${port} *>&1 | Out-File -Append -Encoding utf8 ${quote(log)} } catch { $_.ScriptStackTrace | Out-File -Append -Encoding utf8 ${quote(log)}; $_ | Out-File -Append -Encoding utf8 ${quote(log)}; exit 1 }`;
  const encoded=Buffer.from(child,'utf16le').toString('base64');
  const script=`
. ${quote(path.join(__dirname,'interactive-process.ps1'))}
Add-Type @'
using System;using System.Runtime.InteropServices;
public class TestDesktop {
 [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)] public static extern IntPtr CreateDesktop(string n,IntPtr d,IntPtr m,uint f,uint a,IntPtr s);
 [DllImport("user32.dll")] public static extern bool CloseDesktop(IntPtr h);
}
'@
$name='StarmapTest'+[Guid]::NewGuid().ToString('N')
$desktop=[TestDesktop]::CreateDesktop($name,[IntPtr]::Zero,[IntPtr]::Zero,0,0x10000000,[IntPtr]::Zero)
if($desktop -eq [IntPtr]::Zero){throw 'Cannot create test desktop'}
try {
 $childId=[InteractiveProcess]::Start((Get-Command powershell.exe).Source,'-NoProfile -ExecutionPolicy Bypass -EncodedCommand ${encoded}',('WinSta0\\'+$name))
 $childProcess=Get-Process -Id $childId
 if(-not $childProcess.WaitForExit(30000)){throw 'Launcher timed out'}
 & ${quote(path.join(__dirname,'show-window.ps1'))} -Port ${port}
} finally { [void][TestDesktop]::CloseDesktop($desktop) }
`;
  try{
   const {stdout}=await execFile('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],{windowsHide:true,timeout:50000}).catch(async error=>{throw new Error((await fs.readFile(log,'utf8').catch(()=>''))+'\n'+error.stderr);});
   assert.match(stdout,/visible/);
   assert.match(await fs.readFile(log,'utf8'),/SUCCESS:/);
   assert.match(await fs.readFile(log,'utf8'),/visible/);
  }finally{
   const browser=await chromium.connectOverCDP(`http://127.0.0.1:${port}`).catch(()=>null);
   if(browser){const session=await browser.newBrowserCDPSession();await session.send('Browser.close').catch(()=>{});await browser.close().catch(()=>{});}
  }
 });
}
