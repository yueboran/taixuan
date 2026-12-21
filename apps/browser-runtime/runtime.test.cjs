'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,browserPath}=require('./index.cjs');
test('browser location is resolved relative to the project rather than Chrome/Edge or a user profile',()=>{
 assert.ok(chromium.executablePath().startsWith(path.join(__dirname,'browsers')));
 assert.equal(require('../page-studio/lib/capture.cjs').browserPath,browserPath);
});
test('invalid explicit executable fails rather than silently using a system browser',async()=>{
 const previous=process.env.STARMAP_BROWSER_EXECUTABLE;
 process.env.STARMAP_BROWSER_EXECUTABLE=path.join(__dirname,'missing-browser');
 try{await assert.rejects(browserPath(),/ENOENT/);}finally{if(previous===undefined)delete process.env.STARMAP_BROWSER_EXECUTABLE;else process.env.STARMAP_BROWSER_EXECUTABLE=previous;}
});
test('reverse proxy validates public origin before passing a request to the local agent',async()=>{
 const old=process.env.STARMAP_TRUST_PROXY;process.env.STARMAP_TRUST_PROXY='1';
 const {createServer}=require('./server.cjs');
 const server=createServer({middleware:(req,res)=>{res.writeHead(200);res.end(req.headers.origin||'none');}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const headers={'x-starmap-public-host':'localhost:3001','x-starmap-public-scheme':'http'};
 try{
  assert.equal((await fetch(base+'/social-app/api/state',{headers:{...headers,origin:'https://evil.example'}})).status,403);
  assert.equal((await fetch(base+'/social-app/api/state')).status,403);
  const response=await fetch(base+'/social-app/api/state',{headers:{...headers,origin:'http://localhost:3001'}});
  assert.equal(response.status,200);assert.equal(await response.text(),base);
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));if(old===undefined)delete process.env.STARMAP_TRUST_PROXY;else process.env.STARMAP_TRUST_PROXY=old;}
});
