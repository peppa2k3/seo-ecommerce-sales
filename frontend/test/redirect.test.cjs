const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');

// Run the actual server helper against the installed Next navigation implementation.
const source = fs.readFileSync(path.join(__dirname, '../src/lib/server.ts'), 'utf8');
const js = ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
const server = {};
new Function('require', 'exports', js)(require, server);

for (const [code, status] of [[301, 308], [308, 308], [302, 307], [307, 307]]) {
  test('redirect ' + code, async t => {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ data: { to: '/new', code } }));
    await assert.rejects(server.missing('/old'), e => e.digest?.startsWith('NEXT_REDIRECT;replace;/new;' + status + ';'));
  });
}
test('unknown URL stays a 404', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data: null }));
  await assert.rejects(server.missing('/unknown'), { digest: 'NEXT_HTTP_ERROR_FALLBACK;404' });
});
