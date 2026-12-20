'use strict';
// Read account data from the normal creator UI requests, with its existing login.
// Never replay signed requests, access another account, or change a published note.
const origin='https://creator.xiaohongshu.com';
const definitions=[
 ['impl_count','曝光数','impl_count_list'],['view_count','观看数','view_list'],
 ['cover_click_rate','封面点击率','cover_click_rate_list','percent'],['video_full_view_rate','视频完播率','video_full_view_rate_list','percent'],
 ['like_count','点赞数','like_list'],['comment_count','评论数','comment_list'],
 ['collect_count','收藏数','collect_list'],['share_count','分享数','share_list'],
 ['net_rise_fans_count','净涨粉','net_rise_fans_count_list'],['rise_fans_count','新增关注','rise_fans_list'],
 ['loss_fans_count','取消关注','loss_fans_count_list'],['home_view_count','主页访客','home_view_list'],
 ['publish_note_num','发布笔记数','publish_note_num_list'],['publish_video_note_num','发布视频数','publish_video_note_num_list'],
 ['publish_normal_note_num','发布图文数','publish_normal_note_num_list'],['avg_view_time','平均观看时长','avg_view_time_list','seconds'],
 ['danmaku_count','弹幕数','danmaku_list'],['quote_count','引用数','quote_list'],
];
const number=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
function period(data){
 if(!data)return null;
 return {start:number(data.begin_time),end:number(data.end_time),summary:typeof data.summary==='string'?data.summary:'',metrics:definitions.map(([key,label,list,unit])=>({
  key,label,unit:unit||'count',value:number(data[key]),
  change:data[key+'_rate_display']===true?number(data[key+'_rate']):null,
  points:(Array.isArray(data[list])?data[list]:[]).map(p=>({date:number(p.date),value:number(unit==='percent'?p.count_with_double:p.count)})).filter(p=>p.date!==null).sort((a,b)=>a.date-b.date),
 }))};
}
function normalize({profile,base,permission,sources,periods,notes,live},issues=[]){
 const name=typeof profile?.name==='string'?profile.name:'';
 return {status:name?'ready':'login-required',updatedAt:new Date().toISOString(),
  account:name?{name,redId:String(profile.red_num||''),description:String(profile.personal_desc||''),followers:number(profile.fans_count),following:number(profile.follow_count),likesAndCollects:number(profile.faved_count)}:null,
  periods:{seven:period(base?.seven),thirty:period(base?.thirty)},permission:{message:permission?.tip_msg||'',status:permission?.status??null},
  audience:{seven:{sources:sources?.seven||[],sourceMessage:sources?.seven_tip_msg||'',periods:periods?.seven||[],periodMessage:periods?.seven_tip_msg||''},thirty:{sources:sources?.thirty||[],sourceMessage:sources?.thirty_tip_msg||'',periods:periods?.thirty||[],periodMessage:periods?.thirty_tip_msg||''}},
  live:live?.live_overview_data?Object.fromEntries(['valid_live_num','num_of_new_fans','seller_real_income_amount','deal_pkg_cnt','duration_of_live','average_num_of_viewers','average_num_of_interactive','num_of_potato_diamonds','dtm'].map(k=>[k,live.live_overview_data[k]??null])):null,
  notes:notes||null,comments:{rows:[],complete:notes?.total===0,message:notes?.total===0?'当前平台笔记总数为 0，暂无已发布笔记评论；评论数及逐日变化见互动趋势。':'评论数与趋势已随账号指标读取；评论文本明细尚未完成平台适配。'},issues,
 };
}
const jobs=new WeakMap();
async function collect(browser){
 if(jobs.has(browser))return jobs.get(browser);
 const job=collectOnce(browser).finally(()=>jobs.delete(browser));jobs.set(browser,job);return job;
}
async function collectOnce(browser){
 await browser.ready();
 if(!browser.context)throw Error('请先打开小红书浏览器并登录创作中心');
 const page=await browser.context.newPage();
 const records={},issues=[];
 const paths={
  '/api/galaxy/creator/home/personal_info':'profile',
  '/api/galaxy/v2/creator/datacenter/livedata/overview':'live',
  '/api/galaxy/v2/creator/datacenter/account/base':'base',
  '/api/galaxy/creator/datacenter/permission/query':'permission',
  '/api/galaxy/v2/creator/datacenter/audience/source/account':'sources',
  '/api/galaxy/v2/creator/datacenter/audience/view/periods':'periods',
  '/api/galaxy/v2/creator/note/user/posted':'notes',
 };
 const pending=new Set();
 const receive=async response=>{
  const url=new URL(response.url());if(url.origin!==origin)return;
  const key=paths[url.pathname];if(!key)return;
  try{const data=await response.json();if(response.ok()&&data.success!==false&&data.data!==undefined){
   if(key==='notes')records.notes=await readNotePanel(page,data.data);
   else records[key]=data.data;
  }else issues.push(key+'：平台暂未返回数据');}catch{issues.push(key+'：读取失败');}
 };
 const listener=r=>{const promise=receive(r);pending.add(promise);promise.finally(()=>pending.delete(promise));};
 page.on('response',listener);
 async function visit(path,keys){
  await page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:45000});
  // Wait for successful observed UI responses, not the initial HTML shell.
  const end=Date.now()+45000;
  while(Date.now()<end){
   if(page.url().includes('/login'))return false;
   if(keys.every(k=>records[k]!==undefined))return true;
   await new Promise(resolve=>setTimeout(resolve,200));
  }
  for(const k of keys)if(records[k]===undefined)issues.push(k+'：平台数据加载超时');return true;
 }
 try{
  if(!await visit('/new/home',['profile','base']))return normalize(records,['创作中心登录已失效，请完成登录后刷新']);
  await visit('/new/note-manager',['notes']);
  await visit('/statistics/account/v2',['permission','sources','periods']);
  await Promise.allSettled([...pending]);
  return normalize(records,issues);
 }finally{page.off('response',listener);await page.close().catch(()=>{});}
}
async function readNotePanel(page,data){
 // Keep the service response private until its schema can be verified against UI.
 // The current account's management page explicitly reports no published notes.
 await page.getByText('笔记管理',{exact:true}).first().waitFor({timeout:15000}).catch(()=>{});
 const empty=await page.getByText('没有找到相关笔记',{exact:true}).count();
 const text=await page.locator('body').innerText();
 const count=text.match(/全部\s+(\d+)/);
 const total=count?Number(count[1]):Array.isArray(data.notes)&&data.notes.length===0&&data.page===-1?0:null;
 return {total,empty:!!empty||total===0,rows:[],message:total===0?'平台笔记管理显示 0 篇笔记，暂无已发布笔记评论。':'笔记明细请在创作中心查看；列表结构尚未完成当前账号验证。',commentsAvailable:total===0};
}
module.exports={collect,normalize,period,definitions};
