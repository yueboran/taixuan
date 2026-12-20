const {test}=require('node:test');
const assert=require('node:assert/strict');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
test('UI keeps completed answer after stale poll and displays clickable evidence', {skip:!process.env.PLAYWRIGHT_MODULE,timeout:60000}, async()=>{
  const {chromium}=require(process.env.PLAYWRIGHT_MODULE);
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1440,height:950}});
    let sent=false,completed=false,stalePolls=0;
    const session={id:'ses_fixture',title:'UI 回归测试',time:{created:1,updated:2}};
    const reply={id:'msg_final',role:'assistant',content:'测试回答 **[合成来源](https://example.org/evidence)**',sources:[{id:'source_fixture',title:'合成来源',url:'https://example.org/evidence',query:'fixture query',retrievedAt:'2026-10-25T00:00:00Z',evidenceType:'search_snippet',sourceId:'source_fixture',sha256:null}],tools:[]};
    await page.route('**/opencode-api/**',async route=>{
      const req=route.request(),url=new URL(req.url()),method=req.method();
      let data;
      if(url.pathname.endsWith('/catalog'))data={connected:true,search:{status:'connected'},providers:[{id:'test',name:'Test',models:[{id:'m',name:'Test Model'}]}]};
      else if(url.pathname.endsWith('/sessions'))data=[session];
      else if(url.pathname.endsWith('/messages')&&method==='POST'){
        assert.equal(req.postDataJSON().search,true);sent=true;await delay(3500);completed=true;data=[reply];
      }else if(url.pathname.endsWith('/messages')){
        if(sent&&!completed){stalePolls++;await delay(5500);data=[];}else data=completed?[reply]:[];
      }else throw new Error('Unexpected API route '+url.pathname);
      await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
    });
    await page.goto(process.env.CHAT_UI_URL ?? 'http://127.0.0.1:3000/#agent-chat');
    await page.getByRole('button',{name:'联网搜索',exact:true}).click();
    await page.getByPlaceholder('给 OpenCode 发送消息').fill('browser fixture');
    await page.getByRole('button',{name:'发送消息',exact:true}).click();
    await page.getByText('测试回答',{exact:false}).waitFor();
    await delay(6500);
    assert.ok(stalePolls>0,'must exercise delayed poll');
    assert.equal(await page.locator('.oc-message').count(),1);
    assert.equal(await page.locator('.markdown-body a').count(),1,'bold citations must remain clickable');
    assert.equal(await page.locator('.oc-source a').getAttribute('href'),'https://example.org/evidence');
    assert.match(await page.locator('.oc-source').innerText(),/fixture query/);
    assert.match(await page.locator('.oc-source').innerText(),/尚未核验正文/);
    await page.reload();
    await page.locator('.oc-source a').waitFor();
    assert.equal(await page.locator('.oc-message').count(),1);
  } finally {await browser.close();}
});
