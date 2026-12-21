'use strict';
const {inflateSync,brotliDecompressSync}=require('node:zlib');

class UnverifiableFontError extends Error {}

// WOFF2 stores a variable-length directory followed by one Brotli stream.
function readWoff2Tables(buffer){
 if(buffer.length<48 || buffer.readUInt32BE(4)===0x74746366)throw new UnverifiableFontError('不支持此 WOFF2 字体集合或文件头');
 const tags=['cmap','head','hhea','hmtx','maxp','name','OS/2','post','cvt ','fpgm','glyf','loca'];
 let cursor=48;
 function readLength(){
  let length=0;
  for(let i=0;i<5;i++){
   const byte=buffer.readUInt8(cursor++);
   length=length*128+(byte&127);
   if(length>0xffffffff || (i===0 && byte===128))break;
   if(byte<128)return length;
  }
  throw Error('WOFF2 表长度编码异常');
 }
 const ranges=[];
 let offset=0;
 const count=buffer.readUInt16BE(12);
 for(let i=0;i<count;i++){
  const flags=buffer.readUInt8(cursor++);
  const index=flags&63;
  const tag=index===63?buffer.toString('ascii',cursor,cursor+4):tags[index];
  if(index===63)cursor+=4;
  const version=flags>>>6;
  const transformed=tag==='glyf'||tag==='loca'?version!==3:version!==0;
  const original=readLength();
  const size=transformed?readLength():original;
  if(tag==='post'||tag==='cmap'){
   if(transformed)throw new UnverifiableFontError('WOFF2 字符表转换格式无法验证');
   ranges.push({tag,offset,size});
  }
  offset+=size;
 }
 const end=cursor+buffer.readUInt32BE(20);
 if(end>buffer.length || !offset || offset>64*1024*1024)throw Error('WOFF2 数据长度异常');
 const data=brotliDecompressSync(buffer.subarray(cursor,end),{maxOutputLength:offset});
 if(data.length!==offset)throw Error('WOFF2 字体数据不完整');
 return Object.fromEntries(ranges.map(({tag,offset,size})=>[tag,data.subarray(offset,offset+size)]));
}

