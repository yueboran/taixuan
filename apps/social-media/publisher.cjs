'use strict';
const crypto=require('node:crypto');
const {showReader}=require('../page-studio/integration/browser.cjs');
const runtimeKey=Symbol.for('starmap.publisher-runtime');
const runtime=globalThis[runtimeKey]||(globalThis[runtimeKey]={sessions:new WeakMap(),activePages:new WeakMap()});
const {sessions,activePages}=runtime;
const titleSelector='input[placeholder*="标题"]';
const contentSelector='.tiptap[contenteditable="true"], .ql-editor[contenteditable="true"], #post-textarea[contenteditable="true"], textarea[placeholder*="正文"]';
// Count uploaded thumbnails, never avatars or the separate note-preview image.
const imageSelector='img.img.preview, .img-preview-area > img';
const visible=locator=>locator.filter({visible:true});
const norm=s=>s.replace(/\r\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
const digest=value=>crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const acceptsImages=accept=>accept.toLowerCase().split(',').some(t=>/^(image\/[^\s]+|\.(png|jpe?g|webp))$/.test(t.trim()))&&!accept.toLowerCase().includes('video/');
async function checkLayaHealth(request=fetch){
 const url=(process.env.BOOK_LAYA_URL||'http://127.0.0.1:8791').replace(/\/$/,'');
 try{const res=await request(url+'/health',{signal:AbortSignal.timeout(3000)});if(!res.ok)return {ok:false,status:'http_'+res.status,url};const data=await res.json();return {ok:true,status:data.status||'ok',url};}catch{return {ok:false,status:'offline',url};}
}
function validateDraft({title,content,tags='',images}){
 if(typeof title!=='string'||!title.trim()||Array.from(title).length>20)throw Error('标题需为 1–20 字');
 if(typeof content!=='string'||!content.trim()||typeof tags!=='string')throw Error('请填写正文');
 const hashtags=tags.split(/[,，\n]/).map(t=>t.trim().replace(/^#+/,'')).filter(Boolean).map(t=>'#'+t).join(' ');
 const fullContent=content.trim()+(hashtags?'\n\n'+hashtags:'');
 if(Array.from(fullContent).length>1000)throw Error('正文和话题合计不能超过 1000 字');
 if(!Array.isArray(images)||images.length<1||images.length>9)throw Error('请选择 1–9 张本地图片');
 let total=0;
 const files=images.map((data,i)=>{
  const m=typeof data==='string'&&data.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if(!m)throw Error('仅支持 PNG、JPEG、WebP 本地图片');
  const buffer=Buffer.from(m[2],'base64');
  if(!buffer.length||buffer.length>10*1024*1024)throw Error('单张图片不能超过 10 MB');
  const valid=m[1]==='png'?buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):m[1]==='jpeg'?buffer[0]===255&&buffer[1]===216&&buffer[2]===255:buffer.toString('ascii',0,4)==='RIFF'&&buffer.toString('ascii',8,12)==='WEBP';
  if(!valid)throw Error('图片内容与格式不符');total+=buffer.length;
  return {name:`image-${i+1}.${m[1]}`,mimeType:'image/'+m[1],buffer};
 });
 if(total>30*1024*1024)throw Error('图片总大小不能超过 30 MB');
 return {title:title.trim(),fullContent,files};
}
async function ensurePublishPage(browser,{newDraft=false}={}){
 await browser.ready({forAuth:true});
 let page=activePages.get(browser);
 if(!page||page.isClosed())page=browser.context.pages().find(p=>!p.isClosed()&&/^https:\/\/creator\.xiaohongshu\.com\/publish\/publish/.test(p.url()));
 if(!page||newDraft){page=await browser.context.newPage();await page.goto('https://creator.xiaohongshu.com/publish/publish?target=image',{waitUntil:'domcontentloaded',timeout:45000});}
 try{await showReader(page);await browser.showWindow();}
 catch(error){
  console.error('[发布浏览器窗口恢复失败]',error);
  throw Error('发布浏览器窗口未能显示，请点击“授权登录”恢复独立浏览器窗口后重试上传。已保留本地草稿，尚未发布。');
 }
 if(!/^https:\/\/creator\.xiaohongshu\.com\/publish\/publish/.test(page.url()))throw Error('请在独立浏览器中登录小红书创作平台，然后重试');
 if(await visible(page.locator('input[type="password"], input[placeholder*="手机号"], .login-container')).count())throw Error('请先在独立浏览器中完成登录');
 activePages.set(browser,page);return page;
}
async function readDraft(page){
 const title=await visible(page.locator(titleSelector)).first().inputValue();
 const content=await visible(page.locator(contentSelector)).first().evaluate(el=>{
  if(el.tagName==='TEXTAREA')return el.value;
  // ProseMirror paragraphs represent one logical line; innerText adds CSS block gaps.
  if(el.children.length&&[...el.childNodes].every(n=>n.nodeType===3?!n.textContent.trim():n.nodeName==='P')){
   return [...el.children].map(p=>{const copy=p.cloneNode(true);copy.querySelectorAll('br.ProseMirror-trailingBreak').forEach(br=>br.remove());copy.querySelectorAll('br').forEach(br=>br.replaceWith('\n'));return copy.textContent;}).join('\n');
  }
  return el.innerText;
 });
 const images=await page.locator(imageSelector).evaluateAll(els=>els.filter(el=>el.getClientRects().length).map(el=>el.getAttribute('src')));
 return {title:norm(title),content:norm(content),images};
}
async function inspectPublishState(browser){
 const page=activePages.get(browser)||browser.context?.pages().find(p=>!p.isClosed()&&p.url().startsWith('https://creator.xiaohongshu.com/publish/publish'));
 if(!page||page.isClosed())return {status:'closed'};
 return {url:page.url(),imageSelector,publishCandidates:await visible(page.getByRole('button',{name:/^(发布|立即发布|发布笔记|提交发布|确认发布)$/,exact:true})).evaluateAll(els=>els.map(el=>({name:el.innerText,className:el.className,disabled:el.disabled,rect:el.getBoundingClientRect().toJSON()}))),...await page.locator('body').evaluate((el,selector)=>({
  matchedImages:[...el.querySelectorAll(selector)].map(e=>({className:e.className,naturalWidth:e.naturalWidth,complete:e.complete,visible:!!e.getClientRects().length})),
  inputs:[...el.querySelectorAll('input')].map(e=>({type:e.type,accept:e.accept,placeholder:e.placeholder,className:e.className})),
  buttons:[...el.querySelectorAll('button,[role="button"]')].filter(e=>e.getClientRects().length).map(e=>({text:e.innerText,ariaLabel:e.getAttribute('aria-label'),className:e.className,disabled:e.disabled})),
  editors:[...el.querySelectorAll('[contenteditable="true"]')].map(e=>({className:e.className,visible:!!e.getClientRects().length})),
  images:[...el.querySelectorAll('img')].map(e=>({className:e.className,alt:e.alt,width:e.width,height:e.height,naturalWidth:e.naturalWidth,visible:!!e.getClientRects().length})),
 }),imageSelector)};
}
async function uploadImages(page,files){
 // File inputs are normally hidden; accept may list extensions instead of MIME types.
 const inputs=page.locator('input[type="file"]');
 await inputs.first().waitFor({state:'attached',timeout:5000}).catch(()=>{});
 const candidates=await inputs.evaluateAll(els=>els.map((el,index)=>({index,accept:(el.getAttribute('accept')||'').toLowerCase(),disabled:el.disabled})));
 const matches=candidates.filter(el=>!el.disabled&&acceptsImages(el.accept));
 if(matches.length===1){await inputs.nth(matches[0].index).setInputFiles(files);return;}
 // Some versions mount the input only after clicking the upload entry. The chooser
 // event supplies its actual input, avoiding guesses when video/image controls coexist.
 const button=visible(page.getByText('上传图片',{exact:true}));
 if(await button.count()!==1)throw Error('未能唯一定位图片上传入口，请确认独立浏览器处于“上传图文”页后重试；尚未上传或发布');
 try{
  const [chooser]=await Promise.all([page.waitForEvent('filechooser',{timeout:15000}),button.click({timeout:5000})]);
  await chooser.setFiles(files);
 }catch{throw Error('小红书上传入口未响应文件选择，请确认页面加载完成且没有登录或验证弹窗，再重试；没有执行发布');}
}
async function ensureImageUploadMode(page){
 const inputs=page.locator('input[type="file"]');
 // DOMContentLoaded precedes the creator SPA's lazy-loaded upload panel.
 try{await page.waitForFunction(()=>document.querySelector('input[type="file"]')||[...document.querySelectorAll('button')].some(el=>el.textContent.trim()==='上传图片'&&el.getClientRects().length),null,{timeout:30000});}
 catch{throw Error('小红书图文上传面板尚未加载完成，请检查网络或登录验证；没有执行发布');}
 const accepts=await inputs.evaluateAll(els=>els.filter(el=>!el.disabled).map(el=>el.getAttribute('accept')||''));
 // An already mounted image uploader needs no tab click, even when a duplicate
 // navigation label exists off screen (e.g. in an inactive responsive layout).
 if(accepts.some(acceptsImages)||await visible(page.getByText('上传图片',{exact:true})).count())return;
 const tabs=page.getByText('上传图文',{exact:true});
 const indices=await tabs.evaluateAll(els=>els.map((el,i)=>({i,r:el.getBoundingClientRect(),visible:getComputedStyle(el).visibility!=='hidden'})).filter(({r,visible})=>visible&&r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight).map(({i})=>i));
 if(indices.length!==1)throw Error('无法定位视口内唯一的“上传图文”标签，请在独立浏览器打开图文上传页后重试；没有执行发布');
 try{await tabs.nth(indices[0]).click({timeout:5000});}
 catch{throw Error('“上传图文”标签无法点击，请检查浏览器窗口大小或遮挡弹窗；没有执行发布');}
}
async function fillPublishContent(page,input){
 const draft=validateDraft(input),previous=sessions.get(page),mediaHash=digest(input.images);
 if(previous&&['checking','submitting','unknown','published'].includes(previous.state))throw Error('该草稿已提交或结果待核实，请先在平台核查，禁止覆盖');
 const existing=await visible(page.locator(contentSelector)).count();
 if(existing&&(!previous||previous.mediaHash!==mediaHash))throw Error('发布页已有草稿或图片已变更。请先在浏览器中处理草稿，关闭该发布标签页，再重试，避免覆盖');
 sessions.delete(page);
 if(!existing){
 await ensureImageUploadMode(page);
 await uploadImages(page,draft.files);
 }
 // Preserve ownership on a recoverable editing/verification error so a retry does
 // not mistake our partially prepared draft for an unrelated user's draft.
 sessions.set(page,{mediaHash,state:'editing'});
 const title=visible(page.locator(titleSelector)).first();await title.waitFor({state:'visible',timeout:45000});
 const guide=visible(page.getByRole('button',{name:'关闭新功能引导',exact:true}));
 if(await guide.count()===1)await guide.click({timeout:5000});
 await title.fill(draft.title);
 const editor=visible(page.locator(contentSelector)).first();await editor.waitFor({state:'visible',timeout:15000});
 if(await editor.evaluate(el=>el.tagName==='TEXTAREA'))await editor.fill(draft.fullContent);
 else {
  await editor.fill('');
  const lines=draft.fullContent.split('\n');
  for(let i=0;i<lines.length;i++){if(i)await editor.press('Enter');if(lines[i])await page.keyboard.insertText(lines[i]);}
 }
 await title.focus(); // Dismiss topic suggestions without selecting or changing a topic.
 try{await page.waitForFunction(({selector,count})=>[...document.querySelectorAll(selector)].filter(el=>el.getClientRects().length&&el.complete&&el.naturalWidth>0).length===count,{selector:imageSelector,count:draft.files.length},{timeout:45000});}
 catch{throw Error('图片缩略图校验未完成，请检查平台上传提示；已填写的草稿仍保留，没有执行发布');}
 const actual=await readDraft(page);
 if(actual.title!==draft.title||actual.content!==norm(draft.fullContent)||actual.images.length!==draft.files.length)throw Error('浏览器草稿回读校验失败，请核对标题、正文及图片；没有执行发布');
 // A visible preview alone does not prove that the platform accepted its upload.
 await layaDecidePublishButton(page);
 const token=crypto.randomUUID();sessions.set(page,{token,mediaHash,fingerprint:digest(actual),expires:Date.now()+600000,state:'prepared'});
 return {success:true,status:'prepared',token,title:actual.title,content:actual.content,imageCount:actual.images.length,url:page.url(),message:'草稿已上传并回读校验，等待人工核对后确认发布'};
}
async function layaDecidePublishButton(page){
 const locator=visible(page.getByRole('button',{name:/^(发布|立即发布|发布笔记|提交发布|确认发布)$/,exact:true}));
 const count=await locator.count();
 if(count===0)return closedShadowPublishButton(page);
 if(count!==1)throw Error('无法唯一确认发布按钮，请在浏览器中检查；没有执行点击');
 if(!await locator.isEnabled())throw Error('发布按钮不可用，请检查上传和平台校验提示');
 return {locator,targetName:await locator.innerText(),isLayaDecision:false};
}
async function closedShadowPublishButton(page){
 const cdp=await page.context().newCDPSession(page);
 let backendNodeId;
 try{
  const {root}=await cdp.send('DOM.getDocument',{depth:-1,pierce:true});
  const children=node=>[...(node.children||[]),...(node.shadowRoots||[])];
  const find=(node,predicate)=>[...(predicate(node)?[node]:[]),...children(node).flatMap(child=>find(child,predicate))];
  const attrs=node=>Object.fromEntries(Array.from({length:(node.attributes||[]).length/2},(_,i)=>[node.attributes[i*2],node.attributes[i*2+1]]));
  const text=node=>node.nodeType===3?node.nodeValue:children(node).map(text).join('');
  const hosts=find(root,node=>node.nodeName==='XHS-PUBLISH-BTN');
  if(hosts.length!==1)throw Error('无法唯一确认发布控件，请检查创作平台；没有执行点击');
  const buttons=find(hosts[0],node=>node.nodeName==='BUTTON'&&/^(发布|立即发布|发布笔记|提交发布|确认发布)$/.test(text(node).trim()));
  if(buttons.length!==1)throw Error('无法唯一确认发布按钮，请检查创作平台；没有执行点击');
  const attributes=attrs(buttons[0]);
  if('disabled' in attributes||attributes['aria-disabled']==='true'||attributes['aria-busy']==='true')throw Error('发布按钮不可用，请检查平台校验提示');
  backendNodeId=buttons[0].backendNodeId;
  await cdp.send('DOM.getBoxModel',{backendNodeId});
 }finally{await cdp.detach();}
 return {targetName:'发布',isLayaDecision:false,locator:{click:async()=>{
  const session=await page.context().newCDPSession(page);
  try{
   await session.send('DOM.scrollIntoViewIfNeeded',{backendNodeId});
   const {model}=await session.send('DOM.getBoxModel',{backendNodeId});
   const q=model.content,x=(q[0]+q[2]+q[4]+q[6])/4,y=(q[1]+q[3]+q[5]+q[7])/4;
   const viewport=await page.evaluate(()=>({width:innerWidth,height:innerHeight}));
   if(x<0||y<0||x>=viewport.width||y>=viewport.height)throw Error('发布按钮位于视口外，停止点击');
   // Hit-test before a real pointer click. Never use JS click to bypass an overlay.
   const hit=await session.send('DOM.getNodeForLocation',{x:Math.round(x),y:Math.round(y),includeUserAgentShadowDOM:true});
   const {root}=await session.send('DOM.getDocument',{depth:-1,pierce:true});
   const find=node=>node.backendNodeId===backendNodeId?node:[...(node.children||[]),...(node.shadowRoots||[])].map(find).find(Boolean);
   const button=find(root);
   const includes=node=>node&&(node.backendNodeId===hit.backendNodeId||[...(node.children||[]),...(node.shadowRoots||[])].some(includes));
   if(!includes(button))throw Error('发布按钮被其他控件遮挡，停止点击');
   await page.mouse.click(x,y);
  }finally{await session.detach();}
 }}};
}
async function layaClickPublishButton(page,input={}){
 const session=sessions.get(page);
 if(input.confirmPublish!==true||!session||input.token!==session.token)throw Error('请先准备草稿并明确确认最终发布');
 if(session.state!=='prepared')throw Error('该草稿已提交或结果待核实，禁止重复点击');
 if(Date.now()>session.expires)throw Error('草稿确认已过期，请重新准备');
 session.state='checking';
 try{
  if(digest(await readDraft(page))!==session.fingerprint)throw Error('浏览器草稿已变更，确认失效；没有执行发布');
  const decision=await layaDecidePublishButton(page);session.state='submitting';
  await decision.locator.click({timeout:5000,noWaitAfter:true});
  await visible(page.getByText(/^(发布成功|笔记发布成功|发布成功，.*)$/)).first().waitFor({state:'visible',timeout:20000});
  session.state='published';return {success:true,status:'published',url:page.url(),message:'平台页面已确认发布成功'};
 }catch(error){
  if(session.state==='submitting'){session.state='unknown';return {success:false,status:'unknown',message:'已尝试点击，但未收到平台成功确认。请到创作平台核查，勿重复提交'};}
  session.state='prepared';throw error;
 }
}
module.exports={checkLayaHealth,ensurePublishPage,fillPublishContent,layaClickPublishButton,layaDecidePublishButton,validateDraft,readDraft,uploadImages,inspectPublishState};
