const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PUBLIC_DIR = path.join(__dirname, 'public');
const DEFAULT_HOSTS = [
  'https://query1.finance.yahoo.com',
  'https://query2.finance.yahoo.com',
];

const INDEX = { symbol: 'DAX', yahoo: '^GDAXI', name: 'DAX (Performanceindex)' };

// Zusammensetzung des DAX, Stand November 2026 (40 Werte).
// Gewicht = Indexgewicht in %, seit = Aufnahme in den DAX.
const CONSTITUENTS = [
  { symbol: 'ADS', name: 'Adidas', sector: 'Sportartikel', weight: 1.49, since: '22.06.1998', hq: 'Herzogenaurach' },
  { symbol: 'AIR', name: 'Airbus', sector: 'Luftfahrt, Raumfahrt, Rüstung', weight: 7.4, since: '20.09.2021', hq: 'Leiden' },
  { symbol: 'ALV', name: 'Allianz', sector: 'Versicherungen', weight: 8.16, since: '01.07.1988', hq: 'München' },
  { symbol: 'BAS', name: 'BASF', sector: 'Chemie', weight: 2.23, since: '01.07.1988', hq: 'Ludwigshafen am Rhein' },
  { symbol: 'BAYN', name: 'Bayer', sector: 'Chemie, Pharma', weight: 2.53, since: '01.07.1988', hq: 'Leverkusen' },
  { symbol: 'BEI', name: 'Beiersdorf', sector: 'Konsumgüter', weight: 0.88, since: '20.06.2022', hq: 'Hamburg' },
  { symbol: 'BMW', name: 'BMW', sector: 'Automobil', weight: 1.72, since: '01.07.1988', hq: 'München' },
  { symbol: 'BNR', name: 'Brenntag', sector: 'Chemiehandel', weight: 0.43, since: '20.09.2021', hq: 'Essen' },
  { symbol: 'CBK', name: 'Commerzbank', sector: 'Banken', weight: 2.06, since: '27.02.2023', hq: 'Frankfurt am Main' },
  { symbol: 'CON', name: 'Continental', sector: 'Automobilzulieferer', weight: 0.67, since: '24.09.2012', hq: 'Hannover' },
  { symbol: 'DTG', name: 'Daimler Truck', sector: 'Nutzfahrzeuge', weight: 1.43, since: '21.03.2022', hq: 'Stuttgart' },
  { symbol: 'DBK', name: 'Deutsche Bank', sector: 'Banken', weight: 2.88, since: '01.07.1988', hq: 'Frankfurt am Main' },
  { symbol: 'DB1', name: 'Deutsche Börse', sector: 'Börsen', weight: 2.77, since: '23.12.2002', hq: 'Frankfurt am Main' },
  { symbol: 'DTE', name: 'Deutsche Telekom', sector: 'Telekommunikation', weight: 6.04, since: '18.11.1996', hq: 'Bonn' },
  { symbol: 'DHL', name: 'DHL Group', sector: 'Logistik', weight: 3.06, since: '19.03.2001', hq: 'Bonn' },
  { symbol: 'EOAN', name: 'E.ON', sector: 'Energieversorgung', weight: 2.37, since: '19.06.2000', hq: 'Essen' },
  { symbol: 'FRE', name: 'Fresenius', sector: 'Medizintechnik, Kliniken', weight: 1.37, since: '23.03.2009', hq: 'Bad Homburg v. d. Höhe' },
  { symbol: 'FME', name: 'Fresenius Medical Care', sector: 'Medizintechnik', weight: 0.58, since: '27.12.2024', hq: 'Hof / Bad Homburg' },
  { symbol: 'G1A', name: 'GEA Group', sector: 'Maschinenbau', weight: 0.54, since: '22.09.2025', hq: 'Düsseldorf' },
  { symbol: 'HNR1', name: 'Hannover Rück', sector: 'Versicherungen', weight: 1.69, since: '21.03.2022', hq: 'Hannover' },
  { symbol: 'HEI', name: 'Heidelberg Materials', sector: 'Baustoffe', weight: 1.47, since: '21.06.2010', hq: 'Heidelberg' },
  { symbol: 'HEN3', name: 'Henkel (Vz.)', sector: 'Konsumgüter, Chemie', weight: 0.62, since: '01.07.1988', hq: 'Düsseldorf' },
  { symbol: 'HOT', name: 'Hochtief', sector: 'Bau', weight: 1.25, since: '22.06.2026', hq: 'Essen' },
  { symbol: 'IFX', name: 'Infineon', sector: 'Halbleiter', weight: 2.91, since: '21.09.2009', hq: 'Neubiberg' },
  { symbol: 'MBG', name: 'Mercedes-Benz Group', sector: 'Automobil', weight: 1.9, since: '21.12.1998', hq: 'Stuttgart' },
  { symbol: 'MRK', name: 'Merck KGaA', sector: 'Chemie, Pharma', weight: 0.9, since: '18.06.2007', hq: 'Darmstadt' },
  { symbol: 'MTX', name: 'MTU Aero Engines', sector: 'Luftfahrt', weight: 0.87, since: '23.09.2019', hq: 'München' },
  { symbol: 'MUV2', name: 'Münchener Rück', sector: 'Versicherungen', weight: 3.44, since: '23.09.1996', hq: 'München' },
  { symbol: 'QIA', name: 'Qiagen', sector: 'Biotechnologie', weight: 0.47, since: '20.09.2021', hq: 'Venlo' },
  { symbol: 'RHM', name: 'Rheinmetall', sector: 'Wehrtechnik, Automobilzulieferer', weight: 1.47, since: '20.03.2023', hq: 'Düsseldorf' },
  { symbol: 'RWE', name: 'RWE', sector: 'Energieversorgung', weight: 2.04, since: '01.07.1988', hq: 'Essen' },
  { symbol: 'SAP', name: 'SAP', sector: 'Software', weight: 11.43, since: '18.09.1995', hq: 'Walldorf' },
  { symbol: 'G24', name: 'Scout24', sector: 'Online-Marktplätze', weight: 0.3, since: '22.09.2025', hq: 'München' },
  { symbol: 'SIE', name: 'Siemens', sector: 'Elektrotechnik', weight: 9.89, since: '01.07.1988', hq: 'Berlin / München' },
  { symbol: 'ENR', name: 'Siemens Energy', sector: 'Elektrotechnik, Energietechnik', weight: 4.72, since: '19.09.2022', hq: 'München' },
  { symbol: 'SHL', name: 'Siemens Healthineers', sector: 'Medizintechnik', weight: 2.35, since: '20.09.2021', hq: 'Erlangen' },
  { symbol: 'SY1', name: 'Symrise', sector: 'Duftstoffe, Kosmetik, Konsumgüter', weight: 0.63, since: '20.09.2021', hq: 'Holzminden' },
  { symbol: 'VOW3', name: 'Volkswagen (Vz.)', sector: 'Automobil', weight: 1.68, since: '01.07.1988', hq: 'Wolfsburg' },
  { symbol: 'VNA', name: 'Vonovia', sector: 'Immobilien', weight: 0.68, since: '21.09.2015', hq: 'Bochum' },
  { symbol: 'ZAL', name: 'Zalando', sector: 'Versandhandel (Mode)', weight: 0.34, since: '20.09.2021', hq: 'Berlin' },
].map((company) => ({ ...company, yahoo: `${company.symbol}.DE` }));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function asNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function lastNumber(values) {
  if (!Array.isArray(values)) return null;
  for (let i = values.length - 1; i >= 0; i -= 1) {
    const value = asNumber(values[i]);
    if (value !== null) return value;
  }
  return null;
}

