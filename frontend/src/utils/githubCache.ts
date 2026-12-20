type Bucket='content'|'translation';
type Namespace='cards'|'readme'|'rankings';
export function matchesGithubCardSource(sourceKey:string|undefined,name:string,description:unknown){
 try{const source=JSON.parse(sourceKey||'null');return Array.isArray(source)&&String(source[0]).toLowerCase()===name.toLowerCase()&&source[1]===description;}catch{return false;}
}
const endpoint='/social-app/api/github/cache/entry';
export async function saveGithubFavorite(repo:string,enabled:boolean,item?:unknown,snapshot?:unknown){
 const response=await fetch('/social-app/api/github/favorite',{method:'POST',headers:{'Content-Type':'application/json','x-social-request':'1'},body:JSON.stringify({repo,enabled,item,snapshot}),signal:AbortSignal.timeout(10000)});
 const data=await response.json();if(!response.ok||!data.saved)throw Error(data.error||'收藏内容保存失败');
}
export async function readGithubFavorites(){
 const response=await fetch('/social-app/api/github/favorite',{headers:{'x-social-request':'1'},signal:AbortSignal.timeout(5000)});
 const data=await response.json();if(!response.ok||!Array.isArray(data.items))throw Error('收藏内容读取失败');return data.items;
}
export async function readGithubCache(bucket:Bucket,namespace:Namespace,key:string):Promise<any>{
 try{const response=await fetch(endpoint+'?'+new URLSearchParams({bucket,namespace,key}),{headers:{'x-social-request':'1'},signal:AbortSignal.timeout(5000)});return response.ok?(await response.json()).value??null:null;}catch{return null;}
}
export async function writeGithubCache(bucket:Bucket,namespace:Namespace,key:string,value:unknown):Promise<boolean>{
 try{const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','x-social-request':'1'},body:JSON.stringify({bucket,namespace,key,value}),signal:AbortSignal.timeout(5000)});return response.ok;}catch{return false;}
}
// Legacy keys contain disposable caches only. Favorites, notes and credentials are untouched.
export async function migrateGithubCaches(){
 const keys:[string,Bucket,Namespace,boolean][]=[['bailieluobu_translations_v2','translation','cards',true],['bailieluobu_translations','translation','cards',true],['bailieluobu_readme_translations','translation','readme',true],...['newborn','growth','established'].map(period=>['bailieluobu_cache_'+period,'content','rankings',false] as [string,Bucket,Namespace,boolean]),['bailieluobu_cached_rankings','content','rankings',false]];
 for(const [key,bucket,namespace,multiple] of keys){
  try{const raw=localStorage.getItem(key);if(!raw)continue;const data=JSON.parse(raw);let success=true;
   for(const [id,value] of multiple?Object.entries(data):[[data.period||'newborn',data]]){
    const existing=await readGithubCache(bucket,namespace,String(id));
    if(existing===null&&!await writeGithubCache(bucket,namespace,String(id),value))success=false;
   }
   if(success)localStorage.removeItem(key);
  }catch{/* Retain legacy data when migration cannot complete. */}
 }
}
