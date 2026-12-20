'use strict';
const {performance}=require('node:perf_hooks');
class VisitPacer{
 constructor({min=0,max=1000,now=()=>performance.now(),random=Math.random,sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
  this.min=min;this.max=max;this.now=now;this.random=random;this.sleep=sleep;this.last=null;
 }
 async wait(stopped=()=>false){
  const interval=this.last===null?0:this.min+Math.floor(this.random()*(this.max-this.min+1));
  const deadline=this.last===null?this.now():this.now()+interval;
  const remaining=Math.max(0,deadline-this.now());
  while(this.now()<deadline){if(stopped())return {stopped:true};await this.sleep(Math.min(100,deadline-this.now()));}
  if(stopped())return {stopped:true};
  this.last=this.now();return {stopped:false,waitedMs:remaining,intervalMs:interval};
 }
}
module.exports={VisitPacer};
