'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createCacheManager}=require('./cache-store.cjs');
const {createTranslationService}=require('./translation-fallback.cjs');
test('translation batches belong to their repository and remain available in favorites at zero cache capacity',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'starmap-favorite-'));let manager=createCacheManager(root),calls=0;
 const request=async()=>{calls++;return {ok:true,json:async()=>({data:{items:[{translated_text:'项目简介',model:'local'}]}})};};
 try{
  const input={repo:'Owner/Project',texts:['project description']};
  await createTranslationService({request,projectManager:manager}).handleTranslation(input);
  manager.setFavorite(input.repo,true,{name:input.repo});manager.save({contentMB:0,translationMB:0});
  manager=createCacheManager(root);
  const service=createTranslationService({request,projectManager:manager});
  assert.equal((await service.handleTranslation({...input,repo:'owner/project'})).data.cached,true);assert.equal(calls,1);
  manager.setFavorite(input.repo,false);await service.handleTranslation(input);assert.equal(calls,2);
 }finally{
  for(const store of [manager.content,manager.translation])clearTimeout(store.timer);
  assert.ok(path.resolve(root).startsWith(path.resolve(os.tmpdir())+path.sep));fs.rmSync(root,{recursive:true,force:true});
 }
});
test('stable repository identity survives new ranking objects; favorites escape budgets and expire only on unfavorite',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'starmap-favorite-'));
 let manager=createCacheManager(root);
 try{
  const item={name:'Owner/Project',description:'original'};
  manager.projectStore('content','readme').set(item.name,{data:{readme:'full document'}});
  manager.projectStore('translation','ui-cards').set(item.name,{description:'中文简介'});
  const refreshed={...item,stars:200,name:'owner/project'};
  assert.equal(manager.projectStore('content','readme').get(refreshed.name).data.readme,'full document');
  manager.setFavorite(item.name,true,item);
  assert.equal(manager.content.size,0);assert.equal(manager.translation.size,0);
  manager.save({contentMB:0,translationMB:0});
  manager.projectStore('translation','ui-readme').set(refreshed.name,{text:'完整译文'});
  manager.projectStore('translation','gateway-hash').set(refreshed.name,{text:'分块翻译'});
  manager.projectStore('content','readme').set(refreshed.name,{data:{readme:'new full document'}});
  manager=createCacheManager(root);
  assert.equal(manager.isFavorite('OWNER/PROJECT'),true);
  assert.equal(manager.favoriteItems()[0].name,item.name);
  assert.equal(manager.projectStore('content','readme').get(refreshed.name).data.readme,'new full document');
  assert.equal(manager.projectStore('translation','ui-cards').get(refreshed.name).description,'中文简介');
  assert.equal(manager.projectStore('translation','ui-readme').get(refreshed.name).text,'完整译文');
  assert.equal(manager.snapshot().translation.bytes,0);
  manager.setFavorite(refreshed.name,false);
  manager=createCacheManager(root);
  assert.deepEqual(manager.favoriteItems(),[]);
  for(const [bucket,namespace] of [['content','readme'],['translation','ui-cards'],['translation','ui-readme'],['translation','gateway-hash']])assert.equal(manager.projectStore(bucket,namespace).get(item.name),undefined);
 }finally{
  for(const store of [manager.content,manager.translation])clearTimeout(store.timer);
  assert.ok(path.resolve(root).startsWith(path.resolve(os.tmpdir())+path.sep));fs.rmSync(root,{recursive:true,force:true});
 }
});
