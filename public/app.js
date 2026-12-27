const state = {
  quotes: [],
  errors: [],
  filter: '',
  sort: 'name',
  loading: false,
};

const elements = {
  grid: document.getElementById('grid'),
  summary: document.getElementById('summary'),
  status: document.getElementById('status'),
  error: document.getElementById('error'),
  errorText: document.getElementById('error-text'),
  search: document.getElementById('search'),
  sort: document.getElementById('sort'),
  refresh: document.getElementById('refresh'),
  retry: document.getElementById('retry'),
  autoRefresh: document.getElementById('auto-refresh'),
  autoRefreshLabel: document.getElementById('auto-refresh-label'),
  indexQuote: document.getElementById('index-quote'),
};

const dataMode = document.querySelector('meta[name="dax-data-mode"]')?.content || 'api';
const quotesUrl = dataMode === 'static' ? './quotes.json' : './api/quotes';

const priceFormat = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const numberFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });

function formatPrice(value) {
  return value === null || value === undefined ? '–' : priceFormat.format(value);
}

function formatNumber(value) {
  return value === null || value === undefined ? '–' : numberFormat.format(value);
}

function formatPercent(value) {
  if (value === null || value === undefined) return '–';
  const sign = value > 0 ? '+' : '';
  return `${sign}${numberFormat.format(value)} %`;
}

function formatSigned(value) {
  if (value === null || value === undefined) return '–';
  const sign = value > 0 ? '+' : '';
  return `${sign}${priceFormat.format(value)}`;
}

function formatVolume(value) {
  if (value === null || value === undefined) return '–';
  if (value >= 1e9) return `${numberFormat.format(value / 1e9)} Mrd.`;
  if (value >= 1e6) return `${numberFormat.format(value / 1e6)} Mio.`;
  if (value >= 1e3) return `${numberFormat.format(value / 1e3)} Tsd.`;
  return numberFormat.format(value);
}

