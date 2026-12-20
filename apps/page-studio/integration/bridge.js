'use strict';
// Layout only: the original app.js owns every action and all application state.
let scheduled = false;
function reportHeight() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    const height = Math.ceil(document.querySelector('main').getBoundingClientRect().bottom + 24);
    parent.postMessage({ type: 'page-studio:height', height }, '*');
  });
}
new ResizeObserver(reportHeight).observe(document.querySelector('main'));
window.addEventListener('load', reportHeight);
reportHeight();
// Keep action feedback beside the controls, inside the visible part of the iframe.
const feedback=document.createElement('p');
feedback.id='action-feedback';
feedback.setAttribute('role','status');
feedback.setAttribute('aria-live','polite');
feedback.className='login-tip';
feedback.hidden=true;
document.querySelector('#browser-status').after(feedback);
const noticeElement=document.querySelector('#notice');
new MutationObserver(()=>{
  if(/^(?:阅读)?浏览器(?:已打开|窗口已从最小化恢复)/.test(noticeElement.textContent)){feedback.hidden=true;return;}
  if(!noticeElement.hidden && noticeElement.textContent){feedback.textContent=noticeElement.textContent;feedback.hidden=false;}
}).observe(noticeElement,{attributes:true,childList:true,subtree:true,characterData:true});
const catalog=document.querySelector('#catalog');
const originalClick=catalog.onclick;
let reading=false;
catalog.onclick=async event=>{
  if(reading)return;
  reading=true;catalog.textContent='正在读取目录…';
  feedback.textContent='正在加载目录，请稍候…';feedback.hidden=false;
  try {await originalClick.call(catalog,event);}
  finally {reading=false;catalog.textContent='读取目录';}
};
// Project-only deletion; the original application files remain unchanged.
const deleteDialog=document.createElement('dialog');
deleteDialog.setAttribute('aria-labelledby','delete-heading');
deleteDialog.innerHTML='<h2 id="delete-heading">删除任务</h2><p id="delete-description"></p><p class="hint">任务将从列表移除，文件移至本机“已删除任务”目录。已下载的文件不受影响。</p><p id="delete-error" role="alert" class="error" hidden></p><div class="buttons"><button type="button" class="button secondary" id="delete-cancel">取消</button><button type="button" class="button danger" id="delete-confirm">删除任务</button></div>';
document.body.append(deleteDialog);
let deletingId=null;
let deletingBusy=false;
function openDeleteDialog(job){
  deletingId=job.id;
  document.querySelector('#delete-description').textContent='确定删除“'+(job.title||'未命名电子书')+'”？';
  document.querySelector('#delete-error').hidden=true;
  deleteDialog.showModal();document.querySelector('#delete-cancel').focus();
}
document.querySelector('#delete-cancel').onclick=()=>deleteDialog.close();
deleteDialog.addEventListener('cancel',event=>{if(deletingBusy)event.preventDefault();});
document.querySelector('#delete-confirm').onclick=async()=>{
  deletingBusy=true;
  document.querySelector('#delete-confirm').disabled=true;
  document.querySelector('#delete-cancel').disabled=true;
  try{
    const result=await api('delete',{id:deletingId});
    jobs=jobs.filter(job=>job.id!==deletingId);
    if(selectedId===deletingId){selectedId=null;lastDetail='';}
    deleteDialog.close();notice(result.message);await refresh();
  }catch(error){const message=document.querySelector('#delete-error');message.textContent=error.message;message.hidden=false;}
  finally{deletingBusy=false;document.querySelector('#delete-confirm').disabled=false;document.querySelector('#delete-cancel').disabled=false;}
};
const deleteCurrent=document.createElement('button');
deleteCurrent.id='delete-current';deleteCurrent.type='button';deleteCurrent.className='button danger';deleteCurrent.textContent='删除当前任务';
document.querySelector('#job-detail .buttons').append(deleteCurrent);
deleteCurrent.onclick=()=>{const job=jobs.find(job=>job.id===selectedId);if(job)openDeleteDialog(job);};
const upstreamRender=render;
render=function(){
  upstreamRender();
  const jobError=document.querySelector('#job-error');
  if(/Target (?:page|browser|context).*closed|has been closed/.test(jobError.textContent)){
    jobError.textContent='上次抓取时浏览器或页面已关闭，任务已停止。这是该任务的历史错误；请点击授权登录后继续任务。';
  }
  deleteCurrent.disabled=!!current;
  deleteCurrent.title=current?'请先暂停，等待保存完成后删除':'';
  for(const [index,row] of [...document.querySelectorAll('#history-list .history-row')].entries()){
    const job=jobs[index];if(!job)continue;
    const button=document.createElement('button');button.type='button';button.className='button danger';button.textContent='删除';
    button.setAttribute('aria-label','删除任务：'+(job.title||'未命名电子书'));button.disabled=!!current;
    button.onclick=()=>openDeleteDialog(job);row.querySelector('.history-actions').append(button);
  }
};
render();
function normalizeReaderInput(){
  const input=document.querySelector('#url');let url;
  try{url=new URL(input.value.trim());}catch{return;}
  const match=url.hostname==='book.qq.com'&&url.pathname.match(/^\/book-(?:detail|chapter)\/(\d+)\/(\d+)\/?$/);
  if(match){url.pathname='/book-read/'+match[1]+'/'+match[2];input.value=url.href;input.dispatchEvent(new Event('change'));}
}
for(const id of ['open-reader','catalog'])document.querySelector('#'+id).addEventListener('click',normalizeReaderInput,true);
document.querySelector('#capture-form').addEventListener('submit',normalizeReaderInput,true);
// The first source tab is dedicated to QQ Reading; other sources use their own tabs.
document.querySelector('#online-tab').textContent='QQ阅读';
const qqUrlInput=document.querySelector('#url');
qqUrlInput.value='https://book.qq.com/';
qqUrlInput.defaultValue='https://book.qq.com/';
qqUrlInput.placeholder='QQ阅读首页、书籍详情页、目录页或阅读页网址';
document.querySelector('label[for="url"]').textContent='QQ阅读网址';
const qqUrlHint=qqUrlInput.nextElementSibling;
if(qqUrlHint)qqUrlHint.textContent='可先打开QQ阅读首页选书，再粘贴具体书籍的详情页、目录页或阅读页网址，读取目录后加入队列。';

