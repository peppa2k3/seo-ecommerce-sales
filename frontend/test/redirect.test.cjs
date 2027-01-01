const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');

// Run the actual server helper against the installed Next navigation implementation.
const source = fs.readFileSync(path.join(__dirname, '../src/lib/server.ts'), 'utf8');
const js = ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
const server = {};
const lang = {};
const localeJs = ts.transpile(fs.readFileSync(path.join(__dirname, '../src/i18n/locale.ts'), 'utf8'),
  { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true });
new Function('require', 'exports', localeJs)(() => require('../src/i18n/en.json'), lang);
let language = 'vi';
function dependencies(name) {
  if (name === '../i18n/locale') return lang;
  if (name === 'next/headers') return { headers: () => ({ get: () => language }) };
  return require(name);
}
new Function('require', 'exports', js)(dependencies, server);

test('store links preserve queries and anchors without rewriting external or admin links', () => {
  for (const path of ['/', '/tim-kiem?q=ABC#list', '/gio-hang', '/?page=2']) {
    const en = lang.localPath(path, 'en');
    assert.equal(lang.localPath(en, 'en'), en);
    assert.equal(lang.localPath(en, 'vi'), path);
  }
  for (const path of ['/admin', '/media/a.webp', '/api/v1/shop', 'https://example.org', '//example.org'])
    assert.equal(lang.localPath(path, 'en'), path);
  assert.equal(lang.translate('en', 'Giỏ hàng'), 'Cart');
  assert.equal(lang.translate('en', 'Canon'), 'Canon');
});

test('English canonical, hreflang and slug redirect retain locale', async t => {
  language = 'en';
  t.after(() => { language = 'vi'; });
  const alt = server.alternatives('/tin-tuc?page=2');
  assert.equal(alt.canonical, '/en/tin-tuc?page=2');
  assert.equal(alt.languages.vi, '/tin-tuc?page=2');
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data: { to: '/new', code: 301 } }));
  await assert.rejects(server.missing('/old'), e => e.digest?.includes(';/en/new;308;'));
});

for (const [code, status] of [[301, 308], [308, 308], [302, 307], [307, 307]]) {
  test('redirect ' + code, async t => {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ data: { to: '/new', code } }));
    await assert.rejects(server.missing('/old'), e => e.digest?.startsWith('NEXT_REDIRECT;replace;/new;' + status + ';'));
  });
}
test('unknown URL stays a 404', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data: null }));
  await assert.rejects(server.missing('/unknown'), { digest: 'NEXT_NOT_FOUND' });
});
