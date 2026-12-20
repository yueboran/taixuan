'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {promisify} = require('node:util');
const exec = promisify(require('node:child_process').execFile);
const delay = promisify(setTimeout);
const {bossSearchURL} = require('./boss-search.cjs');
const {BossCompanyPool, bossCompanyPool} = require('./boss-company.cjs');

class BossPool {
  constructor(root=path.join(__dirname,'数据')) {
    this.root=path.resolve(root);
    this.file=path.join(this.root,'boss-jobs-v2.json');
    this.companyPool=this.root===bossCompanyPool.root?bossCompanyPool:new BossCompanyPool(this.root);
    this.tail=Promise.resolve();
    this.task={status:'idle',message:'等待采集'};
  }
  async init(){
    if (!this.loading) this.loading=(async()=>{
      await fs.mkdir(this.root,{recursive:true});
      try {
        const data=JSON.parse(await fs.readFile(this.file,'utf8'));
        if(data.version!==2 || !Array.isArray(data.jobs))throw Error('职位库格式异常');
        this.jobs=data.jobs;
      }catch(e){if(e.code!=='ENOENT')throw e;this.jobs=[];}
      await this.companyPool.init();
      if(this.jobs.length && !this.companyPool.companies.length){
        await this.companyPool.syncFromJobs(this.jobs);
      }
    })();
    await this.loading;
  }
  async snapshot(){
    await this.init();
    await this.tail;
    // Keep the current run in search order, including refreshed records.
    const jobs=this.runOrder?.size ? [...this.jobs].sort((a,b)=>
      (this.runOrder.get(a.url) ?? Infinity) - (this.runOrder.get(b.url) ?? Infinity)
    ) : this.jobs;
    const registrationByCompany=new Map();
    for(const job of jobs){
      if(!job.companyUrl || !Object.keys(job.registration ?? {}).length)continue;
      const existing=registrationByCompany.get(job.companyUrl);
      if(!existing || Object.keys(job.registration).length>Object.keys(existing).length){
        registrationByCompany.set(job.companyUrl,job.registration);
      }
    }
    const enrichedJobs=jobs.map(record=>{
      // Older captures sometimes appended the recruiter card to the description.
      const lines=(record.jdText ?? '').split(/\r?\n/);
      const recruiterIndex=lines.findIndex(line=>
        /^\s*.{1,30}\s+(?:刚刚活跃|今日活跃|本周活跃|近期活跃|\d+分钟前活跃)\s*$/.test(line));
      const job=recruiterIndex<0 ? record : {...record,jdText:lines.slice(0,recruiterIndex).join('\n').trimEnd()};
      const shared=registrationByCompany.get(job.companyUrl);
      if(!shared)return job;
      const missing=Object.keys(shared).filter(field=>!job.registration?.[field]);
      if(!missing.length)return job;
      return {...job,registration:{...shared,...job.registration},registrationShared:true};
    });
    return structuredClone({jobs:enrichedJobs,task:this.task});
  }
  change(fn){
    const operation=this.tail.then(async()=>{
      await this.init();
      const jobs=this.jobs.slice();
      const result=fn(jobs);
      await fs.writeFile(this.file+'.tmp',JSON.stringify({version:2,jobs}),'utf8');
      await fs.rename(this.file+'.tmp',this.file);
      this.jobs=jobs;
      return result;
    });
    this.tail=operation.catch(()=>{});
    return operation;
  }
  remove(id){
    if(this.running)throw Error('请先停止正在运行的采集任务');
    return this.change(jobs=>{
      const index=jobs.findIndex(job=>job.id===id);
      if(index<0)throw Error('职位已不存在');
      jobs.splice(index,1);
    });
  }
  clear(){
    if(this.running)throw Error('请先停止正在运行的采集任务');
    return this.change(jobs=>{
      const removed=jobs.length;
      jobs.length=0;
      return removed;
    }).then(removed=>{
      this.task={status:'idle',message:'等待采集'};
      return removed;
    });
  }
  review(id,status){
    return this.change(jobs=>{
      const i=jobs.findIndex(j=>j.id===id);
      if(i<0 || !['pending','approved','ignored','favorited'].includes(status))throw Error('无效的职位或状态');
      return jobs[i]={...jobs[i],status};
    });
  }
  addJob(job){
    return this.change(jobs=>{
      const id=/^https:\/\/www\.zhipin\.com\/job_detail\/([\w~-]+)\.html$/.exec(job.url)?.[1];
      if(!id||!job.title)throw Error('职位标识或标题缺失');
      const i=jobs.findIndex(j=>j.id===id);
      const previous=jobs[i];
      const observed=Object.fromEntries(Object.entries(job).filter(([,value])=>
        value!=null && value!=='' && (!Array.isArray(value)||value.length>0)
        && (typeof value!=='object'||Object.keys(value).length>0)));
      if(previous?.detailSource==='detail' && observed.detailSource!=='detail'){
        delete observed.jdText;
        delete observed.deepStatus;
        delete observed.detailSource;
      }
      const row={jdText:'',tags:[],...previous,...observed,id,status:previous?.status||'pending',visitedAt:new Date().toISOString()};
      if(i<0){
        jobs.unshift(row);
      }else{
        // 更新而不是新增的卡片，移动到最前并归入最新日期批次
        jobs.splice(i,1);
        jobs.unshift(row);
      }
      return i<0;
    }).then(async(added)=>{
      // 同步提取纯公司信息入库（不包含职位信息）
      await this.companyPool.upsertFromJob(job).catch(()=>{});
      return added;
    });
  }
  async start(browser,input){
    if(this.running)throw Error('已有采集任务运行中');
    if(!browser.nativeBoss)throw Error('需要 Windows 授权浏览器');
    const url=bossSearchURL(input.rules);
    const limit=Number(input.limit??20);
    const mode=input.mode??"quick";
    if(!["quick","deep"].includes(mode)||!Number.isInteger(limit)||limit<1||limit>150)throw Error('请输入有效的采集模式和职位数量');
    this.runOrder=new Map();
    const task=this.task={status:'running',limit,startedAt:Date.now(),batch:0,found:0,added:0,updated:0,skipped:0,pendingDetail:0,message:'正在连接授权浏览器'};
    const captureTask={id:randomUUID(),startedAt:task.startedAt,limit,mode,skipExisting:input.skipExisting===true,searchURL:input.current?null:url,rules:input.rules||null};
    this.running=this.collect(browser,{mode,limit,url:captureTask.searchURL,profile:browser.bossProfile},task,captureTask)
      .catch(error=>{task.status=this.stopping?'stopped':'error';task.message=this.stopping?'已停止采集':error.message;})
      .finally(()=>{task.finishedAt=Date.now();this.running=null;this.stopping=false;});
    return this.snapshot();
  }
  async stop(){
    if(this.running){
      this.stopping=true;
      if(this.dir)await fs.writeFile(path.join(this.dir,'stop'),'1');
    }
    return this.snapshot();
  }
  async collect(browser,cfg,task,captureTask){
    await this.init();
    if(this.stopping)throw Error('已停止');
    const dir=this.dir=await fs.mkdtemp(path.join(this.root,'boss-run-'));
    const events=path.join(dir,'events');
    let consumed=0;
    try {
      const existingIds=captureTask.skipExisting ? this.jobs.filter(job=>
        job.jdText?.trim() && (cfg.mode!=='deep' || job.detailSource==='detail')
      ).map(job=>job.id) : [];
      await fs.writeFile(path.join(dir,'config.json'),JSON.stringify({...cfg,existingIds}));
      await fs.writeFile(events,'');
      if(this.stopping)throw Error('已停止');
      if(cfg.url)await browser.bossWindow(true,cfg.url);
      const child=exec('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'boss-collect.ps1'),'-Directory',dir],{windowsHide:true,timeout:3600000}).catch(e=>e);
      const deadline=Date.now()+3600000;
      while(Date.now()<deadline){
        const lines=(await fs.readFile(events,'utf8')).split('\n');
        for(;consumed<lines.length-1;consumed++){
          const event=JSON.parse(lines[consumed]);
          if(event.message)task.message=event.message;
          if(event.cancelled){task.status='stopped';task.message=event.cancelled;return;}
          if(event.error)throw Error(event.error+' (行 '+event.line+')');
          if(event.batch){
            if(!captureTask.searchURL && event.searchURL)captureTask.searchURL=event.searchURL;
            task.batch=event.batch;task.found+=event.found;task.message='正在读取职位详情';
          }
          if(event.skipped)task.skipped++;
          if(event.job){
            const added=await this.addJob({...event.job,captureTask});
            this.runOrder.set(event.job.url,this.runOrder.size);
            task[added?'added':'updated']++;
            const requestedDetailsMissing=event.pendingDetail || (cfg.mode==='deep' && event.job.detailSource!=='detail');
            if(requestedDetailsMissing){
              const savedIndex=this.jobs.findIndex(job=>job.url===event.job.url);
              const savedJob=this.jobs[savedIndex];
              if(savedJob?.detailSource!=='detail')task.pendingDetail++;
            }
          }
          if(event.done){task.status='done';task.message=event.done;return;}
        }
        const result=await Promise.race([child,delay(400)]);
        if(result instanceof Error)throw result;
        if(result)await delay(400);
      }
      throw Error('采集超时，请检查浏览器');
    }finally{
      this.dir=null;
      await fs.writeFile(path.join(dir,'stop'),'1');
      await Promise.all(['events','config.json'].map(name=>fs.unlink(path.join(dir,name)).catch(()=>{})));
      setTimeout(async()=>{await fs.unlink(path.join(dir,'stop')).catch(()=>{});await fs.rmdir(dir).catch(()=>{});},10000).unref();
    }
  }
}
const key=Symbol.for('starmap.boss.real.v3');
const bossPool=globalThis[key]??=new BossPool(process.env.SOCIAL_DATA_DIR);
Object.setPrototypeOf(bossPool,BossPool.prototype);
module.exports={BossPool,bossPool};

