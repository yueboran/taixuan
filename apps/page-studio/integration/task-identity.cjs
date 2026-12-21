'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
function taskIdentity(job){
 if(job.kind==='import')return null;
 let source;
 try{
  const url=new URL(job.url);url.hash='';
  const qq=url.hostname==='book.qq.com'&&url.pathname.match(/^\/book-(?:read|detail|chapter)\/(\d+)(?:\/|$)/);
  if(qq)source='qq:'+qq[1];
  else if(job.kind==='weread'&&job.bookId)source='weread:'+job.bookId;
  else if(job.kind==='bqg'&&job.bookId)source='bqg:'+url.hostname+':'+job.bookId;
  else {url.pathname=url.pathname.replace(/\/$/,'');url.searchParams.sort();source=url.href;}
 }catch{return null;}
 return JSON.stringify([source,Number(job.start),Number(job.end),job.format||'visual',job.selector||'']);
}
async function readTasks(engine){
 const jobs=[];let ids;try{ids=await fs.readdir(engine.jobsDir);}catch(e){if(e.code==='ENOENT')return jobs;throw e;}
 for(const id of ids){if(!/^[\da-f-]{36}$/.test(id))continue;jobs.push(await engine.load(id));}
 return jobs;
}
module.exports={taskIdentity,readTasks};
