const {test}=require('node:test');
const assert=require('node:assert/strict');
test('account menu keyboard, full settings, draft search test, save and reload',{skip:!process.env.PLAYWRIGHT_MODULE,timeout:60000},async()=>{
  const {chromium}=require(process.env.PLAYWRIGHT_MODULE);
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:950}});
    let saved={url:'http://127.0.0.1:8081/',engines:['bing','github'],timeoutMs:20000,proxyUrl:''};
    let saves=0,tests=0;
    await page.route('**/opencode-api/search-settings**',async route=>{
      const req=route.request();let data=saved;
      if(req.url().endsWith('/test')){
        tests++;assert.deepEqual(req.postDataJSON().engines,['github']);
        data={reachable:true,status:'ok',resultCount:1,engines:['github'],errors:[],sources:[{title:'SearXNG synthetic test',url:'https://github.com/searxng/searxng'}],query:'searxng'};
      }else if(req.method()==='PUT'){saved=req.postDataJSON();saves++;}
      await route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
    });
    await page.goto(process.env.SETTINGS_UI_URL ?? 'http://127.0.0.1:3000/#agent-chat');
    const trigger=page.getByRole('button',{name:'打开账号菜单',exact:true});
    await trigger.click();await page.getByRole('menu',{name:'账号菜单'}).waitFor();
    await page.keyboard.press('End');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'退出登录');
    await page.keyboard.press('Escape');assert.equal(await trigger.getAttribute('aria-expanded'),'false');
    assert.equal(await trigger.evaluate(e=>e===document.activeElement),true);
    await trigger.click();await page.getByRole('menuitem',{name:'设置',exact:true}).click();
    await page.getByRole('heading',{name:'常规',exact:true}).waitFor();
    assert.equal(await page.locator('.app-sidebar').count(),0,'settings should replace app shell');
    await page.getByRole('navigation',{name:'设置分类'}).getByRole('button',{name:'联网搜索',exact:true}).click();
    await page.getByLabel('搜索引擎',{exact:true}).fill('github');
    await page.getByLabel('单次请求超时 秒',{exact:true}).fill('15');
    await page.getByRole('button',{name:'测试搜索',exact:true}).click();
    await page.getByRole('heading',{name:'实际搜索已返回结果'}).waitFor();
    assert.equal(tests,1);assert.equal(saves,0,'test cannot save implicitly');
    assert.equal(await page.getByRole('link',{name:'SearXNG synthetic test'}).getAttribute('href'),'https://github.com/searxng/searxng');
    page.once('dialog',dialog=>dialog.dismiss());
    await page.getByRole('button',{name:'返回应用',exact:true}).click();
    assert.equal(await page.getByRole('heading',{name:'联网搜索',exact:true}).count(),1,'unsaved draft must be protected');
    page.once('dialog',dialog=>dialog.dismiss());
    await page.goBack();
    await page.waitForURL('**/#settings-search');
    assert.match(page.url(),/#settings-search$/,'browser Back must preserve a rejected dirty transition');
    assert.equal(await page.getByLabel('搜索引擎',{exact:true}).inputValue(),'github');
    await page.getByRole('button',{name:'保存设置',exact:true}).click();
    await page.getByRole('status').filter({hasText:'设置已保存'}).waitFor();
    assert.equal(saved.timeoutMs,15000);assert.equal(saves,1);
    await page.reload();await page.getByLabel('搜索引擎',{exact:true}).waitFor();
    assert.equal(await page.getByLabel('搜索引擎',{exact:true}).inputValue(),'github');
    await page.getByRole('button',{name:'返回应用',exact:true}).click();
    await page.getByPlaceholder('给 OpenCode 发送消息').waitFor();
    assert.match(page.url(),/#agent-chat$/);
    await page.setViewportSize({width:390,height:844});
    await page.goto('http://127.0.0.1:3000/#settings-search');
    await page.getByLabel('实例地址',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'mobile page must not overflow horizontally');
  }finally{await browser.close();}
});
