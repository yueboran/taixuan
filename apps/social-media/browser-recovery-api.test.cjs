'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http');
test('successful authorization clears only a previous browser startup failure',async()=>{
 const {middleware,browser,agent}=require('./host.cjs');
 const server=http.createServer((req,res)=>middleware(req,res,()=>{res.writeHead(404);res.end();}));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const open=browser.open,task=agent.task;browser.open=async()=>({message:'fixture connected'});
 const call=()=>fetch('http://127.0.0.1:'+server.address().port+'/social-app/api/open',{method:'POST',headers:{'x-social-request':'1'}});
 try{
  agent.task={status:'failed',error:'独立浏览器未能在桌面启动，请检查本机启动日志后重试。',logs:[{message:'original failure'}]};
  assert.equal((await call()).status,200);assert.equal(agent.task.status,'idle');assert.equal(agent.task.error,undefined);assert.equal(agent.task.logs[0].message,'original failure');
  agent.task={status:'failed',error:'正文未读取到',logs:[]};await call();assert.equal(agent.task.status,'failed');assert.equal(agent.task.error,'正文未读取到');
 }finally{browser.open=open;agent.task=task;server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
