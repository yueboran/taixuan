'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {Pool}=require('./pool.cjs'),{inputHash}=require('./match.cjs');
test('manual confirmation persists separately, validates candidates and preserves native scores and approval',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'manual-tags-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));const pool=new Pool(root);await pool.init();
 const note={id:'note',title:'内容',preview:'React界面实现',status:'pending',history:[]};note.match={status:'matched',inputHash:inputHash(note),assessedAt:'version1',uncertain:[{topic:'科技 / 前端开发',confidence:0.49}],topics:[]};
 await pool.mutate(data=>data.notes.push(note));await pool.confirmTags('note',['科技 / 前端开发'],'version1');
 const saved=(await new Pool(root).snapshot()).notes[0];assert.deepEqual(saved.manualTags.topics,['科技 / 前端开发']);assert.deepEqual(saved.match,note.match);assert.equal(saved.status,'pending');
 assert.equal((await pool.snapshot()).reviewLogs[0].actor,'user');
 await assert.rejects(pool.confirmTags('note',['无关标签'],'version1'),/只能确认/);
 await assert.rejects(pool.confirmTags('note',[],'version0'),/变化/);
 await pool.confirmTags('note',[],'version1');assert.deepEqual((await pool.snapshot()).notes[0].manualTags.topics,[]);
 await pool.update('note',{preview:'已修改内容'});await assert.rejects(pool.confirmTags('note',['科技 / 前端开发'],'version1'),/变化/);
});
