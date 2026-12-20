'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {ByteFifoCache,createCacheManager}=require('./cache-store.cjs');
test('FIFO evicts by write order, never by read recency, and accounts for UTF-8 bytes',()=>{
 const cache=new ByteFifoCache({limit:80,now:()=>1});cache.set('a','中文'.repeat(3));cache.set('b','中文'.repeat(3));cache.get('a');cache.set('c','中文'.repeat(3));
 assert.equal(cache.has('a'),false);assert.equal(cache.has('b'),true);assert.equal(cache.has('c'),true);assert.ok(cache.stats().bytes<=80);
 cache.set('b','新内容');cache.set('d','中文'.repeat(4));assert.equal(cache.has('c'),false);assert.ok(cache.has('b'));assert.ok(cache.stats().bytes<=100);
});
test('oversized items do not clear useful entries, zero disables caching, namespaces share one budget',()=>{
 const cache=new ByteFifoCache({limit:100,now:()=>1}),a=cache.namespace('cards'),b=cache.namespace('readme');
 a.set('one','small');b.set('huge','x'.repeat(200));assert.ok(a.has('one'));assert.equal(b.has('huge'),false);
 b.set('two','x'.repeat(30));assert.ok(cache.stats().bytes<=100);cache.setLimit(0);assert.equal(cache.size,0);a.set('new','x');assert.equal(cache.size,0);
});
test('durable cache preserves order after restart, shrinks immediately and leaves user files alone',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'starmap-cache-'));
 try{
  const notes=path.join(root,'notes.json');fs.writeFileSync(notes,'keep');const manager=createCacheManager(root);
  manager.translation.set('old','a'.repeat(400000));manager.translation.set('new','b'.repeat(400000));manager.translation.flush();
  const restored=createCacheManager(root);assert.deepEqual([...restored.translation.keys()],['old','new']);restored.translation.get('old');
  restored.translation.set('latest','c'.repeat(400000));restored.save({contentMB:100,translationMB:1});assert.equal(restored.translation.has('old'),false);assert.ok(restored.translation.has('new'));assert.ok(fs.statSync(path.join(root,'github-translation-cache.json')).size<=1048576);assert.equal(fs.readFileSync(notes,'utf8'),'keep');
  assert.throws(()=>restored.save({contentMB:-1,translationMB:20}),/上限/);assert.equal(createCacheManager(root).snapshot().settings.translationMB,1);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
