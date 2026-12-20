(() => {
 'use strict';
 // 连续滚动增强与防跳页护栏：
 // 1) 仅在靠近章节边缘时按需同步位置与相邻章节预加载，避免正文中间滚动时重复排队 check()；
 // 2) 在 epub.js 执行高度补偿 (counter/erase) 后同步 prevScrollTop，防止后续 onScroll 计算出错误位移。
 window.installPageStudioContinuousScroll=rendition=>{
  const manager=rendition.manager,container=manager?.container;
  if(!container||manager.name!=='continuous')return ()=>{};
  let disposed=false,frame=0,checking=false,release=0,pendingEdge=false;
  let lastNotifiedTop=-1;

  const origCounter=typeof manager.counter==='function'?manager.counter:null;
  const origErase=typeof manager.erase==='function'?manager.erase:null;
  if(origCounter){
   manager.counter=function(delta){
    const result=origCounter.call(this,delta);
    this.prevScrollTop=container.scrollTop;
    lastNotifiedTop=container.scrollTop;
    return result;
   };
  }
  if(origErase){
   manager.erase=function(view,above){
    const result=origErase.call(this,view,above);
    this.prevScrollTop=container.scrollTop;
    lastNotifiedTop=container.scrollTop;
    return result;
   };
  }

  function needsNeighborLoad(preload){
   const views=manager.views;
   if(!views||typeof views.first!=='function'||typeof views.last!=='function')return true;
   const nearTop=container.scrollTop<=preload;
   const nearBottom=container.scrollHeight-container.scrollTop-container.clientHeight<=preload;
   if(nearTop&&views.first()?.section?.prev?.())return true;
   if(nearBottom&&views.last()?.section?.next?.())return true;
   return false;
  }

  function checkEdges(forceEdge){
   frame=0;
   if(disposed||!container.isConnected||!container.clientHeight||container.closest('[aria-busy="true"]'))return;
   const preload=Math.max(600,container.clientHeight);
   const top=container.scrollTop;
   const nearTop=top<=preload;
   const nearBottom=container.scrollHeight-top-container.clientHeight<=preload;
   if(!nearTop&&!nearBottom)return;
   if(!forceEdge&&!needsNeighborLoad(preload)&&top===lastNotifiedTop&&!manager.ignore)return;
   if(checking){pendingEdge=true;return;}
   const scroll=typeof manager._scrolled==='function'?manager._scrolled:manager.scrolled;
   if(typeof scroll!=='function')return;
   checking=true;
   pendingEdge=false;
   lastNotifiedTop=top;
   if(manager.ignore)manager.ignore=false;
   scroll.call(manager);
   release=setTimeout(()=>{
    checking=false;
    if(pendingEdge&&!disposed){pendingEdge=false;schedule();}
   },80);
  }
  function schedule(){if(!disposed&&!frame)frame=requestAnimationFrame(()=>checkEdges(false));}
  function onTouchEnd(){if(!disposed){clearTimeout(release);checking=false;pendingEdge=false;checkEdges(true);}}
  function reset(){clearTimeout(release);checking=false;pendingEdge=false;lastNotifiedTop=-1;schedule();}
  container.addEventListener('scroll',schedule,{passive:true});
  container.addEventListener('wheel',schedule,{passive:true});
  container.addEventListener('touchend',onTouchEnd,{passive:true});
  rendition.on('resized',reset);
  schedule();
  return ()=>{
   disposed=true;
   clearTimeout(release);
   if(frame)cancelAnimationFrame(frame);
   container.removeEventListener('scroll',schedule);
   container.removeEventListener('wheel',schedule);
   container.removeEventListener('touchend',onTouchEnd);
   rendition.off('resized',reset);
   if(origCounter)manager.counter=origCounter;
   if(origErase)manager.erase=origErase;
  };
 };
})();
