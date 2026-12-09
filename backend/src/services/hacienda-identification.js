import { AppError } from './app-error.js';

const ENDPOINT = 'https://api.hacienda.go.cr/fe/ae?identificacion=';
const TTL_MS = 60 * 60_000;

export function createHaciendaIdentificationService({ fetchImpl = globalThis.fetch, now = Date.now } = {}) {
  const cache = new Map();
  const inflight = new Map();
  return async (identification) => {
    const digits = String(identification).replace(/\D/g, '');
    if (!/^\d{9,12}$/.test(digits)) throw new AppError(422, 'IDENTIFICATION_INVALID', 'Ingresá una identificación válida de 9 a 12 dígitos.');
    const cached = cache.get(digits);
    if (cached && cached.expires > now()) return cached.value;
    if (inflight.has(digits)) return inflight.get(digits);
    const pending = (async () => {
      let response;
      try { response = await fetchImpl(ENDPOINT + encodeURIComponent(digits), { signal: AbortSignal.timeout(6000), redirect: 'error', headers: { accept: 'application/json' } }); }
      catch { throw new AppError(503, 'IDENTIFICATION_UNAVAILABLE', 'Hacienda no está disponible ahora. Intentá nuevamente más tarde.'); }
      if (response.status === 404) throw new AppError(422, 'IDENTIFICATION_NOT_FOUND', 'Hacienda no encontró esa identificación en el registro de contribuyentes.');
      if (response.status === 429) throw new AppError(503, 'IDENTIFICATION_RATE_LIMITED', 'Hacienda limitó temporalmente las consultas. Intentá nuevamente más tarde.');
      if (!response.ok) throw new AppError(503, 'IDENTIFICATION_UNAVAILABLE', 'No se pudo consultar Hacienda. Intentá nuevamente más tarde.');
      let data;
      try { data = await response.json(); } catch { throw new AppError(503, 'IDENTIFICATION_INVALID_RESPONSE', 'Hacienda devolvió una respuesta que no pudimos verificar.'); }
      if (typeof data?.nombre !== 'string' || !data.nombre.trim() || data.nombre.length > 180) throw new AppError(422, 'IDENTIFICATION_NOT_FOUND', 'Hacienda no devolvió un nombre verificable para esa identificación.');
      const value = { identification: digits, name: data.nombre.trim(), identificationType: String(data.tipoIdentificacion ?? '') };
      cache.set(digits, { value, expires: now() + TTL_MS });
      return value;
    })().finally(() => inflight.delete(digits));
    inflight.set(digits, pending);
    return pending;
  };
}
