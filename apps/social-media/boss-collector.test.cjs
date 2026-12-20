const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {BossPool} = require('./boss-collector.cjs');

test('serialize refreshes and preserve review across reloads', async t => {
  const root = await fs.mkdtemp(path.join(require('node:os').tmpdir(),'boss-test-'));
  t.after(() => fs.rm(root,{recursive:true,force:true}));
  const pool = new BossPool(root);
  const job = {title:'A',jdText:'description',url:'https://www.zhipin.com/job_detail/abc.html'};
  assert.deepEqual(await Promise.all([pool.addJob(job),pool.addJob(job)]),[true,false]);
  await pool.review('abc','favorited');
  await pool.addJob({...job,title:'B',jdText:'full details',detailSource:'detail',benefits:['带薪年假']});
  await pool.addJob({...job,title:'B',jdText:'preview'});
  await assert.rejects(pool.addJob({...job,url:'https://example.org'}));
  await assert.rejects(pool.addJob({...job,title:''}));
  const {jobs} = await new BossPool(root).snapshot();
  assert.equal(jobs.length,1);
  assert.equal(jobs[0].status,'favorited');
  assert.equal(jobs[0].title,'B');
  assert.equal(jobs[0].jdText,'full details');
  assert.deepEqual(jobs[0].benefits,['带薪年假']);
});

test('retain a verified card when its details are unavailable and fill it on the next capture', async t => {
  const root = await fs.mkdtemp(path.join(require('node:os').tmpdir(),'boss-pending-'));
  t.after(() => fs.rm(root,{recursive:true,force:true}));
  const pool = new BossPool(root);
  const card = {title:'工程师',url:'https://www.zhipin.com/job_detail/pending.html',deepStatus:'待补采'};
  assert.equal(await pool.addJob(card),true);
  assert.equal((await new BossPool(root).snapshot()).jobs[0].jdText,'');
  await pool.review('pending','favorited');
  const firstTask={id:'first',startedAt:1,limit:10,mode:'deep'};
  const latestTask={id:'latest',startedAt:2,limit:20,mode:'deep'};
  assert.equal(await pool.addJob({...card,captureTask:firstTask,detailSource:'detail',jdText:'完整描述',deepStatus:'已读取职位详情'}),false);
  await pool.addJob({...card,captureTask:latestTask});
  const {jobs} = await new BossPool(root).snapshot();
  assert.equal(jobs.length,1);
  assert.equal(jobs[0].jdText,'完整描述');
  assert.equal(jobs[0].deepStatus,'已读取职位详情');
  assert.equal(jobs[0].status,'favorited');
  assert.deepEqual(jobs[0].captureTask,latestTask);

  // 更新旧卡片时默认移动到列表最前并归入最新日期批次
  await pool.addJob({title:'另一岗位',url:'https://www.zhipin.com/job_detail/other.html',captureTask:firstTask});
  await pool.addJob({...card,captureTask:{id:'newest',startedAt:3,limit:20,mode:'deep'}});
  const afterMove = await new BossPool(root).snapshot();
  assert.equal(afterMove.jobs[0].id,'pending');
  assert.equal(afterMove.jobs[0].captureTask.id,'newest');
});
