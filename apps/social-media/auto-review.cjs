'use strict';
const crypto=require('node:crypto');
const count=s=>Array.from(String(s||'')).length;
const clip=(s,n)=>Array.from(String(s||'')).slice(0,n).join('');
const hash=value=>crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const defaults={topicLimit:30,summaryLimit:100,reviewLimit:120,providerID:'',modelID:'',enabled:false,tagDefinitions:[],topics:'',criteria:'内容应提供具体事实、实例或可复用方法，避免纯广告、空泛口号和标题党。',minConfidence:0.8,minContent:40,batchSize:10,analysisLimit:180,reasonLimit:100,evidenceLimit:120,inputLimit:4000};
function settings(input={}){
 const value={...defaults,...input};
 value.tagDefinitions=[];value.topics='';
 if(typeof value.enabled!=='boolean')throw Error('自动审批开关无效');
 for(const [key,max] of [['topics',value.tagDefinitions.length?6000:500],['criteria',1000]]){if(typeof value[key]!=='string'||count(value[key])>max)throw Error(`${key==='topics'?'审批主题':'审核标准'}最多${max}字`);value[key]=value[key].trim();}
 for(const [key,min,max] of [['minContent',1,2000],['batchSize',1,30],['analysisLimit',80,2000],['reasonLimit',40,1000],['evidenceLimit',30,1000],['inputLimit',100,20000],['topicLimit',10,200],['summaryLimit',30,1000],['reviewLimit',40,1000]])if(!Number.isInteger(value[key])||value[key]<min||value[key]>max)throw Error(`${key}须为${min}—${max}的整数`);
 if(!Number.isFinite(value.minConfidence)||value.minConfidence<0||value.minConfidence>1)throw Error('最低置信度须为0%—100%');
 if(value.minContent>value.inputLimit)throw Error('最少正文字数不能超过模型输入上限');
 for(const key of ['providerID','modelID'])if(typeof value[key]!=='string'||value[key].length>200)throw Error('OpenCode模型标识无效');
 if(Boolean(value.providerID)!==Boolean(value.modelID))throw Error('请同时选择OpenCode提供商和模型');
 return Object.fromEntries(Object.keys(defaults).map(key=>[key,value[key]]));
}
function sourceOf(note,config){return {id:note.id,url:note.url,title:clip(note.title,500),content:clip(note.preview,config.inputLimit),contentLength:count(note.preview),contentHash:hash(note.preview||''),likes:note.likes??null,collects:note.collects??null,comments:note.comments??null,publishedAt:note.publishedAt||null,dateRaw:note.dateRaw||null};}
function attemptKey(note,config){return hash({input:sourceOf(note,config),config:{...config,enabled:undefined},manual:note.history?.filter(h=>!['ai-auto-review','opencode-brief'].includes(h.actor)).at(-1)||null});}
function contentSettings(input={}){return settings({...input,topics:'',tagDefinitions:[],enabled:false});}
function contentKey(note,config){return hash({input:sourceOf(note,config),config,manual:note.history?.filter(h=>!['ai-auto-review','opencode-brief'].includes(h.actor)).at(-1)||null});}
async function analyzeContent(note,config,briefGenerator=require('./decision-brief.cjs').generateBrief,options={}){
 const input=sourceOf(note,config);
 const brief=await briefGenerator(note,config,undefined,options);
 let decision=brief.decision==='approved'?'approved':brief.decision==='rejected'?'ignored':'manual',reason=brief.reason;
 if(brief.confidence<config.minConfidence||input.contentLength>config.inputLimit){decision='manual';reason='模型结论置信度不足或正文被截断，供人工复核。'+reason;}
 return {decision,score:null,confidence:brief.confidence,reason:clip(reason,config.reasonLimit),analysis:brief.analysis,evidence:'',input,model:brief.providerID+'/'+brief.modelID,textMethod:'OpenCode内容与互动数据分析',rubricVersion:'content-brief-v2',outcome:'assessed',brief:{...brief,effectiveDecision:decision,applicationReason:clip(reason,config.reasonLimit),inputHash:input.contentHash,settingsHash:hash(config)}};
}
async function evaluate(note,config,request=fetch,briefGenerator=require('./decision-brief.cjs').generateBrief){
 return analyzeContent(note,config,briefGenerator);
}
class AutoReviewer{
 constructor(pool,{request=fetch,ensure=async()=>{},brief}={}){this.pool=pool;this.request=request;this.ensure=ensure;this.briefGenerator=brief;this.work=null;this.stopping=false;this.status={running:false};}
 async current({forContent=false}={}){const data=await this.pool.snapshot();const input=data.autoReviewSettings||{topics:data.rules?.tagDefinitions?.length?data.rules.tagDefinitions.map(d=>d.parent?d.parent+' / '+d.name:d.name).join('，'):data.rules?.topics||'',tagDefinitions:data.rules?.tagDefinitions||[]};return forContent?contentSettings(input):settings(input);}
 async save(input){const next=settings(input);await this.pool.mutate(data=>{const previous=data.autoReviewSettings||defaults;data.autoReviewSettings=next;(data.reviewLogs||=[]).push({id:crypto.randomUUID(),at:new Date().toISOString(),type:'settings',actor:'user',before:previous,settings:next});});return next;}
 async logs({offset=0,limit=20,noteId=''}={}){await this.pool.init();await this.pool.tail.catch(()=>{});const list=(this.pool.data.reviewLogs||[]).filter(log=>!noteId||log.noteId===noteId).slice().reverse();return {items:structuredClone(list.slice(offset,offset+limit)),total:list.length,offset,limit};}
 async run({automatic=false,force=false}={}){
  if(this.work)throw Error('AI自动审批正在执行');
  this.stopping=false;this.status={running:true,processed:0,approved:0,ignored:0,manual:0,failed:0,startedAt:new Date().toISOString(),runId:crypto.randomUUID()};
  this.work=this.execute({automatic,force}).catch(error=>{this.status.error=error.message;}).finally(()=>{this.status.running=false;this.status.finishedAt=new Date().toISOString();this.work=null;});
  return {...this.status};
 }
 stop(){this.stopping=true;this.status.stopping=true;return {...this.status};}
 async execute({automatic,force}){
  const config=await this.current();if(automatic&&!config.enabled)return;
  const snapshot=await this.pool.snapshot(),logs=snapshot.reviewLogs||[];
  const candidates=snapshot.notes.filter(n=>n.status==='pending'&&!n.phase&&(force||!logs.some(l=>l.type==='review'&&l.attemptKey===attemptKey(n,config)))).slice(0,automatic?config.batchSize:undefined);this.status.total=candidates.length;
  let serviceError;try{if(candidates.length)await this.ensure();}catch(error){serviceError=error;}
  for(const note of candidates){
   if(this.stopping)break;const latest=await this.current();if(automatic&&!latest.enabled||hash(latest)!==hash(config))break;
   const start=Date.now();let result;
   try{if(serviceError)throw serviceError;result=await evaluate(note,config,this.request,this.briefGenerator);}catch(error){result={decision:'manual',score:null,confidence:null,outcome:'failed',analysis:'本次模型调用未完成，未采用模型结论。',reason:clip(error.message,config.reasonLimit),evidence:'',input:sourceOf(note,config),model:'opencode',rubricVersion:'auto-review-v2',brief:{source:'opencode',status:'failed',error:clip(error.message,config.reasonLimit),sessionId:error.sessionId||null}};}
   for(const key of ['analysis','reason','evidence']){const limit=config[key+'Limit'];if(count(result[key])>limit)(result.truncated||={})[key]=true;result[key]=clip(result[key],limit);}
   const record={...result,id:crypto.randomUUID(),at:new Date().toISOString(),type:'review',actor:'ai-auto-review',noteId:note.id,title:clip(note.title,500),url:note.url,runId:this.status.runId,attemptKey:attemptKey(note,config),settings:config,durationMs:Date.now()-start,from:note.status};
   await this.pool.mutate(data=>{
    const current=data.notes.find(n=>n.id===note.id);const active=settings(data.autoReviewSettings||{topics:data.rules?.tagDefinitions?.length?data.rules.tagDefinitions.map(d=>d.parent?d.parent+' / '+d.name:d.name).join('，'):data.rules?.topics||'',tagDefinitions:data.rules?.tagDefinitions||[]});
    const conflict=this.stopping||!current||current.phase||current.status!=='pending'||hash(active)!==hash(config)||attemptKey(current,config)!==record.attemptKey;
    record.applied=!conflict;record.to=conflict?current?.status||'missing':result.decision==='manual'?'pending':result.decision;
    if(conflict){record.outcome='conflict';record.reason=clip(this.stopping?'已请求停止审批，未应用该结论。':'审核期间内容、状态或配置已变化，未应用该结论。',config.reasonLimit);}
    else{
     if(result.match)current.match=result.match;current.status=record.to;current.reason=record.reason;current.decisionBrief={...record.brief,auditId:record.id};current.autoReview={id:record.id,decision:record.decision,at:record.at,analysis:record.analysis,reason:record.reason,score:record.score,confidence:record.confidence,evidence:record.evidence};
     (current.history||=[]).push({from:record.from,to:record.to,at:record.at,actor:'ai-auto-review',reviewId:record.id,reason:record.reason});current.updatedAt=record.at;
     if(record.to==='ignored')for(const key of ['preview','images','cover','result','authorAvatar','match'])delete current[key];
    }
    (data.reviewLogs||=[]).push(record);
   });
   if(record.applied&&record.to==='approved')await require('./note-images.cjs').download(this.pool,note.id);
   this.status.processed++;this.status[result.outcome==='failed'?'failed':record.applied?result.decision==='manual'?'manual':result.decision:'manual']++;
  }
 }
 briefTasks(){return [...(this.briefJobs?.values()||[])].map(({controller,...task})=>({...task}));}
 async startBrief(id){
  await this.pool.init();const note=(await this.pool.snapshot()).notes.find(n=>n.id===id);
  if(!note)throw Error('笔记不存在');if(note.phase)throw Error('笔记正在采集中，请稍后生成简报');if(!String(note.preview||'').trim())throw Error('该笔记正文未缓存或已清理，请重新采集后研判。');
  void this.brief(id).catch(()=>{});const job=this.briefJobs?.get(id);if(job)job.title=clip(note.title,500);return this.briefTasks().find(t=>t.noteId===id);
 }
 stopBrief(id){
  const job=this.briefJobs?.get(id);if(!job||!['running','stopping'].includes(job.status))return {noteId:id,status:job?.status||'idle'};
  job.status='stopping';job.controller.abort(new Error('已停止简报研判'));return this.briefTasks().find(t=>t.noteId===id);
 }
 async brief(id){
  this.briefPending||=new Map();this.briefJobs||=new Map();if(this.briefPending.has(id))return this.briefPending.get(id);
  const job={runId:crypto.randomUUID(),noteId:id,title:'正在读取内容',status:'running',startedAt:new Date().toISOString(),controller:new AbortController()};this.briefJobs.set(id,job);
  const work=(async()=>{
   const config=await this.current({forContent:true}),note=(await this.pool.snapshot()).notes.find(n=>n.id===id);
   if(!note)throw Error('笔记不存在');if(note.phase)throw Error('笔记正在采集中，请完成后生成简报');
   if(!String(note.preview||'').trim())throw Error('该笔记正文未缓存或已清理，请重新采集后研判。');
   job.title=clip(note.title,500);job.controller.signal.throwIfAborted();
   const key=contentKey(note,config),at=job.startedAt;let result,error;
   await this.pool.update(id,{decisionBrief:{source:'opencode',status:'running',runId:job.runId,startedAt:job.startedAt,title:job.title}});
   try{result=await analyzeContent(note,config,this.briefGenerator,{signal:job.controller.signal,onSession:sessionId=>{job.sessionId=sessionId;}});job.controller.signal.throwIfAborted();}
   catch(e){error=e;result={decision:'manual',analysis:'',reason:clip(e.message,config.reasonLimit),input:sourceOf(note,config),brief:{source:'opencode',status:job.controller.signal.aborted?'cancelled':'failed',error:job.controller.signal.aborted?undefined:clip(e.message,config.reasonLimit),reason:job.controller.signal.aborted?'已停止简报研判，未采用未完成的分析。':undefined,sessionId:e.sessionId||job.sessionId||null}};}
   const finishedAt=new Date().toISOString();
   const record={...result,id:crypto.randomUUID(),at,type:'brief',actor:'opencode-brief',noteId:id,title:clip(note.title,500),url:note.url,settings:config,from:note.status,to:note.status,statusApplied:false};
   await this.pool.mutate(data=>{
    const current=data.notes.find(n=>n.id===id),active=contentSettings(data.autoReviewSettings||{});
    const conflict=!current||current.phase||current.status!==note.status||contentKey(current,config)!==key||hash(active)!==hash(config);
    const cancelled=job.controller.signal.aborted;record.applied=!conflict&&!cancelled;
    if(cancelled){record.outcome='cancelled';record.reason='已停止简报研判，未采用未完成的分析。';record.brief={source:'opencode',status:'cancelled',reason:record.reason,sessionId:job.sessionId||null};}
    else if(conflict){record.outcome='conflict';record.reason='研判期间笔记或设置已变化，未采用简报。';record.brief={source:'opencode',status:'conflict',reason:record.reason};}
    if(current?.decisionBrief?.runId===job.runId){
     current.decisionBrief={...record.brief,auditId:record.id,runId:job.runId,startedAt:job.startedAt,finishedAt,durationMs:Date.parse(finishedAt)-Date.parse(job.startedAt)};
     (current.history||=[]).push({actor:'opencode-brief',from:current.status,to:current.status,at,reviewId:record.id,reason:record.reason});
    }
    (data.reviewLogs||=[]).push(record);
   });
   if(!record.applied)throw Error(record.reason);if(error)throw error;return {brief:{...result.brief,auditId:record.id}};
  })().then(result=>{job.status='ready';return result;},error=>{job.status=job.controller.signal.aborted?'cancelled':'failed';job.error=job.controller.signal.aborted?undefined:error.message;throw error;}).finally(()=>{job.finishedAt=new Date().toISOString();this.briefPending.delete(id);});
  this.briefPending.set(id,work);return work;
 }
 async tick(){if(this.work)return;try{const config=await this.current();if(config.enabled){const snapshot=await this.pool.snapshot();if(snapshot.notes.some(n=>n.status==='pending'&&!n.phase&&!(snapshot.reviewLogs||[]).some(l=>l.type==='review'&&l.attemptKey===attemptKey(n,config))))await this.run({automatic:true});}}catch(error){this.status.error=error.message;}}
}
module.exports={AutoReviewer,settings,defaults,evaluate,attemptKey};
