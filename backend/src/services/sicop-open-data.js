import { parse } from 'csv-parse/sync';
import yauzl from 'yauzl';
import { AppError } from './app-error.js';

const OPEN_DATA_ROOT = 'https://dlsaobservatorioprod.blob.core.windows.net/fs-synapse-observatorio-produccion/Zip';
const SICOP_SEARCH_URL = 'https://www.sicop.go.cr/app/module/bid/public/tenders';
const OBSERVATORY_URL = 'https://www.observatoriocomprapublica.go.cr/descargas-sicop/';
const MAX_ARCHIVE_BYTES = 65 * 1024 * 1024;
const MAX_CSV_BYTES = 12 * 1024 * 1024;
const MAX_RESULTS = 100;
const CACHE_MS = 30 * 60 * 1000;
const VEHICLE_RE = /\b(veh[ií]culo|veh[ií]culos|automotor(?:es)?|autom[oó]vil(?:es)?|carro(?:s)?|camion(?:es)?|motocicleta(?:s)?|pick.?up|microb[uú]s(?:es)?)\b/i;
const PROPERTY_RE = /\b(inmueble(?:s)?|propiedad(?:es)?|finca(?:s)?|terreno(?:s)?|lote(?:s)?|casa(?:s)?|vivienda(?:s)?|edificio(?:s)?)\b/i;
const OTHER_LOT_RE = /\b(microscopios?|maquinaria|chatarra|equipo(?:s)? de oficina|bienes diversos)\b/i;

