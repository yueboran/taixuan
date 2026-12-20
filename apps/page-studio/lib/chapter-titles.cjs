'use strict';
const canonical=s=>String(s??'').normalize('NFKC').replace(/[\s\u200b\ufeff]+/g,'');
const decode=s=>s.replace(/&#(x[0-9a-f]+|\d+);|&(amp|lt|gt|quot|apos|nbsp);/gi,(m,n,key)=>n?String.fromCodePoint(parseInt(n[0].toLowerCase()==='x'?n.slice(1):n,n[0].toLowerCase()==='x'?16:10)):({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[key.toLowerCase()]);
function stripCopiedPrefix(value,title){
 const input=String(value??''),wanted=String(title??'').replace(/[\s\u200b\ufeff]+/g,'');if(!wanted)return input;
 let offset=0;while(/[\s\u200b\ufeff]/.test(input[offset]||'')&&offset<input.length)offset++;
 for(const char of wanted){while(offset<input.length&&/[\s\u200b\ufeff]/.test(input[offset]))offset++;if(input[offset]!==char)return input;offset++;}
 const numbered=/^第[\d０-９一二三四五六七八九十百千万零〇两]+[章节卷篇部回]/.test(wanted),fixed=/^(?:版权信息|版权页|目录|扉页|前言|序言|后记|封面)$/.test(wanted);
 if(!numbered&&!fixed&&offset<input.length&&!/[\s\u200b\ufeff]/.test(input[offset]))return input;
 return input.slice(offset).replace(/^[\s\u200b\ufeff]+/,'');
}
function stripLeadingTitleBlock(markup,title){
 let html=String(markup??'');
 // Only complete title blocks at the beginning are eligible. Images, tables,
 // different subheadings and body occurrences are never searched or removed.
 for(let i=0;i<3;i++){
  const match=html.match(/^(\s*(?:<(?:div|section|article)\b[^>]*>\s*)*)<(h[1-6]|p)\b[^>]*>([\s\S]*?)<\/\2\s*>/i);
  if(!match||/<(?:img|table|svg|canvas)\b/i.test(match[3])||canonical(decode(match[3].replace(/<[^>]+>/g,'')))!==canonical(title))break;
  html=match[1]+html.slice(match[0].length);
 }
 return html;
}
function normalizeChapterTitles(chapter,kind){
 if(!['qq','weread'].includes(kind)||!Array.isArray(chapter.content)||chapter.titleNormalized===1)return chapter;
 let text=[...(chapter.text||[])],content=[...chapter.content];
 if(kind==='qq'){
  for(let i=0;i<3&&content.length;i++){
   const trimmed=stripLeadingTitleBlock(content[0],chapter.title);
   if(trimmed===content[0])break;
   if(trimmed.trim()){content[0]=trimmed;break;}else content.shift();
  }
  for(let i=0;i<3&&text.length&&canonical(text[0])===canonical(chapter.title);i++)text.shift();
  // Some textbooks have a bilingual native heading. Keep that heading intact
  // and let the exporter omit its generated heading instead of losing CHAPTER N.
  const native=content.join('\n').match(/^\s*<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1\s*>/i);
  if(native&&!/<(?:img|table|svg|canvas)\b/i.test(native[2])){
   const label=canonical(decode(native[2].replace(/<[^>]+>/g,'')));
   if(/^CHAPTER[0-9IVXLCDM]+/i.test(label)&&label.replace(/^CHAPTER[0-9IVXLCDM]+/i,'')===canonical(chapter.title))return {...chapter,text,content,titleInContent:true,titleNormalized:1};
  }
 }else{
  if(text.length)text[0]=stripCopiedPrefix(text[0],chapter.title);
  // Official-copy chapters contain plain escaped text inside a paragraph.
  let html=content[0]||'';
  const match=html.match(/^(\s*<p\b[^>]*>)([\s\S]*?)(<\/p>)/i);
  if(match&&!/<[^>]+>/.test(match[2])){const decoded=decode(match[2]),trimmed=stripCopiedPrefix(decoded,chapter.title);if(trimmed!==decoded){const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));html=match[1]+escape(trimmed)+match[3]+html.slice(match[0].length);}}
  if(content.length)content[0]=html;
 }
 return {...chapter,text,content,titleNormalized:1};
}
module.exports={normalizeChapterTitles,stripCopiedPrefix,stripLeadingTitleBlock};
