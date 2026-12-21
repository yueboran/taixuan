'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {Pool}=require('./pool.cjs'),{download}=require('./note-images.cjs');
test('images are downloaded only for approved notes and stored locally',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'social-images-')),pool=new Pool(root),id='a'.repeat(24),original=global.fetch;
 try{
  await pool.init();await pool.mutate(data=>data.notes.push({id,status:'pending',images:['https://sns-img.xhscdn.com/image']}));
  let calls=0;global.fetch=async()=>{calls++;return new Response(Buffer.from('image'),{headers:{'content-type':'image/jpeg'}});};
  await download(pool,id);assert.equal(calls,0);
  await pool.update(id,{status:'approved'});await download(pool,id);
  assert.equal(calls,1);assert.deepEqual((await pool.snapshot()).notes[0].localImages,['/social-app/images/'+id+'/0']);
  assert.equal(await fs.readFile(path.join(root,'审批图片',id,'0.img'),'utf8'),'image');
 }finally{global.fetch=original;await fs.rm(root,{recursive:true,force:true});}
});
