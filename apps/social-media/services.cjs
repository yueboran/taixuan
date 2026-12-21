'use strict';
class LayaServices{
 constructor({request=fetch,launch,timeout=180000,interval=1000}={}){this.request=request;this.launch=launch||this.launchLocal;this.timeout=timeout;this.interval=interval;this.pending=null;}
 async healthy(url){try{const r=await this.request(url+'/health',{signal:AbortSignal.timeout(2000)});return r.ok&&(await r.json()).status==='ok';}catch{return false;}}
 async launchLocal(kind){
  if(kind!=='browser')throw Error('标签匹配服务已移除');
  await require('../browser-runtime/decision-service.cjs').launchDecision();
 }
 async ready(kind,url){
  url=url.replace(/\/$/,'');if(await this.healthy(url))return;
  if(!/^http:\/\/(127\.0\.0\.1|localhost):8791$/.test(url))throw Error('浏览器决策服务尚未就绪：'+url);
  await this.launch(kind);
  const deadline=Date.now()+this.timeout;
  while(Date.now()<deadline){if(await this.healthy(url))return;await new Promise(resolve=>setTimeout(resolve,this.interval));}
  throw Error('Laya '+kind+' 服务启动超时，请查看 apps/browser-runtime/laya/.cache/server.log');
 }
 ensure(){
  if(!this.pending)this.pending=this.ready('browser',process.env.BOOK_LAYA_URL||'http://127.0.0.1:8791').finally(()=>{this.pending=null;});
  return this.pending;
 }
}
const key=Symbol.for('starmap.social-laya-services');
const services=globalThis[key]||(globalThis[key]=new LayaServices());
Object.setPrototypeOf(services,LayaServices.prototype);
module.exports={LayaServices,services};
