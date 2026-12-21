'use strict';

/**
 * 商业记忆 API 单元测试
 */
const assert = require('node:assert');
const path = require('node:path');
const { createAPI } = require('./opencode-chat-api.cjs');
const { getBusinessMemoryService } = require('./business-memory.cjs');

async function runTests() {
  console.log('=== 开始商业记忆接口测试 ===');
  const project = path.resolve(__dirname, '..');
  const workspace = path.join(project, '.generated', 'test-workspace');

  const api = createAPI({
    workspace,
    ensure: async () => {},
    request: async () => ({}),
    settings: null,
    busy: new Set(),
    project
  });

  // 1. 获取记忆列表
  console.log('测试 1: 获取商业记忆列表');
  const list = await api('GET', '/business-memory', {});
  assert(Array.isArray(list), '返回结果应为数组');
  assert(list.length >= 3, '应至少包含 3 条初始种子记忆');
  console.log('✔ 获取成功，记录条数:', list.length);

  // 2. 文本分析提取标签与标题
  console.log('测试 2: 文本分析建议');
  const analysis = await api('POST', '/business-memory/analyze', {
    content: '做政府或企业项目时，不能只看合同金额，还要核查预算落实、验收流程和付款周期，否则可能出现账面利润很高、实际回款困难的问题。'
  });
  assert(analysis.suggestedCategory === 'risk', '应准确识别风险分类');
  assert(analysis.suggestedTags.length > 0, '应提取出标签');
  console.log('✔ 分析成功:', analysis.suggestedTitle, analysis.suggestedCategory, analysis.suggestedTags);

  // 3. 添加新商业记忆
  console.log('测试 3: 快速添加新记忆');
  const added = await api('POST', '/business-memory', {
    content: '初创期与代理商分成模式要写死退货与坏账承担比例，否则终端退货会导致公司直接亏损现金。',
    category: 'risk',
    sourceType: 'real_experience',
    isVerified: true,
    tags: ['代理商', '现金流', '分润机制']
  });
  assert(added.id, '应返回新增的记录ID');
  assert(added.title, '应包含标题');
  console.log('✔ 新增成功:', added.id, added.title);

  // 4. 混合搜索测试
  console.log('测试 4: 混合检索 (关键词 + 512维向量)');
  const searchResults = await api('POST', '/business-memory/search', {
    query: 'B2B 交付回款与合同',
    limit: 5
  });
  assert(searchResults.length > 0, '应返回相关记录');
  assert(typeof searchResults[0].relevanceScore === 'number', '应包含相关度综合得分');
  console.log('✔ 混合检索成功，置顶项:', searchResults[0].title, '评分:', searchResults[0].relevanceScore);

  // 5. AI 自动决策召回
  console.log('测试 5: AI 自动决策召回');
  const recallResult = await api('POST', '/business-memory/recall', {
    question: '我准备做一个面向企业的 AI 审计系统，应该注意什么？'
  });
  assert(recallResult.matches.length > 0, '召回匹配项不应为空');
  assert(recallResult.summary, '应生成经验决策依据总结');
  console.log('✔ AI 召回成功，涵盖维度:', recallResult.dimensions);

  // 6. 收藏与删除测试
  console.log('测试 6: 收藏与清理新增的测试记忆');
  const starResult = await api('POST', `/business-memory/${added.id}/star`, {});
  assert.strictEqual(starResult.is_starred, true, '收藏状态应为 true');
  const delResult = await api('DELETE', `/business-memory/${added.id}`, {});
  assert.strictEqual(delResult.success, true, '应成功删除测试记忆');
  console.log('✔ 收藏与删除成功');

  // 7. 技术与认知多领域记忆支持测试
  console.log('测试 7: 多领域记忆支持 (技术架构 + 认知原则)');
  const techAdded = await api('POST', '/business-memory', {
    domain: 'tech',
    content: '在分布式事务与高并发微服务下，必须设置 RPC 接口超时时间与降级熔断，避免级联故障导致整个机房瘫痪。',
    category: 'risk',
    sourceType: 'real_experience',
    isVerified: true,
    tags: ['微服务', '高并发', '熔断降级']
  });
  assert.strictEqual(techAdded.domain, 'tech', '领域应为 tech');
  console.log('✔ 技术记忆创建成功:', techAdded.title, techAdded.domain);

  // 验证技术领域过滤检索
  const techList = await api('GET', '/business-memory', { domain: 'tech' });
  assert(techList.some(item => item.id === techAdded.id), '按 tech 领域过滤应能查出刚创建的技术记忆');
  console.log('✔ 按 tech 领域过滤查询成功，记录数:', techList.length);

  // 清理技术测试数据
  await api('DELETE', `/business-memory/${techAdded.id}`, {});

  console.log('测试 8: 自定义分类添加与非空删除保护机制');
  const service = getBusinessMemoryService();
  // 1. 添加一个新分类
  const customDom = service.addDomain({ id: 'test_custom', label: '测试专属分类' });
  assert.strictEqual(customDom.id, 'test_custom');
  console.log('✔ 自定义分类添加成功:', customDom.label);

  // 2. 在该分类下存入一条记忆
  const memInCustom = service.addMemory({
    domain: 'test_custom',
    content: '测试分类下的具体内容'
  });

  // 3. 修改分类名称
  const updatedDom = service.updateDomain('test_custom', { label: '更名后的测试分类' });
  assert.strictEqual(updatedDom.label, '更名后的测试分类');
  console.log('✔ 分类名称修改成功:', updatedDom.label);

  // 4. 尝试直接删除含有内容的分类，应触发保护拦截并抛错
  let blocked = false;
  try {
    service.deleteDomain('test_custom');
  } catch (err) {
    blocked = true;
    assert(err.message.includes('不能直接删除'), '错误信息应包含保护提示');
    console.log('✔ 成功拦截删除含内容的分类:', err.message);
  }
  assert.strictEqual(blocked, true, '含内容的分类必须拦截删除');

  // 5. 清除内容后再删除分类
  service.deleteMemory(memInCustom.id);
  const delRes = service.deleteDomain('test_custom');
  assert.strictEqual(delRes.success, true);
  console.log('✔ 内容清空后分类顺利删除成功');

  console.log('🎉 所有商业与多领域智能记忆后端测试均顺利通过！');
}

runTests().catch(err => {
  console.error('❌ 测试失败:', err);
  process.exit(1);
});
