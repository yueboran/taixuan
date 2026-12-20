'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {normalize,period,collect}=require('./analytics.cjs');
test('missing metrics stay null, real zero stays zero, daily values are sorted and rate precision retained',()=>{
 const p=period({view_count:0,cover_click_rate:0.12,view_list:[{date:2,count:0},{date:1,count:4}],cover_click_rate_list:[{date:1,count:12,count_with_double:0.12}]});
 assert.equal(p.metrics.find(m=>m.key==='view_count').value,0);
 assert.equal(p.metrics.find(m=>m.key==='impl_count').value,null);
 assert.deepEqual(p.metrics.find(m=>m.key==='view_count').points,[{date:1,value:4},{date:2,value:0}]);
 assert.equal(p.metrics.find(m=>m.key==='cover_click_rate').points[0].value,0.12);
});
test('account response only exposes approved fields and preserves permission messages',()=>{
 const r=normalize({profile:{name:'测试',fans_count:14,phone:'private',token:'secret'},permission:{tip_msg:'次日开通'},notes:{total:0}});
 assert.equal(r.account.followers,14);assert.equal(r.permission.message,'次日开通');
 assert.equal(JSON.stringify(r).includes('private'),false);assert.equal(JSON.stringify(r).includes('secret'),false);
 assert.equal(r.comments.complete,true);
 assert.equal(normalize({}).status,'login-required');
});
test('collector uses normal authenticated page requests, closes only its own tab and returns platform periods',async()=>{
 const {chromium}=require('../page-studio/node_modules/playwright-core');const {browserPath}=require('../page-studio/lib/capture.cjs');
 const b=await chromium.launch({executablePath:await browserPath(),headless:true});
 try{
  const context=await b.newContext();const userPage=await context.newPage();
  await context.route('https://creator.xiaohongshu.com/**',route=>{
   const pathname=new URL(route.request().url()).pathname;
   if(pathname.startsWith('/api/')){
    const data=pathname.endsWith('/personal_info')?{name:'隔离测试',fans_count:14}:pathname.endsWith('/account/base')?{seven:{view_count:0,view_list:[{date:1,count:0}]},thirty:{}}:pathname.endsWith('/posted')?{notes:[],page:-1}:pathname.endsWith('/query')?{tip_msg:'数据次日开通'}:{seven:[],thirty:[]};
    return route.fulfill({json:{success:true,data}});
   }
   const paths=pathname==='/new/home'?['/api/galaxy/creator/home/personal_info','/api/galaxy/v2/creator/datacenter/account/base']:pathname==='/new/note-manager'?['/api/galaxy/v2/creator/note/user/posted']:['/api/galaxy/creator/datacenter/permission/query','/api/galaxy/v2/creator/datacenter/audience/source/account','/api/galaxy/v2/creator/datacenter/audience/view/periods'];
   return route.fulfill({contentType:'text/html',body:`<p>笔记管理</p><p>全部 0</p><p>没有找到相关笔记</p><script>${JSON.stringify(paths)}.forEach(p=>fetch(p))</script>`});
  });
  const result=await collect({context,ready:async()=>{}});
  assert.equal(result.account.name,'隔离测试');assert.equal(result.notes.total,0);assert.equal(result.periods.seven.metrics.find(m=>m.key==='view_count').value,0);
  assert.equal(context.pages().length,1);assert.equal(userPage.isClosed(),false);
 }finally{await b.close();}
});
