const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createServer, mapQuote, CONSTITUENTS } = require('../server');

function fixture(ticker, range = '1y') {
  const isIndex = ticker === '^GDAXI';
  const price = isIndex ? 18000 : 100;
  const intraday = range === '1d';
  const closes = intraday
    ? (isIndex ? [17800, 17900, price] : [96, 97, null, price])
    : (isIndex ? [17000, 17600, 17850] : [90, 95, null, price]);
  return {
    chart: {
      error: null,
      result: [{
        meta: {
          currency: 'EUR',
          symbol: ticker,
          exchangeName: 'XETRA',
          fullExchangeName: 'XETRA',
          longName: `Name ${ticker}`,
          regularMarketPrice: price,
          chartPreviousClose: isIndex ? 16000 : 80,
          regularMarketDayHigh: price + 2,
          regularMarketDayLow: price - 3,
          regularMarketVolume: isIndex ? 0 : 1234567,
          fiftyTwoWeekHigh: price + 20,
          fiftyTwoWeekLow: price - 20,
          regularMarketTime: 1700000000,
          range,
          dataGranularity: intraday ? '5m' : '1d',
        },
        indicators: {
          quote: [{ open: intraday ? [price - 4, price - 3, price] : [price - 1, price], close: closes, high: [], low: [] }],
        },
      }],
    },
  };
}

async function startStub(handler) {
  const stub = http.createServer(handler);
  await new Promise((resolve) => stub.listen(0, '127.0.0.1', resolve));
  return { stub, baseUrl: `http://127.0.0.1:${stub.address().port}` };
}

async function startApp(options) {
  const app = createServer(options);
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve));
  return { app, baseUrl: `http://127.0.0.1:${app.address().port}` };
}

function close(server) {
  return new Promise((resolve) => server.close(resolve));
}

test('mapQuote berechnet Veränderung aus dem Vortagesschluss der Tagesreihe', () => {
  const quote = mapQuote(
    { symbol: 'SAP', yahoo: 'SAP.DE', name: 'SAP', sector: 'Software', weight: 11.43, since: '18.09.1995', hq: 'Walldorf' },
    fixture('SAP.DE').chart.result[0],
  );
  assert.equal(quote.price, 100);
  assert.equal(quote.previousClose, 95);
  assert.equal(quote.change, 5);
  assert.ok(Math.abs(quote.changePercent - 5.263157) < 0.001);
  assert.equal(quote.open, 100);
  assert.deepEqual(quote.history, [90, 95, 100]);
  assert.equal(quote.currency, 'EUR');
  assert.equal(quote.weight, 11.43);
  assert.ok(quote.marketTime.startsWith('2023-11-14'));
});

test('mapQuote trennt tägliche Kennzahlen vom Intraday-Graph', () => {
  const company = { symbol: 'RHM', yahoo: 'RHM.DE', name: 'Rheinmetall' };
  const daily = fixture('RHM.DE').chart.result[0];
  const intraday = fixture('RHM.DE', '1d').chart.result[0];
  const quote = mapQuote(company, daily, intraday);

  assert.equal(quote.previousClose, 95);
  assert.equal(quote.open, 100);
  assert.deepEqual(quote.history, [96, 97, 100]);
  assert.equal(quote.historyPeriod, '1d');
  assert.equal(quote.historyInterval, '5m');
  assert.equal(quote.historyError, null);
});

test('mapQuote behält Kennzahlen bei einem Fehler des Intraday-Graphen', () => {
  const quote = mapQuote(
    { symbol: 'RHM', yahoo: 'RHM.DE', name: 'Rheinmetall' },
    fixture('RHM.DE').chart.result[0],
    null,
    'HTTP 429',
  );

  assert.equal(quote.price, 100);
  assert.equal(quote.previousClose, 95);
  assert.deepEqual(quote.history, []);
  assert.equal(quote.historyError, 'HTTP 429');
});

test('mapQuote nutzt meta.previousClose als Fallback ohne Tagesreihe', () => {
  const quote = mapQuote(
    { symbol: 'SAP', yahoo: 'SAP.DE', name: 'SAP' },
    { meta: { regularMarketPrice: 100, previousClose: 98 }, indicators: {} },
  );
  assert.equal(quote.previousClose, 98);
  assert.equal(quote.change, 2);
});

test('mapQuote reduziert lange Verläufe und behält den letzten Kurs', () => {
  const closes = Array.from({ length: 300 }, (_, index) => index + 1);
  const quote = mapQuote(
    { symbol: 'SAP', yahoo: 'SAP.DE', name: 'SAP' },
    { meta: { regularMarketPrice: 300 }, indicators: { quote: [{ close: closes }] } },
  );
  assert.ok(quote.history.length <= 161);
  assert.equal(quote.history[quote.history.length - 1], 300);
  assert.equal(quote.previousClose, 299);
});

test('mapQuote liefert null statt NaN bei fehlenden Kursen', () => {
  const quote = mapQuote({ symbol: 'X', yahoo: 'X.DE', name: 'X' }, { meta: {}, indicators: {} });
  assert.equal(quote.price, null);
  assert.equal(quote.change, null);
  assert.equal(quote.changePercent, null);
  assert.deepEqual(quote.history, []);
});

test('DAX-Liste umfasst 40 Werte mit Yahoo-Kürzel', () => {
  assert.equal(CONSTITUENTS.length, 40);
  for (const company of CONSTITUENTS) {
    assert.equal(company.yahoo, `${company.symbol}.DE`);
  }
});

