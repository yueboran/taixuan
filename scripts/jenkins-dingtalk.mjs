import { createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const input = process.env;
const escapeMarkdown = (value) => String(value ?? '').replace(/[\r\n\t]+/g, ' ')
  .replace(/[\\`*_{}\[\]()<>#~]/g, '\\$&').trim().slice(0, 180);
const stageResult = (status) => status === '0' ? '通过' : status === 'not-run' ? '未运行' : '失败';

let report;
try {
  report = JSON.parse(await readFile('frontend/regression-vitest.json', 'utf8'));
} catch {
  // 依赖安装或测试启动失败时可能没有报告。
}

const title = input.REGRESSION_RESULT === 'SUCCESS' ? '回归测试成功' :
  input.REGRESSION_RESULT === 'ABORTED' ? '回归测试已中止' : '回归测试失败';
const failures = (report?.testResults ?? []).flatMap((suite) => {
  const failedCases = (suite.assertionResults ?? []).filter((test) => test.status === 'failed');
  if (failedCases.length) {
    return failedCases.map((test) => test.fullName || [...(test.ancestorTitles ?? []), test.title].join(' › '));
  }
  return suite.status === 'failed'
    ? [`${path.basename(suite.name || '未知测试文件')}（测试套件未完成）`]
    : [];
});

const commit = /^[a-f0-9]{7,64}$/i.test(input.GIT_COMMIT ?? '') ? input.GIT_COMMIT.slice(0, 12) : '未检出';
const lines = [
  `### ${title}`,
  `- 目标：太玄前端源码（${escapeMarkdown(input.GIT_BRANCH || input.BRANCH_NAME || '未知分支')}）`,
  `- 构建：#${escapeMarkdown(input.BUILD_NUMBER || '未知')} · 提交 ${commit}`,
  `- 类型检查：${stageResult(input.TYPE_CHECK_EXIT || 'not-run')}`,
  report && Number.isInteger(report.numTotalTests)
    ? `- 测试统计：${report.numPassedTests}/${report.numTotalTests} 通过，失败 ${report.numFailedTests}`
    : `- 测试统计：${stageResult(input.TEST_EXIT || 'not-run')}，暂无报告`,
];

if (failures.length) {
  lines.push('- 失败详情：', ...failures.slice(0, 8).map((name) => `  - ${escapeMarkdown(name)}`));
  if (failures.length > 8) lines.push(`  - 另有 ${failures.length - 8} 项，请查看 Jenkins 报告`);
}

if (/^https?:\/\/[^\s()]+$/.test(input.BUILD_URL ?? '')) {
  lines.push(`- [查看 Jenkins 构建与报告](${input.BUILD_URL})`);
}

const markdown = { title, text: lines.join('\n') };
if (process.argv.includes('--preview')) {
  console.log(markdown.text);
} else {
  let diagnostic = '凭据格式无效，应为完整钉钉 Webhook 或包含 webhook 和 secret 的 JSON';
  try {
    const raw = input.DINGTALK_ROBOT?.trim() ?? '';
    const credential = raw.startsWith('{') ? JSON.parse(raw) : { webhook: raw };
    const url = new URL(credential.webhook);
    if (url.origin !== 'https://oapi.dingtalk.com' || url.pathname !== '/robot/send' ||
        url.username || url.password || !url.searchParams.get('access_token')) {
      throw new Error('invalid webhook');
    }
    if (credential.secret) {
      const timestamp = String(Date.now());
      const sign = createHmac('sha256', credential.secret)
        .update(`${timestamp}\n${credential.secret}`).digest('base64');
      url.searchParams.set('timestamp', timestamp);
      url.searchParams.set('sign', sign);
    }
    diagnostic = '连接钉钉失败或请求超时';
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ msgtype: 'markdown', markdown }),
      signal: AbortSignal.timeout(10000),
    });
    diagnostic = `钉钉 HTTP 状态 ${response.status}，未返回有效的投递结果`;
    const resultCode = (await response.json()).errcode;
    if (Number.isInteger(resultCode)) diagnostic = `钉钉返回错误码 ${resultCode}（HTTP ${response.status}）`;
    if (!response.ok || resultCode !== 0) {
      throw new Error('notification rejected');
    }
    console.log('钉钉回归通知已送达。');
  } catch {
    console.error(`钉钉回归通知失败：${diagnostic}。`);
    process.exitCode = 1;
  }
}
