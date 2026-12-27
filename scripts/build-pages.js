const fs = require('node:fs');
const path = require('node:path');
const { createQuoteService } = require('../server');

async function buildPages(options = {}) {
  const rootDir = options.rootDir || path.resolve(__dirname, '..');
  const distDir = options.distDir || path.join(rootDir, 'dist');
  const service = options.service || createQuoteService({ cacheTtlMs: 0 });
  const payload = await service.getQuotes();

  if (!payload.index && payload.quotes.length === 0) {
    throw new Error('Keine Kursdaten erhalten; Pages-Deployment abgebrochen.');
  }

  fs.rmSync(distDir, { recursive: true, force: true });
  fs.cpSync(path.join(rootDir, 'public'), distDir, { recursive: true });

  const indexPath = path.join(distDir, 'index.html');
  const marker = '<meta name="dax-data-mode" content="api">';
  const html = fs.readFileSync(indexPath, 'utf8');
  if (!html.includes(marker)) throw new Error('Data-Mode-Marker in index.html fehlt.');
  fs.writeFileSync(indexPath, html.replace(marker, '<meta name="dax-data-mode" content="static">'));
  fs.writeFileSync(path.join(distDir, 'quotes.json'), JSON.stringify(payload));
  fs.writeFileSync(path.join(distDir, '.nojekyll'), '');

  return {
    distDir,
    quotes: payload.quotes.length,
    errors: payload.errors.length,
    updatedAt: payload.updatedAt,
  };
}

if (require.main === module) {
  buildPages()
    .then((result) => {
      console.log(`Pages-Build erstellt: ${result.quotes} Kurse, ${result.errors} Fehler, Stand ${result.updatedAt}`);
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}

module.exports = { buildPages };
