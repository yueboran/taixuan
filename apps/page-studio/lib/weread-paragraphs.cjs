'use strict';
const clean=s=>String(s??'').replace(/[\u200b\ufeff]/g,'');
// Inspect only the geometry of painted ink. No OCR or hidden book text is used.
function scanCanvasLines(){
 const lines=[];
 for(const canvas of document.querySelectorAll('.readerChapterContent canvas')){
  const rect=canvas.getBoundingClientRect();if(rect.width<10||rect.height<10)continue;
  const {width,height}=canvas,scale=rect.height/height;let data;
  try{data=canvas.getContext('2d').getImageData(0,0,width,height).data;}catch{return {available:false,reason:'canvas-unreadable',lines:[]};}
  let start=-1;const bands=[];
  for(let y=0;y<height;y++){
   let ink=0;for(let x=0;x<width;x+=2){if(data[(y*width+x)*4+3]>96&&++ink>2)break;}
   if(ink>2){if(start<0)start=y;}else if(start>=0){bands.push({top:rect.top+scrollY+start*scale,bottom:rect.top+scrollY+y*scale,left:rect.left,right:rect.right});start=-1;}
  }
  if(start>=0)bands.push({top:rect.top+scrollY+start*scale,bottom:rect.bottom+scrollY,left:rect.left,right:rect.right});
  for(const band of bands){const last=lines.at(-1);if(last&&band.top-last.bottom<=12&&band.top>=last.top&&Math.abs(last.left-band.left)<1){last.bottom=band.bottom;}else lines.push(band);}
 }
 return {available:lines.length>1,lines:lines.filter(l=>l.bottom-l.top>=1).sort((a,b)=>a.top-b.top)};
}
function findParagraphGaps(lines){
 if(lines.length<2)return [];
 const pitches=lines.slice(1).map((l,i)=>l.top-lines[i].top).filter(n=>n>=20&&n<100).sort((a,b)=>a-b);if(!pitches.length)return [];
 const pitch=pitches[Math.floor((pitches.length-1)*.4)];
 return lines.flatMap((line,i)=>i&&line.top-lines[i-1].top>pitch*1.35?[{index:i,pitch,gap:line.top-lines[i-1].top}]:[]);
}
function verifyBoundary(text,before,after,title=''){
 const {stripCopiedPrefix}=require('./chapter-titles.cjs');
 before=stripCopiedPrefix(clean(before),title);after=stripCopiedPrefix(clean(after),title);
 if(!after||before.length+after.length<12)return null;
 if((!before||title.startsWith(before))&&text.startsWith(after))return 0;
 const adjacent=before+after,start=text.indexOf(adjacent);
 if(start<0||text.lastIndexOf(adjacent)!==start)return null;
 return start+before.length;
}
function splitText(text,boundaries){
 const positions=[0,...new Set(boundaries.filter(n=>Number.isInteger(n)&&n>0&&n<text.length))].sort((a,b)=>a-b);positions.push(text.length);
 return positions.slice(1).map((end,i)=>text.slice(positions[i],end)).filter(Boolean);
}
async function recoverParagraphs(reader,text,title,onProgress=()=>{}){
 if(!reader.paragraphLines)return {text:[text],status:'unavailable',boundaries:[],anchors:[]};
 const layout=await reader.paragraphLines();
 if(!layout.available)return {text:[text],status:'unavailable',boundaries:[],anchors:[],reason:layout.reason};
 const {lines}=layout,candidates=findParagraphGaps(lines),boundaries=[],anchors=[];
 for(const [n,candidate] of candidates.entries()){
  onProgress(n+1,candidates.length);const i=candidate.index;
  const beforeFirst=lines[Math.max(0,i-2)],beforeLast=lines[i-1],afterFirst=lines[i],afterLast=lines[Math.min(lines.length-1,i+1)];
  let before,after;
  try{
   before=await reader.copy(beforeFirst.top+(beforeFirst.bottom-beforeFirst.top)/2,beforeLast.bottom-1,beforeFirst.left+1,beforeFirst.right-1);
   after=await reader.copy(afterFirst.top+(afterFirst.bottom-afterFirst.top)/2,afterLast.bottom-1,afterFirst.left+1,afterFirst.right-1);
  }catch(e){if(reader.engine?.stopRequested)throw e;anchors.push({...candidate,verified:false,reason:e.message});continue;}
  if([...before].length>500||[...after].length>500){anchors.push({...candidate,verified:false,reason:'anchor-copy-over-500'});continue;}
  const offset=verifyBoundary(text,before,after,title);anchors.push({...candidate,before,after,offset,verified:offset!==null});if(offset!==null&&offset>0)boundaries.push(offset);
 }
 return {text:splitText(text,boundaries),status:anchors.every(a=>a.verified)?'verified':'partial',boundaries,anchors,lines:lines.length};
}
module.exports={scanCanvasLines,findParagraphGaps,verifyBoundary,splitText,recoverParagraphs};
