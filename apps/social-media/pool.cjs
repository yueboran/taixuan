'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
function noteId(url){const u=new URL(url);const m=u.pathname.match(/^\/(?:explore|search_result)\/([a-f0-9]{24})\/?$/i);if(u.origin!=='https://www.xiaohongshu.com'||!m||u.username||u.password)throw Error('无效的小红书笔记链接');return m[1].toLowerCase();}
function count(value){if(value===null||value===undefined||String(value).trim()==='')return null;const m=String(value).replace(/,/g,'').match(/^\s*(\d+(?:\.\d+)?)\s*(万|千|[wk])?\+?\s*$/i);return m?Math.round(Number(m[1])*({万:10000,千:1000,w:10000,k:1000}[m[2]?.toLowerCase()]||1)):null;}
function dateValue(value,now=new Date()){
 const text=String(value||'').replace(/编辑于\s*/,'').trim();let d;
 if(/^今天|刚刚|\d+\s*(分钟|小时)前/.test(text))d=new Date(now);
 else if(/^昨天/.test(text))d=new Date(now.getTime()-86400000);
 else if(/^\d+天前/.test(text))d=new Date(now.getTime()-Number(text.match(/^\d+/)[0])*86400000);
 else{const m=text.match(/(?:(\d{4})[-/.年])?(\d{1,2})[-/.月](\d{1,2})(?:日)?/);if(!m)return null;d=new Date(Number(m[1]||now.getFullYear()),Number(m[2])-1,Number(m[3]));if(d.getMonth()!==Number(m[2])-1||d.getDate()!==Number(m[3]))return null;if(!m[1]&&d>now)d.setFullYear(d.getFullYear()-1);}
 return Number.isNaN(d.getTime())?null:d.toISOString();
}
function config(input={}){
 const mode=input.mode||'home';if(!['home','search'].includes(mode))throw Error('无效的发现方式');
 const keyword=String(input.keyword||'').trim().slice(0,120);if(mode==='search'&&!keyword)throw Error('关键词搜索需要填写关键词');
 const publishedAfter=String(input.publishedAfter||'');if(publishedAfter&&!/^\d{4}-\d{2}-\d{2}$/.test(publishedAfter))throw Error('发布日期阈值无效');
 const result={mode,keyword,topics:String(input.topics||'').trim().slice(0,500),publishedAfter};
 for(const [key,fallback,max] of [['minLikes',0,1e9],['minCollects',0,1e9],['minComments',0,1e9],['maxDays',0,3650],['limit',5,30]]){const n=Number(input[key]??fallback);if(!Number.isInteger(n)||n<0||n>max||(key==='limit'&&n===0))throw Error('筛选数值或访问上限无效');result[key]=n;}
 return result;
}
function screen(note,rules,now=new Date()){
 const missing=[],rejected=[];
 for(const [field,key,label] of [['likes','minLikes','点赞'],['collects','minCollects','收藏'],['comments','minComments','评论']]){
  if(note[field]===null||note[field]===undefined)missing.push(label+'数缺失');
  else if(note[field]<rules[key])rejected.push(label+'数低于阈值');
 }
 if(!note.publishedAt)missing.push('发布日期缺失');
 else if(rules.maxDays&&(now-new Date(note.publishedAt))/86400000>rules.maxDays)rejected.push('发布日期超出范围');
 if(note.publishedAt&&rules.publishedAfter&&new Date(note.publishedAt)<new Date(rules.publishedAfter+'T00:00:00+08:00'))rejected.push('早于最早发布日期');
 const topics=rules.topics.split(/[,，、;；\n]+/).map(s=>s.trim().toLowerCase()).filter(Boolean);
 if(topics.length&&!topics.some(s=>(note.title+' '+note.preview).toLowerCase().includes(s))){if(!String(note.preview||'').trim())missing.push('基本内容未读到，无法判定主题');else rejected.push('主题关键词未匹配');}
 return rejected.length?{status:'ignored',reason:rejected.join('；')} : missing.length?{status:'pending',reason:'待人工核验：'+missing.join('；')} : {status:'pending',reason:'满足筛选条件，等待人工审批'};
}
const transitions={
 pending:['queued','approved','ignored','favorited'],
 queued:['queued','approved','pending','ignored','favorited'],
 approved:['approved','queued','pending','ignored','favorited'],
 done:['pending','ignored','favorited','approved'],
 ignored:['pending','approved','queued','favorited'],
 favorited:['pending','approved','queued','ignored','favorited'],
};
class Pool{
 constructor(root){this.root=root;this.file=path.join(root,'审批池.json');this.data={version:1,notes:[],rules:config()};this.tail=Promise.resolve();this.loading=null;}
 async init(){if(!this.loading)this.loading=(async()=>{await fs.mkdir(this.root,{recursive:true});try{this.data=JSON.parse(await fs.readFile(this.file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}})();await this.loading;}
 async mutate(work){const task=this.tail.catch(()=>{}).then(async()=>{await this.init();const next=structuredClone(this.data);const result=await work(next);const temp=this.file+'.tmp';await fs.writeFile(temp,JSON.stringify(next,null,2));await fs.rename(temp,this.file);this.data=next;return result;});this.tail=task;return task;}
 async snapshot(){await this.init();await this.tail.catch(()=>{});return structuredClone(this.data);}
 async recover(){return this.mutate(data=>{for(const n of data.notes)if(n.phase){n.phase=null;n.reason='上次执行中断，请人工确认后重试';}});}
 async repairIncomplete(){return this.mutate(data=>{let repaired=0;for(const n of data.notes){if(n.status==='ignored'&&!String(n.preview||'').trim()&&n.reason==='主题关键词未匹配'&&!n.history.length){n.status='pending';n.reason='历史记录基本内容缺失，原主题判定不可靠，恢复待人工核验';n.history.push({from:'ignored',to:'pending',at:new Date().toISOString(),reason:'修复空内容误判，不代表符合筛选标准'});repaired++;}}return repaired;});}
 async visit(url,title){return this.mutate(data=>{const id=noteId(url);if(data.notes.some(n=>n.id===id))return null;const note={id,url,title:title||'待识别标题',status:'pending',phase:'visiting',visitedAt:new Date().toISOString(),likes:null,collects:null,comments:null,publishedAt:null,history:[]};data.notes.unshift(note);return structuredClone(note);});}
 async update(id,patch){return this.mutate(data=>{const n=data.notes.find(n=>n.id===id);if(!n)throw Error('笔记不存在');Object.assign(n,patch,{updatedAt:new Date().toISOString()});return structuredClone(n);});}
 async review(id,status,instructions='',scope={}){return this.mutate(data=>{
  const n=data.notes.find(n=>n.id===id);
  if(!n||n.phase||!transitions[n.status]?.includes(status))throw Error('当前状态不允许此审批操作');
  if(status==='queued'&&scope.body===false&&scope.comments===false)throw Error('至少选择正文或评论一项提取范围');
  const text=String(instructions).trim();
  if(text.length>2000)throw Error('指导最多2000字');
  const at=new Date().toISOString();
  const audit={id:require('node:crypto').randomUUID(),type:'manual',actor:'user',decisionBriefId:n.decisionBrief?.auditId||null,noteId:n.id,title:String(n.title||'').slice(0,500),url:n.url,from:n.status,to:status,instructions:text,scope:{body:scope.body!==false,comments:scope.comments!==false},at};
  (data.reviewLogs||=[]).push(audit);
  n.history.push({from:n.status,to:status,instructions:text,at,actor:'user',reviewId:audit.id});
  n.status=status;
  n.instructions=text;
  n.scope={body:scope.body!==false,comments:scope.comments!==false};
  n.updatedAt=new Date().toISOString();
  if(status==='ignored'){
   // 用户明确规则：不感兴趣的删除其抓取的缓存数据，只保存其url，之后通过与这个url库匹配进行后续抓取过滤
   delete n.preview;
   delete n.images;
   delete n.cover;
   delete n.result;
   delete n.authorAvatar;
   delete n.match;
   n.reason='已标记不感兴趣，已清理抓取内容缓存，URL加入过滤黑名单库';
  }
  if(status==='favorited'){
   n.favorited=true;
  }
  return structuredClone(n);
 });}
 async claim(id){return this.mutate(data=>{const n=data.notes.find(n=>n.id===id);if(n?.status!=='queued'||n.phase)return null;n.phase='extracting';return structuredClone(n);});}
}
module.exports={Pool,noteId,count,dateValue,config,screen};