function formatTime(isoString) {
  if (!isoString) return '–';
  return new Intl.DateTimeFormat('de-DE', {
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(new Date(isoString));
}

function trendClass(value) {
  if (value === null || value === undefined || value === 0) return 'flat';
  return value > 0 ? 'up' : 'down';
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function sparkline(history, trend, historyError = null) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'sparkline');
  svg.setAttribute('viewBox', '0 0 100 40');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Kursverlauf des letzten Handelstags in 5-Minuten-Intervallen');

  if (!Array.isArray(history) || history.length < 2) {
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', '2');
    text.setAttribute('y', '22');
    text.setAttribute('fill', '#93a1b8');
    text.setAttribute('font-size', '6');
    text.textContent = historyError ? 'Tagesverlauf derzeit nicht verfügbar' : 'Keine Verlaufsdaten';
    svg.appendChild(text);
    return svg;
  }

  const min = Math.min(...history);
  const max = Math.max(...history);
  const span = max - min || 1;
  const points = history.map((value, index) => {
    const x = (index / (history.length - 1)) * 100;
    const y = 38 - ((value - min) / span) * 36;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });

  const color = trend === 'up' ? '#22c07a' : trend === 'down' ? '#ef5b6b' : '#93a1b8';
  const area = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
  area.setAttribute('points', `0,40 ${points.join(' ')} 100,40`);
  area.setAttribute('fill', color);
  area.setAttribute('opacity', '0.12');
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  line.setAttribute('points', points.join(' '));
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', color);
  line.setAttribute('stroke-width', '1.4');
  line.setAttribute('vector-effect', 'non-scaling-stroke');
  svg.append(area, line);
  return svg;
}

function detailRow(label, value) {
  const row = element('div');
  row.append(element('dt', null, label), element('dd', null, value));
  return row;
}

function buildCard(quote) {
  const card = element('article', 'card');
  const trend = trendClass(quote.changePercent);

  const head = element('div', 'card-head');
  const titleBox = element('div');
  titleBox.append(
    element('h2', 'card-name', quote.name),
    element('div', 'card-meta', [quote.sector, quote.hq].filter(Boolean).join(' · ') || 'DAX-Unternehmen'),
  );
  head.append(titleBox, element('span', 'card-symbol', quote.symbol));

  const priceRow = element('div', 'price-row');
  priceRow.append(
    element('span', 'price', formatPrice(quote.price)),
    element('span', `change ${trend}`, `${formatSigned(quote.change)} (${formatPercent(quote.changePercent)})`),
  );

  const details = element('dl', 'details');
  details.append(
    detailRow('Vortagesschluss', formatPrice(quote.previousClose)),
    detailRow('Eröffnung', formatPrice(quote.open)),
    detailRow('Tageshoch', formatPrice(quote.dayHigh)),
    detailRow('Tagestief', formatPrice(quote.dayLow)),
    detailRow('52W-Hoch', formatPrice(quote.fiftyTwoWeekHigh)),
    detailRow('52W-Tief', formatPrice(quote.fiftyTwoWeekLow)),
    detailRow('Volumen', formatVolume(quote.volume)),
    detailRow('Indexgewicht', quote.weight === null ? '–' : `${formatNumber(quote.weight)} %`),
    detailRow('Im DAX seit', quote.since || '–'),
    detailRow('Kurszeit', quote.marketTime ? formatTime(quote.marketTime) : '–'),
  );

  const chartLabel = quote.historyPeriod === '1d'
    ? 'Tagesverlauf · letzter Handelstag · 5-Minuten-Schlusskurse'
    : 'Kursverlauf';
  const chart = element('div', 'chart');
  chart.append(
    element('div', 'chart-label', chartLabel),
    sparkline(quote.history, trend, quote.historyError),
  );

  const link = element('a', 'card-link', 'Auf Yahoo Finance öffnen ↗');
  link.href = `https://finance.yahoo.com/quote/${encodeURIComponent(quote.yahoo)}/`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';

  card.append(head, priceRow, chart, details, link);
  return card;
}

function buildErrorCard(error) {
  const card = element('article', 'card card-error');
  const head = element('div', 'card-head');
  const titleBox = element('div');
  titleBox.append(
    element('h2', 'card-name', error.name || error.symbol),
    element('div', 'card-meta', 'Kursdaten derzeit nicht verfügbar'),
  );
  head.append(titleBox, element('span', 'card-symbol', error.symbol));
  card.append(head, element('p', null, `Fehler: ${error.error}`));
  return card;
}

function renderIndex(index, indexError) {
  elements.indexQuote.replaceChildren();
  elements.indexQuote.append(element('span', 'index-label', 'DAX'));
  if (!index) {
    elements.indexQuote.append(element('span', 'index-value', '–'));
    if (indexError) elements.indexQuote.append(element('span', 'index-change down', 'nicht verfügbar'));
    return;
  }
  const trend = trendClass(index.changePercent);
  elements.indexQuote.append(
    element('span', 'index-value', formatPrice(index.price)),
    element('span', `index-change ${trend}`, `${formatSigned(index.change)} (${formatPercent(index.changePercent)})`),
  );
}

function renderSummary(quotes) {
  elements.summary.replaceChildren();
  if (!quotes.length) return;

  const gainers = quotes.filter((q) => (q.changePercent ?? 0) > 0);
  const losers = quotes.filter((q) => (q.changePercent ?? 0) < 0);
  const unchanged = quotes.length - gainers.length - losers.length;
  const ranked = [...quotes].filter((q) => q.changePercent !== null)
    .sort((a, b) => b.changePercent - a.changePercent);

  const chips = [
    ['Gewinner', gainers.length, 'up'],
    ['Verlierer', losers.length, 'down'],
    ['Unverändert', unchanged, ''],
  ];
  for (const [label, value, className] of chips) {
    const chip = element('span', 'chip');
    chip.append(document.createTextNode(`${label}: `), element('strong', className, String(value)));
    elements.summary.appendChild(chip);
  }
  if (ranked.length) {
    const best = ranked[0];
    const worst = ranked[ranked.length - 1];
    for (const [label, quote] of [['Spitzenreiter', best], ['Schlusslicht', worst]]) {
      const chip = element('span', 'chip');
      chip.append(
        document.createTextNode(`${label}: `),
        element('strong', null, quote.name),
        document.createTextNode(` (${formatPercent(quote.changePercent)})`),
      );
      elements.summary.appendChild(chip);
    }
  }
}

function visibleQuotes() {
  const term = state.filter.trim().toLowerCase();
  const filtered = state.quotes.filter((quote) => {
    if (!term) return true;
    return [quote.name, quote.longName, quote.symbol, quote.sector]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(term));
  });

  const sorters = {
    name: (a, b) => a.name.localeCompare(b.name, 'de'),
    changeDesc: (a, b) => (b.changePercent ?? -Infinity) - (a.changePercent ?? -Infinity),
    changeAsc: (a, b) => (a.changePercent ?? Infinity) - (b.changePercent ?? Infinity),
    priceDesc: (a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity),
    weightDesc: (a, b) => (b.weight ?? 0) - (a.weight ?? 0),
  };
  return filtered.sort(sorters[state.sort] || sorters.name);
}

