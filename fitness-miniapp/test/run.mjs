// 小程序纯逻辑单测：先把 TypeScript 编译到临时目录，再用 node:test 跑 test/*.test.cjs。
// 用法：npm test
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(join(tmpdir(), 'fitness-miniapp-test-'));
try {
  execFileSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', join(root, 'tsconfig.json'), '--noEmit', 'false', '--outDir', out], { stdio: 'inherit' });
  const files = readdirSync(join(root, 'test')).filter(f => f.endsWith('.test.cjs')).map(f => join(root, 'test', f));
  execFileSync(process.execPath, ['--test', ...files], { stdio: 'inherit', env: { ...process.env, MP_BUILD: out } });
} catch (e) {
  process.exitCode = 1;
} finally {
  rmSync(out, { recursive: true, force: true });
}
