'use strict';
const {spawn}=require('node:child_process');
const path=require('node:path');
const crypto=require('node:crypto');

module.exports=async function restore(chapters){
 const pending=chapters.filter(c=>c.evidence?.some(e=>e.resource==='embedded-font'));
 if(!pending.length)return;
 for(const c of pending){
  if(c.assets?.length||c.content.length!==c.evidence.length||c.evidence.some(e=>e.resource!=='embedded-font')||
     c.content.some(s=>/<(img|table|svg|br)\b/i.test(s)))throw Error('第'+c.number+'章包含混合排版，保留原始数据，未转换。');
 }
 const result=await new Promise((resolve,reject)=>{
  const proc=spawn('python',[path.join(__dirname,'yw-text.py')],{windowsHide:true,timeout:180000});
  let out='',err='';
  proc.stdout.on('data',chunk=>out+=chunk);
  proc.stderr.on('data',chunk=>err+=chunk);
  proc.on('error',reject);
  proc.stdin.on('error',reject);
  proc.on('close',code=>{
   if(code!==0)return reject(Error(err.includes('KeyError')?'发现未核对字形，已停止文字导出。':'字体转换失败，请检查 Python、fontTools 和 Brotli。'));
   try{resolve(JSON.parse(out));}catch(e){reject(e);}
  });
  proc.stdin.end(JSON.stringify(pending.map(c=>c.content)));
 });
 const updates=pending.map((c,i)=>{
  const text=result[i];
  if(text.length!==c.content.length||text.some(s=>!s.trim()||s.includes('�')))throw Error('第'+c.number+'章文字校验失败');
  return {text,content:text.map(s=>'<p>'+s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'</p>'),
   evidence:text.map((s,j)=>({paragraph:j+1,restored:true,resource:'glyph-outline',sha256:crypto.createHash('sha256').update(s).digest('hex')}))};
 });
 pending.forEach((c,i)=>Object.assign(c,updates[i]));
};
