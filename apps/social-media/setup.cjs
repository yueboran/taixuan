'use strict';
const {spawnSync} = require('node:child_process');
function setup() {
  try { require.resolve('@octokit/rest'); }
  catch {
    const result = spawnSync(process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm', ['install', '--frozen-lockfile'], {
      cwd: __dirname, stdio: 'inherit', shell: process.platform === 'win32', windowsHide: true,
    });
    if (result.status !== 0) throw new Error('GitHub 搜索依赖安装失败，需要 Node.js 和 pnpm。');
  }
}
if (require.main === module) setup();
module.exports = {setup};
