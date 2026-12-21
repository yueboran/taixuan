'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {RedditService}=require('./reddit-service.cjs');
const post=(id,score=123)=>({kind:'t3',data:{id,subreddit:'coolgithubprojects',title:'Original '+id,author:'actual_author',permalink:`/r/coolgithubprojects/comments/${id}/original/`,score,num_comments:12,created_utc:1700000000,selftext:'Original body'}});
const listing=(children,after=null)=>({kind:'Listing',data:{children,after}});
async function service(t,fetch){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'reddit-real-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));const s=new RedditService(dir,{fetch});await s.init();return s;}
test('new storage is empty and network failure never manufactures posts',async t=>{
 const s=await service(t,async()=>{throw Error('offline');});assert.deepEqual(s.getPosts('coolgithubprojects'),[]);
 const r=await s.fetchCommunityPosts('coolgithubprojects');assert.equal(r.success,false);assert.match(r.error,/offline/);assert.equal(r.posts.length,0);
});
test('isolates unverified legacy records with reviews in a backup',async t=>{
 const s=await service(t,async()=>{});await fs.writeFile(s.dataFile,JSON.stringify({communities:[],postsByCommunity:{coolgithubprojects:[{id:'rd-generated-1',status:'approved',instructions:'keep my note'}]}}));
 const next=new RedditService(s.dataDir);await next.init();assert.equal(next.getPosts('coolgithubprojects').length,0);
 const backup=JSON.parse(await fs.readFile(path.join(s.dataDir,next.memoryData.migration.backup),'utf8'));assert.equal(backup.postsByCommunity.coolgithubprojects[0].instructions,'keep my note');
});
test('captures exact fields, honors thresholds, paginates and updates by ID while preserving review',async t=>{
 let calls=0;const s=await service(t,async url=>({ok:true,json:async()=>{calls++;return url.includes('after=')?listing([post('abc2')]):listing([post('abc1',2)],'t3_abc1');}}));
 const r=await s.fetchCommunityPosts('coolgithubprojects',{limit:1,minUpvotes:50,minComments:10});assert.equal(calls,2);assert.equal(r.posts.length,1);assert.equal(r.posts[0].id,'rd-abc2');assert.equal(r.posts[0].upvotes,123);assert.equal(r.posts[0].content,'Original body');assert.equal(r.posts[0].createdUtc,1700000000000);assert.equal(r.posts[0].source,'reddit-json');
 await s.reviewPost('coolgithubprojects','rd-abc2','approved','research');await s.fetchCommunityPosts('coolgithubprojects',{limit:1,minUpvotes:50});assert.equal(s.getPosts('coolgithubprojects').length,1);assert.equal(s.getPosts('coolgithubprojects')[0].instructions,'research');assert.equal(s.getPosts('coolgithubprojects')[0].status,'approved');
});
test('zero matching posts stays empty and HTTP failures do not replace real history',async t=>{
 const s=await service(t,async()=>({ok:true,json:async()=>listing([post('abc1',2)])}));const r=await s.fetchCommunityPosts('coolgithubprojects',{minUpvotes:50});assert.equal(r.success,true);assert.equal(r.fetchedCount,0);
 s.fetch=async()=>({ok:false,status:403});const failed=await s.fetchCommunityPosts('coolgithubprojects');assert.equal(failed.success,false);assert.match(failed.error,/403/);assert.equal(s.getPosts('coolgithubprojects').length,0);
});
test('uses the connected browser cookie and proxy context for real JSON acquisition',async t=>{
 const s=await service(t,async()=>{throw Error('direct connection must not be used');});let requested='';
 const r=await s.fetchCommunityPosts('coolgithubprojects',{limit:1},{ready:async()=>({request:{get:async url=>{requested=url;return {ok:()=>true,json:async()=>listing([post('abc1')])};}}})});
 assert.equal(r.success,true);assert.match(requested,/reddit\.com\/r\/coolgithubprojects\/hot\.json/);assert.equal(r.posts[0].title,'Original abc1');
});
test('reads real website attributes when JSON is blocked and follows the HTML next-page cursor',async t=>{
 const {chromium,browserPath}=require('../browser-runtime/index.cjs');const browser=await chromium.launch({executablePath:await browserPath(),headless:true});t.after(()=>browser.close());const context=await browser.newContext();
 await context.route('https://www.reddit.com/**',r=>r.fulfill({status:403,body:'Blocked JSON'}));
 await context.route('https://old.reddit.com/**',r=>{const second=r.request().url().includes('after=');return r.fulfill({contentType:'text/html',body:`<div class="thing" data-fullname="t3_${second?'abc2':'abc1'}" data-subreddit="coolgithubprojects" data-author="site_author" data-score="${second?150:5}" data-comments-count="20" data-timestamp="1700000000000" data-permalink="/r/coolgithubprojects/comments/${second?'abc2':'abc1'}/original/" data-promoted="false"><a class="title">Website title</a><div class="usertext-body"><div class="md">Actual visible body</div></div></div>${second?'':'<span class="next-button"><a href="https://old.reddit.com/r/coolgithubprojects/hot/?after=t3_abc1">next</a></span>'}`});});
 const s=await service(t,async()=>{throw Error('direct request should not run');});
 const connected={ready:async()=>({request:{get:async()=>({ok:()=>false,status:()=>403})},newPage:()=>context.newPage()})};
 const result=await s.fetchCommunityPosts('coolgithubprojects',{limit:1,minUpvotes:50,minComments:10},connected);
 assert.equal(result.success,true);assert.equal(result.fetchedCount,1);assert.equal(result.posts[0].id,'rd-abc2');assert.equal(result.posts[0].upvotes,150);assert.equal(result.posts[0].content,'Actual visible body');assert.equal(result.posts[0].source,'reddit-html');
 const restored=new RedditService(s.dataDir);await restored.init();assert.equal(restored.getPosts('coolgithubprojects').length,1);
});