function sampleHistory(values, maxPoints = 160) {
  const closes = (Array.isArray(values) ? values : []).filter((v) => asNumber(v) !== null);
  if (closes.length <= maxPoints) return closes;
  const step = Math.ceil(closes.length / maxPoints);
  const sampled = closes.filter((_, index) => index % step === 0);
  const last = closes[closes.length - 1];
  if (sampled[sampled.length - 1] !== last) sampled.push(last);
  return sampled;
}

function mapQuote(company, result, historyResult = result, historyError = null) {
  const meta = result.meta || {};
  const quote = result.indicators && result.indicators.quote ? result.indicators.quote[0] : {};
  const historyMeta = historyResult && historyResult.meta ? historyResult.meta : {};
  const historyQuote = historyResult && historyResult.indicators && historyResult.indicators.quote
    ? historyResult.indicators.quote[0]
    : {};
  const closes = (Array.isArray(quote.close) ? quote.close : []).filter((v) => asNumber(v) !== null);
  // Der Vortagesschluss kommt aus der Tagesreihe: meta.previousClose fehlt bei
  // manchen Werten, meta.chartPreviousClose bezieht sich auf den Range-Beginn.
  const seriesPreviousClose = closes.length >= 2 ? closes[closes.length - 2] : null;
  const previousClose = seriesPreviousClose
    ?? asNumber(meta.previousClose)
    ?? asNumber(meta.chartPreviousClose);
  const price = asNumber(meta.regularMarketPrice) ?? (closes.length ? closes[closes.length - 1] : null);
  const change = price !== null && previousClose !== null ? price - previousClose : null;
  const volume = asNumber(meta.regularMarketVolume);

  return {
    symbol: company.symbol,
    yahoo: company.yahoo,
    name: company.name,
    longName: meta.longName || meta.shortName || company.name,
    sector: company.sector || null,
    hq: company.hq || null,
    weight: company.weight ?? null,
    since: company.since || null,
    exchange: meta.fullExchangeName || meta.exchangeName || null,
    currency: meta.currency || 'EUR',
    price,
    previousClose,
    change,
    changePercent: change !== null && previousClose ? (change / previousClose) * 100 : null,
    open: lastNumber(quote.open),
    dayHigh: asNumber(meta.regularMarketDayHigh) ?? lastNumber(quote.high),
    dayLow: asNumber(meta.regularMarketDayLow) ?? lastNumber(quote.low),
    volume: volume || null,
    fiftyTwoWeekHigh: asNumber(meta.fiftyTwoWeekHigh),
    fiftyTwoWeekLow: asNumber(meta.fiftyTwoWeekLow),
    marketTime: meta.regularMarketTime
      ? new Date(meta.regularMarketTime * 1000).toISOString()
      : null,
    history: sampleHistory(historyQuote.close),
    historyPeriod: typeof historyMeta.range === 'string' ? historyMeta.range : null,
    historyInterval: typeof historyMeta.dataGranularity === 'string' ? historyMeta.dataGranularity : null,
    historyError,
  };
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

function createQuoteService(options = {}) {
  const hosts = options.hosts || DEFAULT_HOSTS;
  const fetchImpl = options.fetchImpl || fetch;
  const cacheTtlMs = options.cacheTtlMs ?? 60000;
  const requestTimeoutMs = options.requestTimeoutMs ?? 10000;
  let cache = { at: 0, payload: null };
  let pending = null;

  async function fetchChart(ticker, range = '1y', interval = '1d') {
    let lastError = null;
    for (const host of hosts) {
      try {
        const url = `${host}/v8/finance/chart/${encodeURIComponent(ticker)}?range=${encodeURIComponent(range)}&interval=${encodeURIComponent(interval)}`;
        const response = await fetchImpl(url, {
          signal: AbortSignal.timeout(requestTimeoutMs),
          headers: { 'User-Agent': 'dax-dashboard/1.0', Accept: 'application/json' },
        });
        if (!response.ok) {
          lastError = new Error(`HTTP ${response.status} von ${host}`);
          continue;
        }
        const json = await response.json();
        const result = json && json.chart && json.chart.result ? json.chart.result[0] : null;
        if (!result) {
          const description = json && json.chart && json.chart.error
            ? json.chart.error.description
            : 'keine Kursdaten';
          throw new Error(description);
        }
        return result;
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error('Kursabfrage fehlgeschlagen');
  }

  async function loadPayload() {
    const companies = [INDEX, ...CONSTITUENTS];
    const results = await mapLimit(companies, 6, async (company) => {
      try {
        const [result, history] = await Promise.all([
          fetchChart(company.yahoo, '1y', '1d'),
          fetchChart(company.yahoo, '1d', '5m').then(
            (value) => ({ value }),
            (error) => ({ error }),
          ),
        ]);
        return {
          company,
          quote: mapQuote(
            company,
            result,
            history.value || null,
            history.error ? history.error.message : null,
          ),
        };
      } catch (error) {
        return { company, error: error.message };
      }
    });

    const [indexResult, ...rest] = results;
    const quotes = [];
    const errors = [];
    for (const result of rest) {
      if (result.quote) quotes.push(result.quote);
      else errors.push({ symbol: result.company.symbol, name: result.company.name, error: result.error });
    }

    return {
      updatedAt: new Date().toISOString(),
      index: indexResult.quote || null,
      indexError: indexResult.error || null,
      quotes,
      errors,
    };
  }

  async function getQuotes() {
    if (cache.payload && Date.now() - cache.at < cacheTtlMs) return cache.payload;
    if (pending) return pending;

    pending = (async () => {
      try {
        const payload = await loadPayload();
        const nothingLoaded = !payload.index && payload.quotes.length === 0;
        if (nothingLoaded && cache.payload) return { ...cache.payload, stale: true };
        if (!nothingLoaded) cache = { at: Date.now(), payload };
        return payload;
      } catch (error) {
        if (cache.payload) return { ...cache.payload, stale: true };
        throw error;
      } finally {
        pending = null;
      }
    })();

    return pending;
  }

  return { getQuotes };
}

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(body);
}

function serveStatic(request, response, pathname) {
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const filePath = path.resolve(PUBLIC_DIR, relative);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
    sendJson(response, 403, { error: 'Zugriff verweigert' });
    return;
  }
  fs.readFile(filePath, (error, content) => {
    if (error) {
      sendJson(response, 404, { error: 'Nicht gefunden' });
      return;
    }
    response.writeHead(200, {
      'Content-Type': MIME_TYPES[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    response.end(content);
  });
}

function createServer(options = {}) {
  const service = options.service || createQuoteService(options);

  return http.createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
    try {
      if (url.pathname === '/api/quotes') {
        const payload = await service.getQuotes();
        if (!payload.index && payload.quotes.length === 0) {
          sendJson(response, 502, {
            error: 'Kurse konnten nicht geladen werden. Bitte später erneut versuchen.',
            details: payload.errors ? payload.errors.slice(0, 5) : [],
          });
          return;
        }
        sendJson(response, 200, payload);
        return;
      }
      if (url.pathname === '/api/health') {
        sendJson(response, 200, { status: 'ok', constituents: CONSTITUENTS.length });
        return;
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        sendJson(response, 405, { error: 'Methode nicht erlaubt' });
        return;
      }
      serveStatic(request, response, decodeURIComponent(url.pathname));
    } catch (error) {
      sendJson(response, 502, { error: 'Kurse konnten nicht geladen werden.', details: error.message });
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const server = createServer({
    hosts: process.env.YAHOO_BASE_URL ? [process.env.YAHOO_BASE_URL] : undefined,
    cacheTtlMs: Number(process.env.CACHE_TTL_MS || 60000),
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`DAX-Dashboard läuft auf http://127.0.0.1:${port}`);
  });
}

module.exports = { createServer, createQuoteService, mapQuote, CONSTITUENTS, INDEX };