function readFontTables(b){
 const signature=b.toString('ascii',0,4);
 if(signature==='wOF2')return readWoff2Tables(b);
 const woff=signature==='wOFF';
 if(!woff && b.readUInt32BE(0)!==0x00010000 && signature!=='OTTO' && signature!=='true'){
  throw Error('映射字体响应不是受支持的字体文件');
 }
 const tables={};
 const count=b.readUInt16BE(woff?12:4);
 const entrySize=woff?20:16;
 const directory=woff?44:12;
 if(directory+count*entrySize>b.length)throw Error('映射字体目录不完整');
 for(let i=0;i<count;i++){
  const entry=directory+i*entrySize;
  const tag=b.toString('ascii',entry,entry+4);
  if(tag!=='post' && tag!=='cmap')continue;
  const offset=b.readUInt32BE(entry+(woff?4:8));
  const size=b.readUInt32BE(entry+(woff?8:12));
  const originalSize=b.readUInt32BE(entry+12);
  if(offset+size>b.length || originalSize>16*1024*1024 || size>originalSize)throw Error('映射字体表长度异常');
  const data=b.subarray(offset,offset+size);
  tables[tag]=size===originalSize?data:inflateSync(data,{maxOutputLength:originalSize});
  if(tables[tag].length!==originalSize)throw Error('映射字体表不完整');
 }
 return tables;
}
// Decode only explicit, single-character glyph names. Unknown glyphs fail closed.
function fontMap(bytes){
 const {post,cmap}=readFontTables(Buffer.from(bytes));
 if(!cmap)throw Error('映射字体缺少 cmap 字符表');
 if(!post || post.length<4)throw new UnverifiableFontError('映射字体缺少 post 字形名称表');
 const version=post.readUInt32BE(0);
 if(version===0x30000)throw new UnverifiableFontError('映射字体的 post 3.0 表未保存字形名称，无法验证原字符');
 if(version!==0x20000)throw new UnverifiableFontError('映射字体的 post 表版本暂不支持（0x'+version.toString(16)+'）');
 const count=post.readUInt16BE(32),indices=Array.from({length:count},(_,i)=>post.readUInt16BE(34+i*2));
 const names=[];let at=34+count*2;
 for(let i=258;i<=Math.max(...indices);i++){
  const size=post[at++];
  if(size===undefined || at+size>post.length)throw Error('映射字体的字形名称表不完整');
  names[i]=post.toString('utf8',at,at+size);at+=size;
 }
 const decode=id=>{const name=names[indices[id]];if(name?.length===1)return name;if(/^uni[0-9A-F]{4}$/i.test(name||''))return String.fromCodePoint(parseInt(name.slice(3),16));return null;};
 let format12;
 for(let i=0;i<cmap.readUInt16BE(2);i++){const sub=cmap.readUInt32BE(8+i*8);if(cmap.readUInt16BE(sub)===12)format12=sub;}
 if(format12===undefined)throw new UnverifiableFontError('字体缺少格式 12 字符表');
 const map={};for(let i=0;i<cmap.readUInt32BE(format12+12);i++){
  const o=format12+16+i*12,start=cmap.readUInt32BE(o),end=cmap.readUInt32BE(o+4),glyph=cmap.readUInt32BE(o+8);
  if(end-start>65536)throw Error('字体字符表范围异常');
  for(let cp=start;cp<=end;cp++){
   const id=glyph+cp-start;
   if(id)map[String.fromCodePoint(cp)]=decode(id);
  }
 }
 return map;
}
const fontCache=new WeakMap();
async function restoreFontText(root){
 await restoreCssText(root);
 let maps=fontCache.get(root.page());
 if(maps?.embedded)return maps;
 if(maps instanceof UnverifiableFontError)throw maps;
 if(!maps){
 const resources=await root.evaluate(async el=>{
  const families=new Set([el,...el.querySelectorAll('*')].flatMap(e=>getComputedStyle(e).fontFamily.split(',').map(f=>f.trim().replace(/["']/g,''))));
  const fonts=[];
  for(const sheet of document.styleSheets){let rules;try{rules=[...sheet.cssRules];}catch{continue;}
   for(const rule of rules){if(rule.type!==CSSRule.FONT_FACE_RULE)continue;
    const family=rule.style.getPropertyValue('font-family').replace(/["']/g,'').trim();
    if(!/^(Genuine|YWHeiTi)$/i.test(family)||!families.has(family)||![...document.fonts].some(f=>f.family.replace(/["']/g,'')===family&&f.status==='loaded'))continue;
    const url=rule.style.getPropertyValue('src').match(/url\(["']?([^"')]+)/)?.[1];if(!url)continue;
    const response=await fetch(url);if(!response.ok)throw Error('映射字体资源读取失败');
    const bytes=new Uint8Array(await response.arrayBuffer());
    let binary='';
    for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
    fonts.push({family,bytes:btoa(binary)});
   }
  }return fonts;
 });
 if(!resources.length)throw Error('未取得正文映射字体');
 const unnamed=resources.some(resource=>{
  const bytes=Buffer.from(resource.bytes,'base64');
  if(bytes.toString('ascii',0,4)!=='wOF2')return false;
  try{return !Object.values(fontMap(bytes)).some(Boolean);}
  catch(error){if(error instanceof UnverifiableFontError)return true;throw error;}
 });
 if(unnamed){
  const embedded={};
  let css='';
  for(const resource of resources){
   const bytes=Buffer.from(resource.bytes,'base64');
   const family='SJ'+require('node:crypto').createHash('sha256').update(bytes).digest('hex').slice(0,24);
   const mime=({'wOF2':'woff2','wOFF':'woff','OTTO':'otf'})[bytes.toString('ascii',0,4)]||'ttf';
   embedded[resource.family]=family;
   css+='@font-face{font-family:'+family+';src:url(data:font/'+mime+';base64,'+resource.bytes+')}';
  }
  const result={embedded,css};
  fontCache.set(root.page(),result);
  return result;
 }
 maps=resources.map(r=>{
  try{
   const bytes=Buffer.from(r.bytes,'base64');
   const map=fontMap(bytes);
   return {family:r.family,map};
  }
  catch(error){
   if(error instanceof UnverifiableFontError){
    const failure=new UnverifiableFontError(r.family+'：'+error.message);
    fontCache.set(root.page(),failure);
    throw failure;
   }
   throw Error(r.family+'：'+error.message);
  }
 });fontCache.set(root.page(),maps);
 }
 return root.evaluate((el,maps)=>{
  const edits=[];let mapped=0;const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let node;
  while(node=walker.nextNode()){
   const parent=node.parentElement,style=getComputedStyle(parent);
   if(parent.closest('script,style,noscript')||style.display==='none'||style.visibility==='hidden'||parseFloat(style.fontSize)===0)continue;
   const families=style.fontFamily.split(',').map(f=>f.trim().replace(/["']/g,''));
   const fonts=families.flatMap(family=>maps.filter(m=>m.family===family));
   if(!fonts.length)continue;
   let value='';
   for(const char of node.textContent){
    const font=fonts.find(f=>char in f.map);
    const replacement=font?.map[char];
    if(typeof replacement==='string'){
     value+=replacement;
     mapped++;
    }else if(replacement===null || /[\u3400-\u4dbf\ue000-\ufaff]/.test(char)){
     throw Error('存在未验证的映射字符 U+'+char.codePointAt(0).toString(16));
    }else{
     // Ordinary characters absent from the font are rendered by browser fallback.
     value+=char;
    }
   }
   edits.push([node,value]);
  }

  for(const [node,value]of edits)node.textContent=value;
  return {mapped};
 },maps);
}
async function restoreCssText(locator){
 return locator.evaluate(el=>{
  if(!el.initHTML||getComputedStyle(el).display!=='flex')return false;
  const children=[...el.children];if(!children.length)return false;
  const content=value=>{if(value==='none'||value==='normal')return '';try{return JSON.parse(value);}catch{throw Error('CSS 字符内容尚不能可靠解析');}};
  const values=children.map((child,index)=>{
   if(child.children.length)throw Error('CSS 映射包含未支持的嵌套结构');
   const before=content(getComputedStyle(child,'::before').content),after=content(getComputedStyle(child,'::after').content);
   const text=child.textContent;
   if(/[\u3400-\u341f]/.test(text)&&!before&&!after)throw Error('CSS 占位字符缺少明确还原内容');
   return {index,order:Number(getComputedStyle(child).order),text:before+text.replace(/[\u3400-\u341f]/g,'')+after};
  });
  values.sort((a,b)=>a.order-b.order||a.index-b.index);
  el.textContent=values.map(v=>v.text).join('');return true;
 });
}
module.exports={fontMap,restoreFontText,restoreCssText,UnverifiableFontError,resetFontCache:page=>fontCache.delete(page)};
module.exports.embeddedFor=page=>fontCache.get(page)?.embedded;
