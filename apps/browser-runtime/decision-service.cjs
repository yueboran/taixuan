'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const execFile=require('node:util').promisify(require('node:child_process').execFile);
const root=path.join(__dirname,'laya');
const tools=path.join(__dirname,'tools');
const uvVersion='0.13.5';
async function uvPath(){
 try{await execFile('uv',['--version']);return 'uv';}catch{}
 const exe=path.join(tools,process.platform==='win32'?'uv.exe':'uv');
 try{await fs.access(exe);return exe;}catch{}
 const arch={x64:'x86_64',arm64:'aarch64'}[process.arch];
 const target={win32:'pc-windows-msvc',linux:'unknown-linux-gnu',darwin:'apple-darwin'}[process.platform];
 if(!arch||!target)throw Error('当前平台不支持自动准备，请使用 Docker 浏览器运行环境。');
 const name=`uv-${arch}-${target}`,suffix=process.platform==='win32'?'.zip':'.tar.gz';
 const url=`https://github.com/astral-sh/uv/releases/download/${uvVersion}/${name}${suffix}`;
 const [binary,checksum]=await Promise.all([fetch(url),fetch(url+'.sha256')]);
 if(!binary.ok||!checksum.ok)throw Error('项目内 Python 管理工具下载失败，请检查网络。');
 const bytes=Buffer.from(await binary.arrayBuffer()),expected=(await checksum.text()).trim().split(/\s+/)[0];
 if(crypto.createHash('sha256').update(bytes).digest('hex')!==expected)throw Error('Python 管理工具校验失败。');
 await fs.mkdir(tools,{recursive:true});const archive=path.join(tools,name+suffix);
 await fs.writeFile(archive,bytes);await execFile('tar',['-xf',archive,'-C',tools]);
 if(process.platform!=='win32')await fs.rename(path.join(tools,name,'uv'),exe);
 await fs.unlink(archive);return exe;
}
async function launchDecision(){
 const uv=await uvPath();
 const env={...process.env,UV_HTTP_TIMEOUT:'180',UV_HTTP_RETRIES:'5',UV_CONCURRENT_DOWNLOADS:'2',UV_PYTHON_INSTALL_DIR:path.join(tools,'python'),UV_PROJECT_ENVIRONMENT:path.join(root,'.venv'),UV_CACHE_DIR:path.join(root,'.cache','uv'),HF_ENDPOINT:process.env.HF_ENDPOINT||'https://hf-mirror.com',HF_HOME:path.join(root,'.cache','hf'),LAYA_BROWSER_MODEL_PATH:path.join(root,'models')};
 await execFile(uv,['sync','--project',root,'--frozen','--no-dev','--python','3.12'],{env,windowsHide:true,timeout:1200000,maxBuffer:4*1024*1024});
 await execFile(uv,['run','--project',root,'--no-sync','python',path.join(root,'prepare_model.py')],{cwd:root,env,windowsHide:true,timeout:1800000,maxBuffer:4*1024*1024});
 const logs=path.join(root,'.cache');await fs.mkdir(logs,{recursive:true});
 const log=await fs.open(path.join(logs,'server.log'),'a');
 try{
  const child=spawn(uv,['run','--project',root,'--no-sync','uvicorn','browser_decision_server:app','--app-dir',root,'--host','127.0.0.1','--port','8791'],{cwd:root,env,windowsHide:true,detached:true,stdio:['ignore',log.fd,log.fd]});
  await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});child.unref();
 }finally{await log.close();}
}
module.exports={uvPath,launchDecision};
