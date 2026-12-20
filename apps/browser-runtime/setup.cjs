'use strict';
const path=require('node:path');
const {spawnSync}=require('node:child_process');
async function setup(){
 try{require.resolve('playwright-core',{paths:[__dirname]});}
 catch{
  const result=spawnSync(process.platform==='win32'?'pnpm.cmd':'pnpm',['install','--frozen-lockfile'],{cwd:__dirname,stdio:'inherit',shell:process.platform==='win32',windowsHide:true});
  if(result.status!==0)throw Error('项目浏览器依赖安装失败，需要 Node.js 和 pnpm。');
 }
 const executable=await require('./index.cjs').browserPath();
 console.log('[项目浏览器] '+path.relative(__dirname,executable));
 return executable;
}
if(require.main===module)setup().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={setup};
