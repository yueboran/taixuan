'use strict';
// Run manually against the local Laya service; never modifies notes or approval state.
const {scoreMatch}=require('./match.cjs');
const definitions=[
 {id:'ai',name:'AI',parent:'科技',description:'以人工智能模型、智能体、生成式AI工具及其实际应用为核心。',exclude:'仅顺带提及AI而无实质内容。',examples:'大模型部署；AI辅助开发'},
 {id:'web',name:'前端开发',parent:'科技',description:'Web页面、浏览器端应用、React/Vue、HTML/CSS、交互实现及前端性能。',exclude:'纯服务端接口、数据库管理。',examples:'React组件开发；Vue性能优化'},
 {id:'backend',name:'后端开发',parent:'科技',description:'服务端接口、业务逻辑、数据库访问、分布式服务与后端架构。',exclude:'纯页面样式或只介绍产品功能。',examples:'API设计；数据库事务'},
];
const samples=[
 {title:'用AI生成React交互组件',preview:'调用大模型生成React组件代码，在浏览器中实现表单状态和按钮交互。',expected:['科技 / AI','科技 / 前端开发']},
 {title:'React表单性能优化',preview:'使用React.memo和useMemo减少组件重复渲染，调试浏览器中的交互性能。',expected:['科技 / 前端开发']},
 {title:'服务端数据库事务设计',preview:'用PostgreSQL事务确保订单扣款一致性，讨论服务端API幂等和并发请求。',expected:['科技 / 后端开发']},
 {title:'周末做一份红烧肉',preview:'五花肉焯水，炒糖色，加香料炖煮四十分钟，最后收汁装盘。',expected:[]},
];
async function main(){
 const cases=[];const preference=definitions.map(d=>d.parent+' / '+d.name).join('，');
 for(const sample of samples){
  const outputs={};for(const mode of ['nameOnly','described']){
   const defs=mode==='nameOnly'?definitions.map(d=>({...d,description:'',exclude:'',examples:''})):definitions;
   const result=await scoreMatch(sample,preference,fetch,defs);
   outputs[mode]={status:result.status,reason:result.reason,labels:result.topics||[],evaluations:result.evaluations||[]};
  }
  cases.push({...sample,...outputs});
 }
 console.log(JSON.stringify({at:new Date().toISOString(),note:'4条人工构造样例，仅用于发现问题，不能代表真实准确率；confidence为模型原生返回值。',cases},null,2));
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
