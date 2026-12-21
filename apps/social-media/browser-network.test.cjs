'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const network=require('./browser-network.cjs');
test('network modes generate only scoped browser settings and reject invalid proxies',()=>{
 assert.deepEqual(network.launchOptions({mode:'system'}),{});assert.deepEqual(network.launchOptions({mode:'direct'}),{args:['--no-proxy-server']});
 assert.deepEqual(network.launchOptions({mode:'proxy',server:'socks5://127.0.0.1:7890'}),{proxy:{server:'socks5://127.0.0.1:7890'}});
 for(const server of ['file:///etc','http://user:password@localhost:80','http://localhost:80/path','invalid'])assert.throws(()=>network.validate({mode:'proxy',server}));
});
test('network preferences persist per browser data directory',async t=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),'browser-network-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));assert.equal((await network.load(root)).mode,'system');await network.save(root,{mode:'direct'});assert.equal((await network.load(root)).mode,'direct');});