// 缩短QQ阅读地址输入框，并在其后添加“打开浏览器”按钮
const qqUrlRow=document.createElement('div');
qqUrlRow.className='qq-url-row';
qqUrlInput.before(qqUrlRow);
const openBrowserBtn=document.createElement('button');
openBrowserBtn.id='open-browser-btn';
openBrowserBtn.type='button';
openBrowserBtn.className='qq-open-browser-btn';
openBrowserBtn.innerHTML='<span>打开浏览器</span> <span aria-hidden="true">↗</span>';
openBrowserBtn.title='在阅读浏览器中打开当前网址';
openBrowserBtn.onclick=()=>{
  const btn=document.querySelector('#open-reader');
  if(btn)btn.click();
};
qqUrlRow.append(qqUrlInput,openBrowserBtn);
const selectorEl = document.querySelector('#selector');
if (selectorEl && selectorEl.type !== 'hidden') {
  selectorEl.placeholder = '默认自动识别QQ阅读正文，通常无需填写';
  if (selectorEl.nextElementSibling) selectorEl.nextElementSibling.textContent = '仅在QQ阅读正文识别异常时指定正文区域。';
}
qqUrlInput.addEventListener('input',()=>qqUrlInput.setCustomValidity(''));
function validateQqInput(event,requireBook){
  qqUrlInput.setCustomValidity('');
  let url;try{url=new URL(qqUrlInput.value.trim());}catch{qqUrlInput.setCustomValidity('请输入完整的QQ阅读网址。');}
  if(url){
    if(!['http:','https:'].includes(url.protocol)||url.hostname!=='book.qq.com'||url.username||url.password)qqUrlInput.setCustomValidity('此页面仅支持QQ阅读，请输入 book.qq.com 的网址。');
    else if(requireBook&&!/^\/book-(?:read\/\d+\/\d+|(?:detail|chapter)\/\d+)\/?$/.test(url.pathname))qqUrlInput.setCustomValidity('请填写具体书籍的详情页、目录页或阅读页网址，首页不能直接加入队列或读取目录。');
  }
  if(!qqUrlInput.reportValidity()){event.preventDefault();event.stopImmediatePropagation();}
}
document.querySelector('#open-reader').addEventListener('click',event=>validateQqInput(event,false),true);
document.querySelector('#catalog').addEventListener('click',event=>validateQqInput(event,true),true);
document.querySelector('#capture-form').addEventListener('submit',event=>validateQqInput(event,true),true);

