'use strict';
const http=require('node:http');
function createServer({middleware=require('../social-media/host.cjs').middleware}={}){
 return http.createServer((req,res)=>{
  if(req.url==='/health'){res.writeHead(200,{'Content-Type':'application/json'});return res.end('{"status":"ok"}');}
  if(process.env.STARMAP_TRUST_PROXY==='1'){
   const host=req.headers['x-starmap-public-host'],scheme=req.headers['x-starmap-public-scheme'];
   if(!host||!['http','https'].includes(scheme)||(req.headers.origin&&req.headers.origin!==`${scheme}://${host}`)){
    res.writeHead(403);return res.end('Only same-origin workbench requests are allowed');
   }
   if(req.headers.origin)req.headers.origin='http://'+req.headers.host;
  }
  if(req.url?.startsWith('/studio-app/')){
   const headers={...req.headers,host:'127.0.0.1:43824'};
   if(headers.origin)headers.origin='http://127.0.0.1:43824';
   const upstream=http.request({hostname:'127.0.0.1',port:43824,path:req.url,method:req.method,headers},response=>{
    res.writeHead(response.statusCode,response.headers);response.pipe(res);
   });
   upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end('Browser studio unavailable');});
   req.pipe(upstream);return;
  }
  middleware(req,res,()=>{res.writeHead(404);res.end();});
 });
}
if(require.main===module){
 require('./index.cjs').browserPath().then(()=>{
  const server=createServer();
  server.listen(Number(process.env.BROWSER_AGENT_PORT||43825),'0.0.0.0');
  const stop=()=>server.close(()=>process.exit(0));
  process.on('SIGTERM',stop);process.on('SIGINT',stop);
 }).catch(error=>{console.error(error);process.exitCode=1;});
}
module.exports={createServer};