function monthKey(date) {
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Costa_Rica', year: 'numeric', month: '2-digit' });
  const parts = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}${parts.month}`;
}

function previousMonth(key) {
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(4, 6));
  const date = new Date(Date.UTC(year, month - 2, 1));
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

async function downloadArchive(fetchImpl, month) {
  const url = `${OPEN_DATA_ROOT}/${month}.zip`;
  let response;
  try {
    response = await fetchImpl(url, { signal: AbortSignal.timeout(25_000), redirect: 'error' });
  } catch {
    throw new AppError(502, 'SICOP_SOURCE_UNAVAILABLE', 'No se pudo consultar el archivo abierto de SICOP. Intentá de nuevo más tarde.');
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new AppError(502, 'SICOP_SOURCE_UNAVAILABLE', 'El archivo abierto de SICOP no respondió correctamente.');

  const declaredLength = Number(response.headers.get('content-length') || 0);
  if (declaredLength > MAX_ARCHIVE_BYTES) {
    throw new AppError(502, 'SICOP_ARCHIVE_TOO_LARGE', 'El archivo mensual de SICOP supera el límite de lectura configurado.');
  }
  if (!response.body) throw new AppError(502, 'SICOP_SOURCE_EMPTY', 'El archivo mensual de SICOP llegó vacío.');
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_ARCHIVE_BYTES) {
        await reader.cancel();
        throw new AppError(502, 'SICOP_ARCHIVE_TOO_LARGE', 'El archivo mensual de SICOP supera el límite de lectura configurado.');
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return { buffer: Buffer.concat(chunks, size), sourceMonth: month, lastModified: response.headers.get('last-modified') };
}

async function readArchiveCsv(buffer, wantedName) {
  const zip = await yauzl.fromBufferPromise(buffer, { lazyEntries: true, validateEntrySizes: true, strictFileNames: true });
  try {
    for await (const entry of zip.eachEntry()) {
      if (entry.fileName !== wantedName) continue;
      if (entry.uncompressedSize > MAX_CSV_BYTES) throw new Error('CSV exceeds safe size.');
      const stream = await zip.openReadStreamPromise(entry);
      const chunks = [];
      let size = 0;
      for await (const chunk of stream) {
        size += chunk.length;
        if (size > MAX_CSV_BYTES) throw new Error('CSV exceeds safe size.');
        chunks.push(chunk);
      }
      return Buffer.concat(chunks, size).toString('utf8');
    }
  } finally {
    zip.close();
  }
  throw new Error(`Required dataset ${wantedName} is missing.`);
}

function parseRows(contents) {
  return parse(contents, {
    bom: true,
    columns: true,
    delimiter: ';',
    skip_empty_lines: true,
    trim: true,
    relax_column_count: false,
    max_record_size: 16_000,
  });
}

function cleanText(value, maxLength = 700) {
  return String(value ?? '').replace(/\u00a0/g, ' ').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function classification(text) {
  const vehicle = VEHICLE_RE.test(text);
  const property = PROPERTY_RE.test(text);
  if ((vehicle || property) && OTHER_LOT_RE.test(text)) return 'mixed';
  if (vehicle && property) return 'mixed';
  if (vehicle) return 'vehicle';
  if (property) return 'property';
  return 'unclassified';
}

function parseSicopDate(value) {
  const raw = String(value ?? '').trim();
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.(\d+))?$/);
  if (!match) return null;
  const milliseconds = (match[3] ?? '').slice(0, 3).padEnd(3, '0');
  const timestamp = Date.parse(`${match[1]}T${match[2]}.${milliseconds}-06:00`);
  return Number.isFinite(timestamp) ? timestamp : null;
}

function openProcedure(record, now) {
  if (cleanText(record.TIPO_PROCEDIMIENTO, 80).toLocaleLowerCase('es-CR') !== 'remate') return false;
  const status = cleanText(record.CARTEL_STAT, 80).toLocaleLowerCase('es-CR');
  if (!['publicado', 'recepción de ofertas', 'en recepción de ofertas'].includes(status)) return false;
  const opening = parseSicopDate(record.FECHAH_APERTURA);
  return opening !== null && opening > now.getTime();
}

function amountValue(value) {
  const normalized = String(value ?? '').replace(/[\s,]/g, '');
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) return null;
  const number = Number(normalized);
  return Number.isSafeInteger(Math.round(number)) ? Math.round(number) : null;
}

function buildCandidates(details, systemRows, now) {
  const descriptions = new Map();
  for (const row of systemRows) {
    const procedure = cleanText(row.NRO_PROCEDIMIENTO, 80);
    const text = cleanText(row.DESC_LINEA, 700);
    if (!procedure || !text) continue;
    const list = descriptions.get(procedure) ?? [];
    if (list.length < 30) list.push(text);
    descriptions.set(procedure, list);
  }

  const results = [];
  for (const record of details) {
    if (!openProcedure(record, now)) continue;
    const procedureNumber = cleanText(record.NRO_PROCEDIMIENTO, 80);
    const title = cleanText(record.CARTEL_NM, 200);
    if (!procedureNumber || !title) continue;
    const lineDescriptions = descriptions.get(procedureNumber) ?? [];
    const category = classification(`${title} ${lineDescriptions.join(' ')}`);
    if (category === 'unclassified') continue;
    const openingAt = new Date(parseSicopDate(record.FECHAH_APERTURA)).toISOString();
    results.push({
      procedureNumber,
      title,
      status: cleanText(record.CARTEL_STAT, 80),
      openingAt,
      category,
      lineDescriptions,
      procedureEstimate: amountValue(record.MONTO_EST),
      sourceUrl: SICOP_SEARCH_URL,
      sourceInstruction: 'Abrí SICOP y buscá el número de procedimiento para revisar el cartel oficial.',
      canCreateListing: false,
      listingBlockers: [
        'El archivo abierto resume el procedimiento; verificá el bien y su precio individual en el cartel.',
        'El archivo no incluye una galería de fotos autorizada ni condición verificada.',
      ],
    });
  }
  results.sort((left, right) => left.openingAt.localeCompare(right.openingAt));
  return results.slice(0, MAX_RESULTS);
}

export function createSicopOpenDataService({ fetchImpl = globalThis.fetch, clock = () => new Date() } = {}) {
  let cached = null;
  let cacheExpires = 0;
  let running = null;

  async function scan() {
    const now = clock();
    const currentMonth = monthKey(now);
    let archive = await downloadArchive(fetchImpl, currentMonth);
    if (!archive) {
      const priorMonth = previousMonth(currentMonth);
      archive = await downloadArchive(fetchImpl, priorMonth);
      if (!archive) throw new AppError(502, 'SICOP_ARCHIVE_NOT_FOUND', 'No hay archivo abierto de SICOP disponible para este mes ni el anterior.');
    }

    let details;
    let systemRows;
    try {
      [details, systemRows] = await Promise.all([
        readArchiveCsv(archive.buffer, 'DetalleCarteles.csv').then(parseRows),
        readArchiveCsv(archive.buffer, 'Sistemas.csv').then(parseRows),
      ]);
    } catch {
      throw new AppError(502, 'SICOP_ARCHIVE_INVALID', 'El archivo de SICOP no tiene la estructura esperada. No se importó ningún dato.');
    }

    const results = buildCandidates(details, systemRows, now);
    return {
      source: 'Datos abiertos del Observatorio de Compra Pública de SICOP',
      sourceUrl: OBSERVATORY_URL,
      sicopSearchUrl: SICOP_SEARCH_URL,
      sourceMonth: archive.sourceMonth,
      sourceUpdatedAt: archive.lastModified,
      scannedAt: now.toISOString(),
      results,
      notice: 'Resultados de consulta para revisión interna. Este escaneo no crea ni publica anuncios y no descarga fotografías.',
    };
  }

  return {
    preview() {
      if (cached && cacheExpires > clock().getTime()) return Promise.resolve(cached);
      if (running) return running;
      running = scan().then((result) => {
        cached = result;
        cacheExpires = clock().getTime() + CACHE_MS;
        return result;
      }).finally(() => { running = null; });
      return running;
    },
  };
}
