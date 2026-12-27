const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildPages } = require('../scripts/build-pages');

const rootDir = path.resolve(__dirname, '..');

function temporaryDirectory(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'dax-pages-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test('Pages-Build erzeugt statische Website mit Kursdaten', async (t) => {
  const distDir = temporaryDirectory(t);
  const payload = {
    updatedAt: '2026-12-27T12:00:00.000Z',
    index: { symbol: 'DAX', price: 26000 },
    quotes: [{ symbol: 'SAP', price: 200 }],
    errors: [],
  };
  const result = await buildPages({
    rootDir,
    distDir,
    service: { getQuotes: async () => payload },
  });

  const html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  assert.match(html, /<meta name="dax-data-mode" content="static">/);
  assert.match(html, /href="\.\/styles\.css"/);
  assert.match(html, /src="\.\/app\.js"/);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(distDir, 'quotes.json'), 'utf8')), payload);
  assert.ok(fs.existsSync(path.join(distDir, '.nojekyll')));
  assert.equal(result.quotes, 1);
  assert.equal(result.errors, 0);
});

test('Pages-Build bricht ohne verwertbare Kursdaten ab', async (t) => {
  const distDir = temporaryDirectory(t);
  await assert.rejects(
    buildPages({
      rootDir,
      distDir,
      service: {
        getQuotes: async () => ({
          updatedAt: '2026-12-27T12:00:00.000Z',
          index: null,
          quotes: [],
          errors: [{ symbol: 'SAP', error: 'HTTP 429' }],
        }),
      },
    }),
    /Keine Kursdaten erhalten/,
  );
  assert.equal(fs.existsSync(path.join(distDir, 'index.html')), false);
});
