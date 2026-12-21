const fs = require('node:fs');
const path = require('node:path');

function applyPatch(root = path.join(__dirname, 'node_modules/@open-slide/core')) {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  if (pkg.version !== '2.2.0') throw new Error(`Unsupported Open Slide core version: ${pkg.version}`);
  const file = path.join(root, 'dist/config-Ces2X_3T.js');
  const before = 'if (candidates.length === 1) return candidates[0].splice(value);';
  const after = `if (candidates.length === 1) {
        if (prevText !== void 0 && candidates[0].current !== prevText.trim()) return { error: "saved text differs from edited text; refusing to overwrite another value" };
        return candidates[0].splice(value);
    }`;
  const source = fs.readFileSync(file, 'utf8');
  if (source.includes(after)) return false;
  if (source.split(before).length !== 2) throw new Error('Unexpected Open Slide core bundle; refusing to patch');
  fs.writeFileSync(file, source.replace(before, after), 'utf8');
  return true;
}
module.exports = {applyPatch};
if (require.main === module) {
  try { console.log(applyPatch() ? 'Save protection applied; restart any running editor.' : 'Save protection verified.'); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
