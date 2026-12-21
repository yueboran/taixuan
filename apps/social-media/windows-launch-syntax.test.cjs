'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{spawnSync}=require('node:child_process');
test('native launch scripts parse with the actual Windows PowerShell runtime',{skip:process.platform!=='win32'},()=>{
 for(const file of ['launch-chrome.ps1','show-window.ps1']){
  const script=path.join(__dirname,file).replace(/'/g,"''");
  const command=`$tokens=$null;$errors=$null;[void][System.Management.Automation.Language.Parser]::ParseFile('${script}',[ref]$tokens,[ref]$errors);if($errors.Count){$errors | ForEach-Object {$_.Message};exit 1}`;
  const result=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],{encoding:'utf8',windowsHide:true,timeout:10000});
  assert.equal(result.status,0,file+': '+result.stdout+result.stderr);
 }
});
