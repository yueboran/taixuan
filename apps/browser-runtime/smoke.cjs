'use strict';
const {chromium,browserPath}=require('./index.cjs');
async function smoke(){
 const executablePath=await browserPath();
 const browser=await chromium.launch({executablePath,headless:true});
 try{
  const page=await browser.newPage();await page.setContent('<title>Project browser</title><button>Ready</button>');
  await page.getByRole('button',{name:'Ready'}).click();
  if(await page.title()!=='Project browser')throw Error('Browser smoke test failed');
  console.log(JSON.stringify({status:'ok',version:browser.version(),executablePath}));
 }finally{await browser.close();}
}
smoke().catch(error=>{console.error(error);process.exitCode=1;});
