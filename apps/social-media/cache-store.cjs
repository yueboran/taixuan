'use strict';
const fs=require('node:fs'),path=require('node:path');
const MB=1024*1024;
class ByteFifoCache{
 constructor({limit,file,now=Date.now}={}){this.limit=limit;this.file=file;this.now=now;this.records=new Map();this.bytes=2;this.evicted=0;
  if(file)try{for(const [key,value,at] of JSON.parse(fs.readFileSync(file,'utf8')))this.insert(key,value,at);}catch(e){if(e.code!=='ENOENT')console.warn('[cache] Cannot load '+path.basename(file));}
  this.trim();
 }
 insert(key,value,at){const size=Buffer.byteLength(JSON.stringify([key,value,at]),'utf8')+1;this.records.set(key,{value,at,size});this.bytes+=size;}
 get size(){return this.records.size;}
 get(key){return this.records.get(key)?.value;}
 has(key){return this.records.has(key);}
 *keys(){yield* this.records.keys();}
 *entries(){for(const [key,entry] of this.records)yield [key,entry.value];}
 [Symbol.iterator](){return this.entries();}
 delete(key){const old=this.records.get(key);if(!old)return false;this.bytes-=old.size;this.records.delete(key);this.schedule();return true;}
 set(key,value){
  const at=this.now(),size=Buffer.byteLength(JSON.stringify([key,value,at]),'utf8')+1;
  if(size+2>this.limit){this.delete(key);return this;}
  this.delete(key);this.insert(key,value,at);this.trim();this.schedule();return this;
 }
 trim(){while(this.records.size&&this.bytes>this.limit){const key=this.records.keys().next().value;this.delete(key);this.evicted++;}}
 setLimit(limit){this.limit=limit;this.trim();this.schedule();}
 clear(){this.records.clear();this.bytes=2;this.schedule();}
 stats(){return {bytes:this.records.size?this.bytes:0,entries:this.size,limitBytes:this.limit,evicted:this.evicted};}
 schedule(){if(!this.file||this.timer)return;this.timer=setTimeout(()=>{this.timer=null;this.flush();},200);this.timer.unref?.();}
 flush(){if(!this.file)return true;try{fs.mkdirSync(path.dirname(this.file),{recursive:true});fs.writeFileSync(this.file+'.tmp',JSON.stringify([...this.records].map(([key,r])=>[key,r.value,r.at])));fs.renameSync(this.file+'.tmp',this.file);return true;}catch(e){console.warn('[cache] Save failed: '+e.code);return false;}}
 namespace(name){
  const store=this,prefix=name+':';
  return {get:key=>store.get(prefix+key),has:key=>store.has(prefix+key),set:(key,value)=>store.set(prefix+key,value),delete:key=>store.delete(prefix+key),keys:function*(){for(const key of store.keys())if(key.startsWith(prefix))yield key.slice(prefix.length);},entries:function*(){for(const [key,value] of store.entries())if(key.startsWith(prefix))yield [key.slice(prefix.length),value];},get size(){return [...this.keys()].length;}};
 }
}
function createCacheManager(root){
 const configFile=path.join(root,'github-cache-settings.json');let settings={contentMB:100,translationMB:20};
 try{const saved=JSON.parse(fs.readFileSync(configFile,'utf8'));for(const key of Object.keys(settings))if(Number.isInteger(saved[key])&&saved[key]>=0&&saved[key]<=1024)settings[key]=saved[key];}catch{}
 const content=new ByteFifoCache({limit:settings.contentMB*MB,file:path.join(root,'github-content-cache.json')}),translation=new ByteFifoCache({limit:settings.translationMB*MB,file:path.join(root,'github-translation-cache.json')});
 for(const store of [content,translation])for(const [key,value] of [...store])if(/^(readme|ui-cards|ui-readme):/.test(key)&&key!==key.toLowerCase()){store.delete(key);store.set(key.toLowerCase(),value);}
 const favorites=new ByteFifoCache({limit:Infinity,file:path.join(root,'github-favorites-content.json')});
 const canonical=repo=>String(repo).trim().toLowerCase();
 const isFavorite=repo=>favorites.has('favorite:'+canonical(repo));
 function projectStore(bucket,namespace){
  const ordinary={content,translation}[bucket];
  const keyFor=repo=>namespace+':'+canonical(repo);
  const savedKey=repo=>bucket+':'+keyFor(repo);
  return {
   get(repo){return isFavorite(repo)?favorites.get(savedKey(repo)):ordinary.get(keyFor(repo));},
   has(repo){return this.get(repo)!==undefined;},
   set(repo,value){if(isFavorite(repo)){favorites.set(savedKey(repo),value);if(!favorites.flush())throw Error('收藏内容写入磁盘失败');}else ordinary.set(keyFor(repo),value);return this;},
   delete(repo){return isFavorite(repo)?favorites.delete(savedKey(repo)):ordinary.delete(keyFor(repo));}
  };
 }
 function setFavorite(repo,enabled,item){
  repo=canonical(repo);if(!/^[\w.-]+\/[\w.-]+$/.test(repo))throw Error('仓库标识须为 owner/repository');
  if(enabled){
   favorites.set('favorite:'+repo,item||favorites.get('favorite:'+repo)||{});
   for(const [bucket,store] of Object.entries({content,translation}))for(const [key,value] of [...store]){
    if(key.slice(key.indexOf(':')+1).toLowerCase()===repo){favorites.set(bucket+':'+key.toLowerCase(),value);store.delete(key);}
   }
  }else{
   for(const key of [...favorites.keys()])if(key==='favorite:'+repo||key.endsWith(':'+repo))favorites.delete(key);
   for(const store of [content,translation])for(const key of [...store.keys()])if(key.slice(key.indexOf(':')+1).toLowerCase()===repo)store.delete(key);
  }
  if(!favorites.flush())throw Error('收藏内容写入磁盘失败');content.flush();translation.flush();
 }
 return {content,translation,projectStore,isFavorite,setFavorite,favoriteItems:()=>[...favorites].filter(([key])=>key.startsWith('favorite:')).map(([,value])=>value),snapshot:()=>({settings:{...settings},content:content.stats(),translation:translation.stats(),policy:'FIFO'}),save(input){
  for(const key of Object.keys(settings))if(!Number.isInteger(input[key])||input[key]<0||input[key]>1024)throw Error('缓存上限须为0—1024的整数（MB），0表示关闭缓存');
  fs.mkdirSync(root,{recursive:true});fs.writeFileSync(configFile+'.tmp',JSON.stringify({contentMB:input.contentMB,translationMB:input.translationMB}));fs.renameSync(configFile+'.tmp',configFile);
  settings={contentMB:input.contentMB,translationMB:input.translationMB};content.setLimit(settings.contentMB*MB);translation.setLimit(settings.translationMB*MB);content.flush();translation.flush();return this.snapshot();
 }};
}
const manager=createCacheManager(process.env.SOCIAL_DATA_DIR||path.join(__dirname,'数据'));
module.exports={ByteFifoCache,createCacheManager,manager};
