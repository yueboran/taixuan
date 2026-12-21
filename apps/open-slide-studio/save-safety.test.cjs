const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {applyPatch} = require('./save-safety.cjs');

test('protects the supported core and is idempotent', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'slide-safety-'));
  try {
    fs.mkdirSync(path.join(root, 'dist'));
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({version:'2.2.0'}));
    const file = path.join(root, 'dist/config-Ces2X_3T.js');
    fs.writeFileSync(file, 'if (candidates.length === 1) return candidates[0].splice(value);');
    applyPatch(root); applyPatch(root);
    assert.match(fs.readFileSync(file, 'utf8'), /candidates\[0\]\.current !== prevText\.trim\(\)/);
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({version:'3.0.0'}));
    assert.throws(() => applyPatch(root), /unsupported/i);
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
});