// 构建与万象归枢（图1）一致的高质感授权控制区
const openReaderBtn = document.querySelector('#open-reader');
const readerControls = openReaderBtn.parentElement;
readerControls.className = 'reader-controls xhs-workspace-auth';

// 1. 左侧细竖线
const divider = document.createElement('div');
divider.className = 'xhs-auth-divider';
divider.setAttribute('aria-hidden', 'true');

// 2. 授权状态文本标签容器
const authStatus = document.createElement('span');
authStatus.id = 'reader-auth-status';
authStatus.className = 'reader-auth-status xhs-auth-label';
authStatus.setAttribute('role', 'status');
authStatus.setAttribute('aria-live', 'polite');
authStatus.innerHTML = '授权状态：<strong class="auth-status-tag" id="reader-auth-tag">正在检测…</strong>';
authStatus.title = '检测 QQ 阅读登录态；具体章节的订阅与阅读权限以网站实际提示为准。';

// 3. 授权登录胶囊按钮 (对齐图1淡蓝紫背景高光胶囊)
openReaderBtn.className = 'xhs-auth-login-pill';
openReaderBtn.innerHTML = '<span>授权登录</span> <span class="pill-arrow">↗</span>';

// 4. 重新检测按钮 (对齐图1白底圆角边框胶囊)
const refreshBtn = document.createElement('button');
refreshBtn.id = 'refresh-auth-btn';
refreshBtn.type = 'button';
refreshBtn.className = 'xhs-auth-refresh-pill';
refreshBtn.innerHTML = `
  <svg class="refresh-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
    <path d="M3 3v5h5"/>
    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/>
    <path d="M16 21h5v-5"/>
  </svg>
  <span>重新检测</span>
`;

// 重新组织 readerControls 内部顺序：[细竖线] [授权状态：状态标签] [授权登录 ↗] [重新检测]
readerControls.replaceChildren(divider, authStatus, openReaderBtn, refreshBtn);
document.querySelector('label[for="url"]').before(readerControls);

// 优化左侧“添加书籍”工作台：修改标题、移除无意义的“来源”标签、将大段说明文字改为提示图标
const sourcePanel = document.querySelector('.source.panel');
if (sourcePanel) {
  const sourceTitle = sourcePanel.querySelector('.panel-heading h2');
  if (sourceTitle) sourceTitle.textContent = '添加书籍';
  const sourceTag = sourcePanel.querySelector('.panel-heading > span');
  if (sourceTag) sourceTag.hidden = true;

  // 将平台选择与登录授权放入同一紧凑区域
  const platformTabs = sourcePanel.querySelector('.tabs');
  const onlinePanel = sourcePanel.querySelector('#online-panel');
  if (platformTabs && onlinePanel) {
    const platformAuthBox = document.createElement('div');
    platformAuthBox.className = 'ps-platform-auth';
    platformTabs.before(platformAuthBox);
    platformAuthBox.append(platformTabs, readerControls);
  }
}

