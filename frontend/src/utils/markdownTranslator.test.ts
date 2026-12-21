import {afterEach,expect,it,vi} from 'vitest';
import {translateMarkdownDocument} from './markdownTranslator';
afterEach(()=>vi.unstubAllGlobals());
it('uses the bounded cache gateway and keeps code blocks unchanged',async()=>{
 const request=vi.fn(async(_url:string)=>({ok:true,json:async()=>({code:200,data:{items:[{translated_text:'本地项目说明',model:'local'}]}})}));vi.stubGlobal('fetch',request);
 const result=await translateMarkdownDocument('A local project description.\n\n```js\nconst value = 1;\n```');expect(result).toContain('本地项目说明');expect(result).toContain('const value = 1;');expect(request.mock.calls[0][0]).toBe('/social-app/api/translate/batch');
});
it('a failed translation batch is not returned as a successful full document',async()=>{
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:false,json:async()=>({code:502,error:'model offline'})})));
 await expect(translateMarkdownDocument('An English project description.')).rejects.toThrow('未写入完整译文缓存');
});

it('maps reversed batches to the original offsets including duplicate paragraphs and CRLF', async()=>{
  let release!:()=>void;
  const pending=new Promise<void>(resolve=>{release=resolve;});
  const calls:string[][]=[];
  vi.stubGlobal('fetch',async (_url:string,init:RequestInit)=>{
    const texts:string[]=JSON.parse(String(init.body)).texts;
    calls.push(texts);
    if(texts[0]==='First') await pending;
    return {ok:true,json:async()=>({code:200,data:{items:texts.map(source_text=>({source_text,translated_text:'译'+source_text})).reverse()}})};
  });
  const previews:string[]=[];
  const doc='# First\r\n\r\nSecond  \r\nThird\r\n\r\nSecond\r\n\r\n~~~~js\r\nx()\r\n~~~~\r\n';
  const job=translateMarkdownDocument(doc,p=>previews.push(p.preview));
  await vi.waitFor(()=>expect(previews.at(-1)).toContain('译Second'));
  expect(previews.at(-1)).toBe(doc.replaceAll('Second','译Second').replace('Third','译Third'));
  release();
  expect(await job).toBe(doc.replace(/First|Second|Third/g,'译$&'));
  expect(calls.flat()).toEqual(['First','Second','Third']);
});

it('keeps markup, badges, inline code and long text intact',async()=>{
  const doc='<h1 align="center">Hello</h1>\n\n[![badge](https://a)](https://b)\n\n**Bold** [link](url) `code`\n\n'+('word '.repeat(500))+'\n\n````js\n```\n````';
  const sent:string[]=[];
  vi.stubGlobal('fetch',async (_url:string,init:RequestInit)=>{
    const texts:string[]=JSON.parse(String(init.body)).texts;
    sent.push(...texts);
    return {ok:true,json:async()=>({code:200,data:{items:texts.map(source_text=>({source_text,translated_text:source_text}))}})};
  });
  expect(await translateMarkdownDocument(doc)).toBe(doc);
  expect(sent).toContain('Hello');
  expect(sent.every(t=>t.length<=700&&!/https:|badge|code|<|>/.test(t))).toBe(true);
});

it('retains the original for a missing result and retries only the missing text',async()=>{
  const calls:string[][]=[];
  vi.stubGlobal('fetch',async (_url:string,init:RequestInit)=>{
    const texts:string[]=JSON.parse(String(init.body)).texts;
    calls.push(texts);
    return {ok:true,json:async()=>({code:200,data:{items:texts.map(source_text=>({source_text,translated_text:source_text==='Two'?'':'译'+source_text}))}})};
  });
  let last='';
  await expect(translateMarkdownDocument('One\n\nTwo\n\nThree',p=>last=p.preview)).rejects.toThrow('未写入完整译文缓存');
  expect(last).toBe('译One\n\nTwo\n\n译Three');
  expect(calls).toEqual([['One'],['Two','Three'],['Two']]);
});

it('ignores stale replies after leaving a repository', async () => {
  const controller = new AbortController();
  let release!: () => void;
  const delayed = new Promise<void>(resolve => { release = resolve; });
  vi.stubGlobal('fetch', async () => {
    await delayed;
    return {ok:true,json:async()=>({code:200,data:{items:[{translated_text:'迟到的旧译文'}]}})};
  });
  const previews: string[] = [];
  const task = translateMarkdownDocument('Original', p=>previews.push(p.preview), 'owner/old', controller.signal);
  controller.abort();
  release();
  await expect(task).rejects.toMatchObject({name:'AbortError'});
  expect(previews).toEqual(['Original']);
});
