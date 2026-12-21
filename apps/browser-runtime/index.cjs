'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const execFile=require('node:util').promisify(require('node:child_process').execFile);
// Resolve this before loading Playwright; the default never depends on a user's home.
process.env.PLAYWRIGHT_BROWSERS_PATH ||= path.join(__dirname,'browsers');
const {chromium}=require('playwright-core');
let installing;
async function browserPath(){
 const explicit=process.env.STARMAP_BROWSER_EXECUTABLE||process.env.BOOK_BROWSER;
 if(explicit){await fs.access(explicit);return explicit;}
 const executable=chromium.executablePath();
 try{await fs.access(executable);return executable;}catch{}
 if(!installing)installing=execFile(process.execPath,[require('node:path').join(require('node:path').dirname(require.resolve('playwright-core/package.json')),'cli.js'),'install','chromium','--no-shell'],{env:process.env,windowsHide:true,timeout:600000,maxBuffer:4*1024*1024}).finally(()=>{installing=null;});
 try{await installing;await fs.access(executable);return executable;}
 catch(error){throw new Error('项目浏览器准备失败，请检查首次下载所需的网络后重试。'+error.message);}
}
module.exports={chromium,browserPath};
