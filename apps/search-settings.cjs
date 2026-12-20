'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const fail=(status,message)=>Object.assign(new Error(message),{status});
function validURL(input,optional=false){
  if(optional && input==='')return '';
  if(typeof input!=='string'||input.length>2048)throw fail(400,'请输入有效的 HTTP(S) 地址。');
  try{const u=new URL(input);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.hash||u.search)throw Error();return u.href;}catch{throw fail(400,'地址需使用 HTTP(S)，且不包含账号密码、查询参数或片段。');}
}
function validateSettings(input){
  if(!input||typeof input!=='object')throw fail(400,'搜索配置格式无效。');
  const url=validURL(input.url);
  if(!Array.isArray(input.engines)||input.engines.length<1||input.engines.length>16||input.engines.some(e=>typeof e!=='string'||!e.trim()||e.length>100||e.includes(',')))throw fail(400,'请选择1到16个搜索引擎，名称用逗号分隔。');
  if(!Number.isInteger(input.timeoutMs)||input.timeoutMs<100||input.timeoutMs>120000)throw fail(400,'单次请求超时应为0.1到120秒。');
  const resultLimit=input.resultLimit ?? 10;
  if(!Number.isInteger(resultLimit)||resultLimit<1||resultLimit>100)throw fail(400,'返回结果条数应为 1 到 100。');
  return {resultLimit,url,engines:[...new Set(input.engines.map(e=>e.trim()))],timeoutMs:input.timeoutMs,proxyUrl:validURL(input.proxyUrl,true)};
}
function createSearchSettings({project,isBusy,apply}){
  const file=path.join(project,'opencode.json');let saving=false;
  function config(){
    const value=JSON.parse(fs.readFileSync(file,'utf8'));
    if(!value.mcp?.starmap_search)throw fail(503,'项目未配置联网搜索服务。');
    return value;
  }
  function read(){
    const env=config().mcp.starmap_search.environment ?? {};
    return {resultLimit:Number(env.COMPANY_SEARCH_LIMIT ?? 10),url:env.SEARXNG_URL ?? 'http://localhost:8080/',engines:(env.SEARCH_ENGINES ?? 'bing').split(',').map(s=>s.trim()).filter(Boolean),timeoutMs:Number(env.SEARCH_TIMEOUT_MS ?? 20000),proxyUrl:env.SEARCH_PROXY_URL ?? ''};
  }
  async function save(input){
    const value=validateSettings(input);
    if(saving)throw fail(409,'搜索设置正在保存，请稍候。');
    saving=true;
    try{
      if(await isBusy())throw fail(409,'有 OpenCode 对话正在响应，请完成后再保存搜索设置。');
      const previous=fs.readFileSync(file,'utf8'),next=config();
      const mcp=next.mcp.starmap_search;
      mcp.environment={...mcp.environment,SEARXNG_URL:value.url,COMPANY_SEARCH_LIMIT:String(value.resultLimit),SEARCH_ENGINES:value.engines.join(','),SEARCH_TIMEOUT_MS:String(value.timeoutMs),SEARCH_PROXY_URL:value.proxyUrl};
      // The shared tool permits 4 search + 4 open + 4 find operations, performed serially.
      mcp.timeout=Math.max(mcp.timeout ?? 60000,value.timeoutMs*12+1000);
      const text=JSON.stringify(next,null,2)+'\n';
      if(text===previous)return value;
      fs.copyFileSync(file,`${file}.search-settings-${Date.now()}.bak`);
      const temporary=`${file}.search-settings.tmp`;
      fs.writeFileSync(temporary,text);fs.renameSync(temporary,file);
      try{await apply();}
      catch{
        fs.writeFileSync(temporary,previous);fs.renameSync(temporary,file);
        // Reapply the restored configuration if the first attempt partially applied it.
        let restored=true;try{await apply();}catch{restored=false;}
        throw fail(503,`配置应用失败，已恢复原配置文件。${restored?'':'服务暂未恢复，请检查 OpenCode 连接。'}`);
      }
      return value;
    }finally{saving=false;}
  }
  async function serviceFor(input){
    const value=validateSettings(input);
    const mcp=config().mcp.starmap_search;
    const entry=mcp.command?.[1];
    if(typeof entry!=='string'||!path.isAbsolute(entry))throw fail(503,'无法定位项目搜索服务，请检查 MCP 配置。');
    const {SearchService,configFromEnv}=await import(pathToFileURL(path.join(path.dirname(entry),'search.js')).href);
    const env={...mcp.environment,SEARXNG_URL:value.url,COMPANY_SEARCH_LIMIT:String(value.resultLimit),SEARCH_ENGINES:value.engines.join(','),SEARCH_TIMEOUT_MS:String(value.timeoutMs),SEARCH_PROXY_URL:value.proxyUrl};
    return new SearchService(configFromEnv(env));
  }
  async function discover(input){
    const health=await (await serviceFor(input)).doctor();
    return {engines:health.available_engines};
  }
  async function test(input){
    const value=validateSettings(input);
    const service=await serviceFor(value);
    const health=await service.doctor();
    const checks=[];
    const sources=new Map();
    // Bound concurrency so the connectivity test does not overload the shared upstream proxy.
    for(let offset=0;offset<value.engines.length;offset+=2){
      const batch=await Promise.all(value.engines.slice(offset,offset+2).map(async engine=>{
        const query=engine==='baidu'?'中国科学院':'searxng';
        const started=Date.now();
        if(!health.available_engines.includes(engine)){
          return {engine,query,results:[],errors:['实例未加载或未启用该引擎'],elapsedMs:0};
        }
        try{
          const response=await service.run({search_query:[{q:query,engines:[engine]}],response_length:'short'});
          const op=response.operations[0];
          const results=op?.results ?? [];
          const errors=op?.ok ? op.unresponsive_engines ?? [] : [op?.error?.message ?? '搜索失败'];
          return {engine,query,results,errors,elapsedMs:Date.now()-started};
        }catch(error){
          return {engine,query,results:[],errors:[error.message],elapsedMs:Date.now()-started};
        }
      }));
      for(const {results, ...check} of batch){
        for(const item of results)sources.set(item.url,{title:item.title,url:item.url});
        checks.push({...check,resultCount:results.length});
      }
    }
    return {reachable:true,status:sources.size?'ok':'empty',resultCount:sources.size,
      engines:health.available_engines,errors:checks.filter(check=>check.errors.length),
      sources:[...sources.values()],query:'按引擎分别测试',checks};
  }
  return {read,save,test,discover,get saving(){return saving;}};
}
module.exports={createSearchSettings,validateSettings};
