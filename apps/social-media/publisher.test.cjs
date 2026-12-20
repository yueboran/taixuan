'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('../page-studio/node_modules/playwright-core');
const {browserPath}=require('../page-studio/lib/capture.cjs');
const pub=require('./publisher.cjs');
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aV1cAAAAASUVORK5CYII=';
const draft={title:'流程测试',content:'真实草稿内容',tags:'测试,草稿',images:[png]};
let browser;
before(async()=>{browser=await chromium.launch({executablePath:await browserPath(),headless:true});});
after(async()=>{await browser?.close();});
async function fixture(){
 const page=await browser.newPage();
 await page.setContent(`<input type="file" accept="image/png" multiple><div id="surface"></div><script>
 window.clicks=0;
 document.querySelector('input').onchange=e=>{
 document.querySelector('#surface').innerHTML='<input placeholder="填写标题"><div class="tiptap" contenteditable="true"></div><div class="img-preview-area"></div><button>发布</button>';
 for(const f of e.target.files){const img=document.createElement('img');img.src=URL.createObjectURL(f);document.querySelector('.img-preview-area').append(img);}
 document.querySelector('button').onclick=()=>{window.clicks++;document.querySelector('#surface').innerHTML='<p>发布成功</p>';};
 };</script>`);
 return page;
}
test('draft validation rejects remote URLs, overlong title, missing media and disguised images',()=>{
 assert.throws(()=>pub.validateDraft({...draft,images:[]}),/1–9/);
 assert.throws(()=>pub.validateDraft({...draft,title:'长'.repeat(21)}),/20/);
 assert.throws(()=>pub.validateDraft({...draft,images:['https://example.com/a.png']}),/本地图片/);
 assert.throws(()=>pub.validateDraft({...draft,images:['data:image/png;base64,YWJj']}),/格式不符/);
 assert.throws(()=>pub.validateDraft({...draft,content:'字'.repeat(1001)}),/1000/);
 assert.equal(pub.validateDraft(draft).fullContent,'真实草稿内容\n\n#测试 #草稿');
});
test('real file input upload and contenteditable filling stop before publish',async()=>{
 const page=await fixture();try{
 const result=await pub.fillPublishContent(page,draft);
 assert.equal(result.status,'prepared');assert.equal(result.imageCount,1);assert.ok(result.token);
 assert.equal((await pub.readDraft(page)).title,draft.title);
 assert.equal(await page.evaluate(()=>window.clicks),0);
 await assert.rejects(pub.layaClickPublishButton(page),/确认/);
 await assert.rejects(pub.layaClickPublishButton(page,{confirmPublish:true,token:'wrong'}),/确认/);
 assert.equal(await page.evaluate(()=>window.clicks),0);
 }finally{await page.close();}
});
test('hidden extension-only image input is selected instead of the video input',async()=>{
 const page=await fixture();try{
 await page.locator('input[type="file"]').evaluate(el=>{el.accept='.jpg, .jpeg, .png, .webp';el.style.display='none';const video=document.createElement('input');video.type='file';video.accept='video/mp4';el.before(video);});
 const result=await pub.fillPublishContent(page,draft);
 assert.equal(result.status,'prepared');
 assert.equal(await page.locator('input[accept="video/mp4"]').evaluate(el=>el.files.length),0);
 assert.equal(await page.evaluate(()=>window.clicks),0);
 }finally{await page.close();}
});
test('already mounted uploader ignores an offscreen upload-image tab',async()=>{
 const page=await fixture();try{
 await page.evaluate(()=>{const tab=document.createElement('span');tab.textContent='上传图文';tab.style.cssText='position:fixed;left:-2000px;top:20px';tab.onclick=()=>{window.unwantedTabClick=true;};document.body.prepend(tab);});
 const result=await pub.fillPublishContent(page,draft);
 assert.equal(result.status,'prepared');
 assert.equal(await page.evaluate(()=>!!window.unwantedTabClick),false);
 assert.equal(await page.evaluate(()=>window.clicks),0);
 }finally{await page.close();}
});
test('real creator thumbnail class is counted without counting the note preview twice',async()=>{
 const page=await fixture();try{
 await page.evaluate(()=>{const input=document.querySelector('input');const change=input.onchange;input.onchange=e=>{change(e);const img=document.querySelector('.img-preview-area img');document.querySelector('.img-preview-area').className='creator-thumbnails';img.className='img preview';const preview=img.cloneNode();preview.className='preivew-image';document.body.append(preview);};});
 const result=await pub.fillPublishContent(page,draft);
 assert.equal(result.imageCount,1);assert.equal(result.status,'prepared');
 assert.equal(await page.evaluate(()=>window.clicks),0);
 }finally{await page.close();}
});
test('upload entry supplies the real chooser when accept is not declared',async()=>{
 const page=await browser.newPage();try{
 await page.setContent('<button onclick="document.querySelector(\'input\').click()">上传图片</button><input type="file" hidden multiple>');
 await pub.uploadImages(page,pub.validateDraft(draft).files);
 assert.equal(await page.locator('input').evaluate(el=>el.files.length),1);
 }finally{await page.close();}
});
test('existing drafts are protected and browser edits invalidate confirmation',async()=>{
 const page=await fixture();try{
 const result=await pub.fillPublishContent(page,draft);
 await page.locator('.tiptap').fill('人工修改');
 await assert.rejects(pub.layaClickPublishButton(page,{confirmPublish:true,token:result.token}),/变更/);
 assert.equal(await page.evaluate(()=>window.clicks),0);
 const revised=await pub.fillPublishContent(page,{...draft,title:'修订后的标题'});
 assert.notEqual(revised.token,result.token);
 await assert.rejects(pub.layaClickPublishButton(page,{confirmPublish:true,token:result.token}),/确认/);
 await assert.rejects(pub.fillPublishContent(page,{...draft,images:[png,png]}),/已有草稿/);
 }finally{await page.close();}
});
test('confirmed fixture submission requires platform success and cannot run twice concurrently',async()=>{
 const page=await fixture();try{
 const result=await pub.fillPublishContent(page,draft);
 const input={confirmPublish:true,token:result.token};
 const settled=await Promise.allSettled([pub.layaClickPublishButton(page,input),pub.layaClickPublishButton(page,input)]);
 assert.equal(settled.filter(r=>r.status==='fulfilled'&&r.value.status==='published').length,1);
 assert.equal(await page.evaluate(()=>window.clicks),1);
 await assert.rejects(pub.layaClickPublishButton(page,input),/禁止重复/);
 }finally{await page.close();}
});
test('creator closed Shadow DOM publish control is readable and clicks only after confirmation',async()=>{
 const page=await fixture();try{
 await page.evaluate(()=>{const input=document.querySelector('input');const change=input.onchange;input.onchange=e=>{change(e);document.querySelector('button').remove();const host=document.createElement('xhs-publish-btn');document.body.append(host);const shadow=host.attachShadow({mode:'closed'});shadow.innerHTML='<button>暂存离开</button><button>发布</button>';shadow.querySelectorAll('button')[1].onclick=()=>{window.clicks++;document.body.insertAdjacentHTML('beforeend','<p>发布成功</p>');};};});
 const result=await pub.fillPublishContent(page,draft);
 assert.equal(result.status,'prepared');assert.equal(await page.evaluate(()=>window.clicks),0);
 const submitted=await pub.layaClickPublishButton(page,{confirmPublish:true,token:result.token});
 assert.equal(submitted.status,'published');assert.equal(await page.evaluate(()=>window.clicks),1);
 }finally{await page.close();}
});
test('disabled closed-shadow control prevents readiness; retry keeps ownership of partial draft',async()=>{
 const page=await fixture();try{
 await page.evaluate(()=>{const input=document.querySelector('input');const change=input.onchange;input.onchange=e=>{change(e);document.querySelector('button').remove();const host=document.createElement('xhs-publish-btn');document.body.append(host);const shadow=host.attachShadow({mode:'closed'});shadow.innerHTML='<button aria-disabled="true">发布</button>';window.enablePublish=()=>shadow.querySelector('button').setAttribute('aria-disabled','false');};});
 await assert.rejects(pub.fillPublishContent(page,draft),/不可用/);
 await page.evaluate(()=>window.enablePublish());
 assert.equal((await pub.fillPublishContent(page,draft)).status,'prepared');
 assert.equal(await page.evaluate(()=>window.clicks),0);
 }finally{await page.close();}
});
test('nine real file payloads are counted once each and never auto-published',async()=>{
 const page=await fixture();try{
 const result=await pub.fillPublishContent(page,{...draft,images:Array(9).fill(png)});
 assert.equal(result.imageCount,9);assert.equal(await page.evaluate(()=>window.clicks),0);
 }finally{await page.close();}
});
test('multiple publish buttons fail closed without any click',async()=>{
 const page=await fixture();try{
 const result=await pub.fillPublishContent(page,draft);
 await page.evaluate(()=>{const btn=document.createElement('button');btn.textContent='发布';document.body.append(btn);});
 await assert.rejects(pub.layaClickPublishButton(page,{confirmPublish:true,token:result.token}),/唯一/);
 assert.equal(await page.evaluate(()=>window.clicks),0);
 }finally{await page.close();}
});
test('Laya network failure reports offline instead of success',async()=>{
 assert.equal((await pub.checkLayaHealth(async()=>{throw Error('offline');})).ok,false);
});
test('unmanaged drafts must never be overwritten',async()=>{
 const page=await browser.newPage();try{
 await page.setContent('<input placeholder="填写标题" value="已有标题"><div class="tiptap" contenteditable="true">已有正文</div>');
 await assert.rejects(pub.fillPublishContent(page,draft),/已有草稿/);
 assert.equal((await pub.readDraft(page)).content,'已有正文');
 }finally{await page.close();}
});
test('missing success signal returns unknown and forbids retry',async()=>{
 const page=await fixture();try{
 const result=await pub.fillPublishContent(page,draft);
 await page.evaluate(()=>document.querySelector('button').onclick=()=>window.clicks++);
 // Shorten only the fixture wait; production retains the 20s platform confirmation window.
 const getByText=page.getByText.bind(page);
 page.getByText=(...args)=>{const loc=getByText(...args);const filter=loc.filter.bind(loc);loc.filter=(...f)=>{const filtered=filter(...f);filtered.first=()=>({waitFor:async()=>{throw Error('fixture timeout');}});return filtered;};return loc;};
 const input={confirmPublish:true,token:result.token};
 assert.equal((await pub.layaClickPublishButton(page,input)).status,'unknown');
 await assert.rejects(pub.layaClickPublishButton(page,input),/禁止重复/);
 assert.equal(await page.evaluate(()=>window.clicks),1);
 }finally{await page.close();}
});

test('paragraph editor readback preserves consecutive lines and blank paragraphs',async()=>{
 const page=await browser.newPage();try{
 await page.setContent('<style>p{margin:16px 0}</style><input placeholder="标题" value="测试"><div class="tiptap" contenteditable="true"><p>✨ 第一行</p><p>💡 第二行</p><p><br class="ProseMirror-trailingBreak"></p><p>#测试 #草稿</p></div>');
 assert.equal((await pub.readDraft(page)).content,'✨ 第一行\n💡 第二行\n\n#测试 #草稿');
 }finally{await page.close();}
});