function render() {
  renderSummary(state.quotes);
  elements.grid.replaceChildren();
  const quotes = visibleQuotes();
  for (const quote of quotes) elements.grid.appendChild(buildCard(quote));
  for (const error of state.errors) {
    if (!state.filter || error.name.toLowerCase().includes(state.filter.trim().toLowerCase())) {
      elements.grid.appendChild(buildErrorCard(error));
    }
  }
  if (!quotes.length && !state.errors.length) {
    elements.grid.appendChild(element('p', 'status', 'Keine Unternehmen gefunden.'));
  }
}

function showError(message) {
  elements.errorText.textContent = message;
  elements.error.hidden = false;
}

function clearError() {
  elements.error.hidden = true;
}

async function loadQuotes() {
  if (state.loading) return;
  state.loading = true;
  elements.refresh.disabled = true;
  elements.status.textContent = 'Kurse werden geladen …';

  try {
    const response = await fetch(quotesUrl, { cache: 'no-store' });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`);

    state.quotes = payload.quotes || [];
    state.errors = payload.errors || [];
    renderIndex(payload.index, payload.indexError);
    render();
    clearError();

    const parts = [`Stand: ${formatTime(payload.updatedAt)}`];
    if (dataMode === 'static') parts.push('statischer GitHub-Pages-Datenstand');
    if (payload.stale) parts.push('Warnung: letzte erfolgreich geladene Daten (Cache), Aktualisierung fehlgeschlagen');
    if (state.errors.length) parts.push(`${state.errors.length} Werte konnten nicht geladen werden`);
    const historyErrorCount = state.quotes.filter((quote) => quote.historyError).length;
    if (historyErrorCount) parts.push(`${historyErrorCount} Tagesverläufe konnten nicht geladen werden`);
    elements.status.textContent = parts.join(' · ');
    if (payload.stale || (state.errors.length && !state.quotes.length)) {
      showError('Die Kursdaten konnten nicht vollständig aktualisiert werden.');
    }
  } catch (error) {
    elements.status.textContent = '';
    showError(`Kurse konnten nicht geladen werden: ${error.message}`);
    if (!state.quotes.length) {
      elements.grid.replaceChildren();
      for (let i = 0; i < 8; i += 1) elements.grid.appendChild(element('div', 'skeleton'));
    }
  } finally {
    state.loading = false;
    elements.refresh.disabled = false;
  }
}

if (dataMode === 'static') {
  elements.autoRefreshLabel.textContent = 'Anzeige alle 60 s neu laden';
  elements.refresh.textContent = 'Datenstand neu laden';
}

elements.search.addEventListener('input', (event) => {
  state.filter = event.target.value;
  render();
});
elements.sort.addEventListener('change', (event) => {
  state.sort = event.target.value;
  render();
});
elements.refresh.addEventListener('click', loadQuotes);
elements.retry.addEventListener('click', loadQuotes);

setInterval(() => {
  if (elements.autoRefresh.checked && !document.hidden) loadQuotes();
}, 60000);

loadQuotes();
