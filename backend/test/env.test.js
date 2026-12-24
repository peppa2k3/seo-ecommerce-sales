import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

test('backend loads its own .env and keeps injected settings', t => {
  const dir = mkdtempSync(join(tmpdir(), 'shop-env-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'src/config'), { recursive: true });
  copyFileSync(new URL('../src/config/env.js', import.meta.url), join(dir, 'src/config/env.mjs'));
  writeFileSync(join(dir, '.env'), [
    'MONGODB_URI=mongodb://localhost/test', 'SITE_URL=http://localhost',
    'JWT_ACCESS_SECRET=' + 'a'.repeat(40), 'JWT_REFRESH_SECRET=' + 'b'.repeat(40),
  ].join('\n'));
  writeFileSync(join(dir, 'check.mjs'), "import { env } from './src/config/env.mjs'; console.log(env.mongoUri, env.siteUrl);");
  const out = execFileSync(process.execPath, [join(dir, 'check.mjs')], {
    env: { SITE_URL: 'https://example.org' }, encoding: 'utf8',
  });
  assert.equal(out.trim(), 'mongodb://localhost/test https://example.org');
});