// 将表单大段说明文字转为提示图标（ⓘ）
const qqHint = document.querySelector('#capture-form > p.hint');
const urlLabel = document.querySelector('label[for="url"]');
if (qqHint && urlLabel) {
  const tipBtn = document.createElement('button');
  tipBtn.type = 'button';
  tipBtn.className = 'ps-info-tip';
  tipBtn.textContent = 'ⓘ';
  tipBtn.title = qqHint.textContent.trim();
  tipBtn.setAttribute('aria-label', '网址格式说明');
  urlLabel.append(' ', tipBtn);
  qqHint.hidden = true;
}

// 将右侧校验大段说明转为提示图标（ⓘ）
const validationNote = document.querySelector('.validation-note');
const activityHeading = document.querySelector('.activity.panel .panel-heading h2');
if (validationNote && activityHeading) {
  const valTip = document.createElement('button');
  valTip.type = 'button';
  valTip.className = 'ps-info-tip';
  valTip.textContent = 'ⓘ';
  valTip.title = validationNote.textContent.replace(/\s+/g, ' ').trim();
  valTip.setAttribute('aria-label', '保存与校验说明');
  activityHeading.append(' ', valTip);
  validationNote.hidden = true;
}

// 为底部任务记录面板添加收起与展开控制
const historyPanel = document.querySelector('.history.panel');
const historyHeading = historyPanel?.querySelector('.panel-heading');
const historyListEl = historyPanel?.querySelector('#history-list');
if (historyPanel && historyHeading && historyListEl) {
  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.id = 'history-toggle';
  toggleBtn.className = 'button subtle ps-history-toggle';
  toggleBtn.setAttribute('aria-expanded', 'true');
  toggleBtn.textContent = '收起记录';
  toggleBtn.onclick = () => {
    const collapsed = !historyListEl.hidden;
    historyListEl.hidden = collapsed;
    toggleBtn.setAttribute('aria-expanded', String(!collapsed));
    toggleBtn.textContent = collapsed ? '展开记录' : '收起记录';
    historyPanel.classList.toggle('is-collapsed', collapsed);
  };
  historyHeading.append(toggleBtn);
}

const bookFields = document.querySelector('#capture-form .fields');
bookFields.classList.add('book-fields');
bookFields.append(catalog);
document.querySelector('#browser-status').hidden = true;

let authPending = false;
async function refreshReaderAuth() {
  if (authPending || document.hidden) return;
  authPending = true;
  const tag = document.querySelector('#reader-auth-tag');
  const svg = refreshBtn.querySelector('.refresh-icon');
  if (svg) svg.classList.add('is-spinning');
  try {
    const response = await fetch('/studio-app/api/reader-auth', {
      headers: { 'x-studio-token': token },
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) throw new Error('检测失败');
    const state = await response.json();
    authStatus.dataset.state = state.status;
    if (tag) {
      tag.className = 'auth-status-tag';
      if (state.status === 'logged-in') {
        tag.classList.add('is-logged-in');
        tag.textContent = '已登录';
      } else if (state.status === 'logged-out' || state.status === 'closed') {
        tag.classList.add('is-not-logged-in');
        tag.textContent = '未登录';
      } else if (state.status === 'checking') {
        tag.classList.add('is-checking');
        tag.textContent = '正在检测…';
      } else {
        tag.classList.add('is-unknown');
        tag.textContent = '暂无法确认';
      }
    }
  } catch {
    authStatus.dataset.state = 'unknown';
    if (tag) {
      tag.className = 'auth-status-tag is-unknown';
      tag.textContent = '检测暂不可用';
    }
  } finally {
    authPending = false;
    if (svg) setTimeout(() => svg.classList.remove('is-spinning'), 400);
  }
}
refreshBtn.onclick = () => refreshReaderAuth();
refreshReaderAuth();
setInterval(refreshReaderAuth, 5000);
window.addEventListener('focus', refreshReaderAuth);
document.addEventListener('visibilitychange', refreshReaderAuth);

for (const button of [openReaderBtn, catalog]) {
  const click = button.onclick;
  button.onclick = async function (event) {
    try {
      return await click.call(this, event);
    } finally {
      await refreshReaderAuth();
    }
  };
}

