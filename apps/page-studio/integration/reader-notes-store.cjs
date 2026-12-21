'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{randomUUID}=require('node:crypto');
const UUID=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
function string(value,max,label){if(value===undefined)return '';if(typeof value!=='string'||value.length>max)throw Error(label+'长度无效。');return value;}
function validate(input){
 if(!input||!['underline','comment','thought'].includes(input.kind))throw Error('笔记类型无效。');
 const note={kind:input.kind,quote:string(input.quote,20000,'引用'),text:string(input.text,20000,'笔记内容').trim(),cfi:string(input.cfi,8192,'位置'),href:string(input.href,2048,'章节地址'),chapter:string(input.chapter,300,'章节名称'),category:input.category==='question'?'question':'idea'};
 if(note.cfi&&!/^epubcfi\([^\r\n]+![^\r\n]+\)$/.test(note.cfi))throw Error('原文位置无效。');
 if(note.kind!=='thought'&&(!note.cfi||!note.quote.trim()))throw Error('请选择需要标注的原文位置。');
 if(note.kind!=='underline'&&!note.text)throw Error('请填写笔记内容。');
 if(input.id&&!UUID.test(input.id)||input.clientId&&!UUID.test(input.clientId))throw Error('笔记编号无效。');
 if(input.id)note.id=input.id;if(input.clientId)note.clientId=input.clientId;return note;
}
class ReaderNotesStore{
 constructor(jobsDir){this.jobsDir=jobsDir;this.locks=new Map();}
 async folder(bookId){
  if(typeof bookId!=='string'||!UUID.test(bookId))throw Error('书籍编号无效。');const dir=path.join(this.jobsDir,bookId);
  try{const stat=await fs.lstat(dir);if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('invalid');await fs.access(path.join(dir,'task.json'));}catch{throw Error('书籍不存在。');}return dir;
 }
 async read(bookId){const dir=await this.folder(bookId);try{const data=JSON.parse(await fs.readFile(path.join(dir,'阅读笔记.json'),'utf8'));if(data.version!==1||data.bookId!==bookId||!Array.isArray(data.notes))throw Error('invalid');return data;}catch(e){if(e.code==='ENOENT')return {version:1,bookId,notes:[]};throw Error('阅读笔记文件损坏，已保留原文件，请勿覆盖。');}}
 async load(bookId){await this.locks.get(bookId)?.catch(()=>{});return this.read(bookId);}
 async transaction(bookId,operation){const pending=(this.locks.get(bookId)||Promise.resolve()).catch(()=>{}).then(operation);this.locks.set(bookId,pending);try{return await pending;}finally{if(this.locks.get(bookId)===pending)this.locks.delete(bookId);}}
 async write(data){const dir=await this.folder(data.bookId),temp=path.join(dir,'阅读笔记.'+randomUUID()+'.tmp');try{await fs.writeFile(temp,JSON.stringify(data,null,2));for(let i=0;;i++)try{await fs.rename(temp,path.join(dir,'阅读笔记.json'));break;}catch(e){if(i>=2||!['EPERM','EBUSY','EACCES'].includes(e.code))throw e;await new Promise(r=>setTimeout(r,120));}}finally{await fs.unlink(temp).catch(()=>{});}}
 async save(bookId,input){const value=validate(input);return this.transaction(bookId,async()=>{const data=await this.read(bookId);let old=value.id?data.notes.find(n=>n.id===value.id):data.notes.find(n=>value.clientId&&n.clientId===value.clientId||value.kind!=='thought'&&n.kind!=='thought'&&n.cfi===value.cfi);if(value.id&&!old)throw Error('笔记不存在。');const now=new Date().toISOString(),note={...value,id:old?.id||randomUUID(),clientId:old?.clientId||value.clientId||randomUUID(),createdAt:old?.createdAt||now,updatedAt:now};if(old)data.notes[data.notes.indexOf(old)]=note;else data.notes.push(note);await this.write(data);return {...data,note};});}
 async remove(bookId,id){if(typeof id!=='string'||!UUID.test(id))throw Error('笔记编号无效。');return this.transaction(bookId,async()=>{const data=await this.read(bookId),index=data.notes.findIndex(n=>n.id===id);if(index<0)throw Error('笔记不存在。');data.notes.splice(index,1);await this.write(data);return data;});}
}
module.exports={ReaderNotesStore};