test('API liefert Index und alle 40 Kurse, statische Dateien werden ausgeliefert', async (t) => {
  const requests = [];
  const { stub, baseUrl } = await startStub((request, response) => {
    const requestUrl = new URL(request.url, 'http://localhost');
    const ticker = decodeURIComponent(requestUrl.pathname.split('/').pop());
    const range = requestUrl.searchParams.get('range') || '1y';
    const interval = requestUrl.searchParams.get('interval') || '1d';
    requests.push({ ticker, range, interval });
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(fixture(ticker, range)));
  });
  const { app, baseUrl: appUrl } = await startApp({ hosts: [baseUrl] });
  t.after(() => Promise.all([close(stub), close(app)]));

  const response = await fetch(`${appUrl}/api/quotes`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.quotes.length, 40);
  assert.deepEqual(payload.errors, []);
  assert.equal(payload.index.price, 18000);
  assert.equal(payload.index.previousClose, 17600);
  assert.equal(payload.index.change, 400);
  assert.equal(payload.index.volume, null);
  assert.deepEqual(payload.index.history, [17800, 17900, 18000]);
  assert.equal(payload.index.historyPeriod, '1d');

  const sap = payload.quotes.find((quote) => quote.symbol === 'SAP');
  assert.equal(sap.yahoo, 'SAP.DE');
  assert.equal(sap.price, 100);
  assert.equal(sap.previousClose, 95);
  assert.equal(sap.change, 5);
  assert.equal(sap.exchange, 'XETRA');
  assert.deepEqual(sap.history, [96, 97, 100]);
  assert.equal(sap.historyPeriod, '1d');
  assert.equal(sap.historyInterval, '5m');
  assert.equal(requests.length, 82);
  assert.ok(requests.some((request) => request.ticker === 'RHM.DE' && request.range === '1y' && request.interval === '1d'));
  assert.ok(requests.some((request) => request.ticker === 'RHM.DE' && request.range === '1d' && request.interval === '5m'));

  const html = await fetch(`${appUrl}/`);
  assert.equal(html.status, 200);
  assert.match(html.headers.get('content-type'), /text\/html/);
  assert.match(await html.text(), /DAX-Dashboard/);

  const js = await fetch(`${appUrl}/app.js`);
  assert.equal(js.status, 200);
  assert.match(js.headers.get('content-type'), /text\/javascript/);
});

test('API behält Kennzahlen, wenn nur der Intraday-Abruf ausfällt', async (t) => {
  const { stub, baseUrl } = await startStub((request, response) => {
    const requestUrl = new URL(request.url, 'http://localhost');
    const ticker = decodeURIComponent(requestUrl.pathname.split('/').pop());
    if (requestUrl.searchParams.get('range') === '1d') {
      response.writeHead(500);
      response.end('Intraday kaputt');
      return;
    }
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(fixture(ticker)));
  });
  const { app, baseUrl: appUrl } = await startApp({ hosts: [baseUrl] });
  t.after(() => Promise.all([close(stub), close(app)]));

  const response = await fetch(`${appUrl}/api/quotes`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.quotes.length, 40);
  assert.deepEqual(payload.errors, []);
  const sap = payload.quotes.find((quote) => quote.symbol === 'SAP');
  assert.equal(sap.price, 100);
  assert.equal(sap.previousClose, 95);
  assert.deepEqual(sap.history, []);
  assert.match(sap.historyError, /HTTP 500/);
});

test('Pfad-Traversal und unbekannte Dateien werden abgelehnt', async (t) => {
  const { app, baseUrl } = await startApp({ service: { getQuotes: async () => ({ quotes: [], errors: [] }) } });
  t.after(() => close(app));

  const traversal = await fetch(`${baseUrl}/%2e%2e%2fserver.js`);
  assert.ok([403, 404].includes(traversal.status));
  assert.equal((await fetch(`${baseUrl}/gibt-es-nicht.js`)).status, 404);
});

test('API meldet 502, wenn die Datenquelle komplett ausfällt', async (t) => {
  const { stub, baseUrl } = await startStub((request, response) => {
    response.writeHead(429);
    response.end('rate limited');
  });
  const { app, baseUrl: appUrl } = await startApp({ hosts: [baseUrl], requestTimeoutMs: 500 });
  t.after(() => Promise.all([close(stub), close(app)]));

  const response = await fetch(`${appUrl}/api/quotes`);
  assert.equal(response.status, 502);
  const payload = await response.json();
  assert.match(payload.error, /nicht geladen/);
  assert.equal(payload.details.length, 5);
});

test('Bei Teilausfall werden Fehler pro Wert gemeldet und Cache als veraltet markiert', async (t) => {
  let failing = false;
  const { stub, baseUrl } = await startStub((request, response) => {
    const ticker = decodeURIComponent(request.url.split('/').pop().split('?')[0]);
    if (failing || ticker === 'SAP.DE') {
      response.writeHead(500);
      response.end('kaputt');
      return;
    }
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(fixture(ticker)));
  });
  const { app, baseUrl: appUrl } = await startApp({ hosts: [baseUrl], cacheTtlMs: 0 });
  t.after(() => Promise.all([close(stub), close(app)]));

  const partial = await (await fetch(`${appUrl}/api/quotes`)).json();
  assert.equal(partial.quotes.length, 39);
  assert.equal(partial.errors.length, 1);
  assert.equal(partial.errors[0].symbol, 'SAP');

  failing = true;
  const stale = await (await fetch(`${appUrl}/api/quotes`)).json();
  assert.equal(stale.stale, true);
  assert.equal(stale.quotes.length, 39);
});
