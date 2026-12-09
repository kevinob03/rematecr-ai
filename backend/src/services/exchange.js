const endpoint = 'https://api.hacienda.go.cr/indicadores/tc/dolar';
const source = 'Ministerio de Hacienda de Costa Rica · tipo de cambio de venta';
const day = 86_400_000;

export function createExchangeService({ fetchImpl = globalThis.fetch, now = Date.now } = {}) {
  let lastQuote = null;
  let refreshAfter = 0;
  let refreshing = null;
  let lastAttemptFailed = false;

  async function refresh() {
    try {
      const response = await fetchImpl(endpoint, { signal: AbortSignal.timeout(6000), redirect: 'error' });
      if (!response.ok) throw new Error('El proveedor no está disponible');
      const data = await response.json();
      const observation = data?.venta;
      const date = observation?.fecha;
      const rate = observation?.valor;
      const timestamp = Date.parse(date + 'T00:00:00Z');
      if (!Number.isFinite(rate) || rate <= 0 || !Number.isFinite(timestamp) || timestamp > now()
        || new Date(timestamp).toISOString().slice(0,10) !== date) throw new Error('Observación inválida');
      lastQuote = { rate, date };
      lastAttemptFailed = false;
      refreshAfter = now() + 60 * 60_000;
    } catch {
      lastAttemptFailed = true;
      refreshAfter = now() + 60_000;
    }
  }

  return async (amount) => {
    if (now() >= refreshAfter) {
      refreshing ??= refresh().finally(() => { refreshing = null; });
      await refreshing;
    }
    const base = { source, sourceUrl: endpoint, base: 'USD', quote: 'CRC', amountCRC: amount };
    if (!lastQuote) return { ...base, status: 'unavailable', rate: null, date: null, amountUSD: null };
    const old = now() - Date.parse(lastQuote.date + 'T00:00:00Z') >= 7 * day;
    const status = old || lastAttemptFailed ? 'stale' : 'available';
    const amountUSD = status === 'available' ? Math.round(amount / lastQuote.rate * 100) / 100 : null;
    return { ...base, ...lastQuote, status, amountUSD };
  };
}
