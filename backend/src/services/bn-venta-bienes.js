import {load} from 'cheerio';
import sharp from 'sharp';
import {AppError} from './app-error.js';

export const BN_BASE_URL = 'https://ventadebienes.bncr.fi.cr';
const SOURCES = [
  {category: 'property', label: 'Propiedades', url: `${BN_BASE_URL}/propiedades`},
  {category: 'vehicle', label: 'Vehículos y maquinaria', url: `${BN_BASE_URL}/vehiculos-y-maquinaria`},
];
const CACHE_MS = 10 * 60 * 1000;
const MAX_HTML_BYTES = 3 * 1024 * 1024;
const MAX_PAGES_PER_SOURCE = 20;
const MAX_CSV_ROWS = 500;
const MAX_IMAGES_PER_ITEM = 2;
const MAX_IMAGES_PER_IMPORT = 100;
const MAX_IMAGE_DOWNLOAD_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_HOSTS = new Set(['ventadebienes.bncr.fi.cr', '48395929.fs1.hubspotusercontent-na1.net']);

/**
 * Permite extraer y almacenar la foto principal de la tarjeta del BN
 * (background:url(...)) para el catálogo académico local.
 */
export function isAllowedImageUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && ALLOWED_IMAGE_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

function extractImageUrl($card) {
  const style = $card.find('.bnv_col_img').first().attr('style') || '';
  const match = style.match(/background-image\s*:\s*url\(['"]?([^'")]+)['"]?\)|background\s*:\s*url\(['"]?([^'")]+)['"]?\)/i);
  const raw = match?.[1] || match?.[2];
  if (!raw) return null;
  try {
    const url = new URL(raw.trim(), BN_BASE_URL).href;
    return isAllowedImageUrl(url) ? url : null;
  } catch {
    return null;
  }
}

function cleanText(value, maxLength = 700) {
  return String(value ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function normalizeWords(value) {
  return cleanText(value, 240)
    .toLocaleLowerCase('es-CR')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function titleCase(value) {
  return cleanText(value, 240)
    .toLocaleLowerCase('es-CR')
    .replace(/(^|[\s-])(\p{L})/gu, (_, separator, letter) => separator + letter.toLocaleUpperCase('es-CR'));
}

function removeListingCode(title) {
  return cleanText(String(title ?? '')
    .replace(/\s*\(?\b(?:VB\d{1,6}|\d{3,6}-\d{1,2})\b\)?/giu, ' ')
    .replace(/\s+/g, ' '), 180);
}

function buildNaturalPropertyTitle(rawTitle, typeLabel, location) {
  const cleanedTitle = removeListingCode(rawTitle);
  if (!location) return cleanedTitle || 'Propiedad sin ubicación';

  const label = typeLabel || 'Propiedad';
  const titleWords = normalizeWords(cleanedTitle);
  const labelWords = normalizeWords(label);
  const locationWords = new Set(normalizeWords(location));
  const startsWithLabel = labelWords.length > 0 && labelWords.every((word, index) => titleWords[index] === word);
  const remainder = startsWithLabel ? titleWords.slice(labelWords.length) : [];
  const isGeneric = startsWithLabel && remainder.every((word) => locationWords.has(word));
  const naturalLabel = label.toLocaleLowerCase('es-CR') === 'inmobiliario' ? 'Propiedad' : label;

  return isGeneric
    ? `${naturalLabel} en ${titleCase(location)}`
    : cleanedTitle || `${naturalLabel} en ${titleCase(location)}`;
}

export function parseColonesAmount(value) {
  const raw = String(value ?? '').replace(/[^\d.,]/g, '');
  if (!raw) return null;
  let amount;
  if (raw.includes(',')) {
    amount = Number(raw.replace(/\./g, '').replace(',', '.'));
  } else if (/^\d{1,3}(\.\d{3})+$/.test(raw)) {
    amount = Number(raw.replace(/\./g, ''));
  } else {
    amount = Number(raw);
  }
  return Number.isFinite(amount) && amount >= 0 && amount <= 2147483647
    ? Math.round(amount * 100) / 100 : null;
}

export function parsePriceColones(value) {
  const amount=parseColonesAmount(value);
  return amount===null?null:Math.round(amount);
}

export function parseBnDetailPage(html) {
  const $=load(String(html??''));
  const descriptionNode=$('.bnv_des_info_inter').first();
  const rawDescription=descriptionNode.html()||'';
  const description=load(rawDescription
    .replace(/<br\s*\/?>/gi,'\n')
    .replace(/<\/(?:p|div|li|h[1-6])\s*>/gi,'\n'))('body').text()
    .replace(/\r/g,'')
    .split('\n').map(line=>line.replace(/[\t ]+/g,' ').trim()).filter(Boolean).join('\n\n')
    .slice(0,30000);
  const folioReference=cleanText($('.bnv_txt_folio_interna').first().text(),120)
    .replace(/^folio real\s*:\s*/i,'').trim();
  return {
    description,
    informativeValue:parseColonesAmount($('.bnv_precio_interna').first().text()),
    appraisedValue:parseColonesAmount($('.bnv_txt_avaluo_inter').first().text()),
    discountPercent:parseDiscount($('.bnv_tag_descuento_inte').first().text()),
    folioReference:folioReference||undefined,
  };
}

function parseDiscount(value) {
  const match = String(value ?? '').match(/(\d{1,3})\s*%/);
  if (!match) return null;
  const percent = Number(match[1]);
  return percent >= 0 && percent <= 100 ? percent : null;
}

function extractCode($card, title, sourceUrl) {
  const labelled = cleanText($card.find('.bnv_txt_col_codigo').first().text(), 64)
    .replace(/^c[oó]digo\s*:\s*/i, '')
    .trim();
  if (labelled) return labelled;
  const inTitle = title.match(/\b((?:VB\d{1,6}|\d{3,6}-\d{1,2}))\b/iu)?.[1];
  if (inTitle) return cleanText(inTitle, 64);
  let slug = '';
  try { slug = decodeURIComponent(new URL(sourceUrl).pathname.split('/').filter(Boolean).at(-1) ?? ''); }
  catch { return ''; }
  const match = slug.match(/(vb\d{1,6}|\d{3,}-[0-9a-z]+(?:\sy\s\d+)?)$/i);
  return match ? match[1].toUpperCase() : slug;
}

function hiddenValue($card, selector) {
  const element = $card.find(selector).first();
  return cleanText(element.attr('data-tipo') || element.text(), 160);
}

function buildSummary({typeLabel, location, discountPercent, statusLabel, brand, year, bedrooms, bathrooms}) {
  const parts = [];
  if (typeLabel) parts.push(typeLabel);
  if (brand) parts.push(brand);
  if (year) parts.push(`Año ${year}`);
  if (location) parts.push(location);
  if (bedrooms) parts.push(`${bedrooms} dormitorios`);
  if (bathrooms) parts.push(`${bathrooms} baños`);
  if (statusLabel) parts.push(statusLabel);
  if (discountPercent !== null && discountPercent !== undefined) parts.push(`${discountPercent}% de descuento`);
  parts.push('Publicación consultada en BN Venta de Bienes');
  return parts.join(' · ').slice(0, 1000);
}

function parseCard($, card, source) {
  const $card = $(card);
  const href = $card.attr('href');
  if (!href) return null;
  let sourceUrl;
  try { sourceUrl = new URL(href, source.url).href; }
  catch { return null; }
  if (!sourceUrl.startsWith(`${source.url}/`)) return null;

  const title = cleanText($card.find('.bnv_titulo_col_in').first().text(), 180);
  if (!title) return null;

  const visibleLocation = cleanText($card.find('.bnv_txt_col_ubi_in').first().text(), 160);
  const hiddenLocation = [hiddenValue($card, '[data-provincia]'), hiddenValue($card, '[data-canton]'), hiddenValue($card, '[data-distrito]')]
    .filter((value, index, values) => value && values.indexOf(value) === index)
    .join(', ');
  const location = visibleLocation || hiddenLocation;

  let price = parsePriceColones($card.find('.bnv_col_precio').first().text());
  if (price === null) {
    const rawPrice = Number(cleanText($card.find('.data-precio').first().text(), 32).replace(/[^\d]/g, ''));
    if (Number.isFinite(rawPrice) && rawPrice > 0) {
      price = Math.round(source.category === 'property' ? rawPrice / 100 : rawPrice);
    }
  }

  const typeLabel = cleanText($card.find('.bnv_tag_tipo').first().text(), 80)
    || cleanText($card.find('[data-tipo]').first().attr('data-tipo') || $card.find('[data-tipo]').first().text(), 80);
  const brand = cleanText($card.find('.data-marca').first().text(), 80);
  const yearRaw = cleanText($card.find('.bnv_txt_col_anio').first().text(), 32)
    || cleanText($card.find('.data-anio').first().attr('data-anio') || $card.find('.data-anio').first().text(), 32);
  const year = Number(yearRaw.match(/\d{4}/)?.[0]);
  const bedrooms = cleanText($card.find('[data-habitacion]').first().attr('data-habitacion'), 8);
  const bathrooms = cleanText($card.find('[data-banios]').first().attr('data-banios'), 8);
  const estado = cleanText($card.find('.data-estado').first().text(), 40).toLowerCase();
  const statusLabel = estado === 'venta-directa' ? 'Venta directa' : estado === 'subasta' ? 'Subasta' : '';
  const discountPercent = parseDiscount($card.find('.bnv_tag_descuento').first().text());

  const item = {
    code: extractCode($card, title, sourceUrl),
    title: source.category === 'property' ? buildNaturalPropertyTitle(title, typeLabel, location) : removeListingCode(title),
    category: source.category,
    typeLabel: typeLabel || (source.category === 'vehicle' ? 'Vehículo' : ''),
    brand: brand || undefined,
    year: Number.isFinite(year) && year > 0 ? year : undefined,
    location: location || undefined,
    price,
    discountPercent,
    sourceUrl,
    imageUrls: (() => {
      const url = extractImageUrl($card);
      return url ? [url] : [];
    })(),
  };
  item.summary = buildSummary({
    typeLabel: item.typeLabel === 'Vehículo' ? undefined : item.typeLabel,
    location: item.location,
    discountPercent,
    statusLabel,
    brand: item.brand,
    year: item.year,
    bedrooms: source.category === 'property' ? bedrooms : '',
    bathrooms: source.category === 'property' ? bathrooms : '',
  });
  item.canImport = price !== null;
  return item;
}

export function parseBnListing(html, source) {
  const $ = load(String(html ?? ''));
  const grouped = $('[data-jplist-group] a.bnv_col_ventas');
  const cards = grouped.length ? grouped : $('a.bnv_col_ventas');
  const items = [];
  cards.each((_, card) => {
    const item = parseCard($, card, source);
    if (item) items.push(item);
  });
  const pageLinks = new Set();
  $('a[href]').each((_, anchor) => {
    const href = $(anchor).attr('href');
    if (!href) return;
    try {
      const resolved = new URL(href, source.url);
      if (new RegExp(`^${source.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/page/\\d+$`).test(resolved.href)) pageLinks.add(resolved.href);
    } catch { /* href inválido en la página pública */ }
  });
  return {items, pageLinks: [...pageLinks].sort()};
}

function csvEscape(value) {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(items) {
  const lines = ['title,category,summary,price,sourceUrl'];
  for (const item of items) {
    lines.push([item.title, item.category, item.summary, String(item.price), item.sourceUrl].map(csvEscape).join(','));
  }
  return `${lines.join('\n')}\n`;
}

async function convertImageToWebp(buffer) {
  const qualities = [78, 65, 50, 38, 28];
  let result = null;
  for (const quality of qualities) {
    result = await sharp(buffer).rotate().resize({width: 1280, withoutEnlargement: true})
      .webp({quality}).toBuffer();
    if (result.length <= 1_200_000) return result;
  }
  return result;
}

async function downloadImageBuffer(url, fetchImpl) {
  if (!isAllowedImageUrl(url)) return null;
  let response;
  try {
    response = await fetchImpl(url, {
      headers: {'user-agent': 'RemateCR-AI/0.1 (catálogo académico de importación)', accept: 'image/*'},
      redirect: 'follow',
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return null;
  }
  if (!response.ok) return null;
  const contentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) return null;
  const declared = Number(response.headers.get('content-length') || 0);
  if (declared > MAX_IMAGE_DOWNLOAD_BYTES) return null;
  const buffer = Buffer.from(await response.arrayBuffer());
  return buffer.length > MAX_IMAGE_DOWNLOAD_BYTES ? null : buffer;
}

export function createBnVentaBienesService({fetchImpl = globalThis.fetch, clock = () => new Date(), cacheMs = CACHE_MS, delayMs = 1000, sleepImpl, convertImageImpl = convertImageToWebp} = {}) {
  const sleep = sleepImpl ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  let cached = null;
  let cacheExpires = 0;
  let running = null;
  let requestsMade = 0;

  async function fetchPage(url) {
    if (requestsMade > 0 && delayMs > 0) await sleep(delayMs);
    requestsMade += 1;
    let response;
    try {
      response = await fetchImpl(url, {
        headers: {'user-agent': 'RemateCR-AI/0.1 (catálogo académico de importación)', accept: 'text/html'},
        redirect: 'follow',
        signal: AbortSignal.timeout(25_000),
      });
    } catch {
      throw new AppError(502, 'BN_SOURCE_UNAVAILABLE', 'No se pudo consultar BN Venta de Bienes. Intentá de nuevo más tarde.');
    }
    if (!response.ok) throw new AppError(502, 'BN_SOURCE_UNAVAILABLE', 'BN Venta de Bienes no respondió correctamente.');
    const finalUrl = response.url ? new URL(response.url).href : url;
    if (!finalUrl.startsWith(url.split('/page/')[0])) {
      throw new AppError(502, 'BN_SOURCE_REDIRECTED', 'La consulta del catálogo del BN fue redirigida fuera del listado esperado.');
    }
    const html = await response.text();
    if (Buffer.byteLength(html) > MAX_HTML_BYTES) throw new AppError(502, 'BN_SOURCE_TOO_LARGE', 'La página del BN supera el límite de lectura configurado.');
    return html;
  }

  async function scanSource(source, itemsByUrl, warnings) {
    const pendingPages = [source.url];
    const visited = new Set();
    let pages = 0;
    while (pendingPages.length && pages < MAX_PAGES_PER_SOURCE) {
      const pageUrl = pendingPages.shift();
      if (visited.has(pageUrl)) continue;
      visited.add(pageUrl);
      pages += 1;
      const {items, pageLinks} = parseBnListing(await fetchPage(pageUrl), source);
      for (const item of items) if (!itemsByUrl.has(item.sourceUrl)) itemsByUrl.set(item.sourceUrl, item);
      for (const link of pageLinks) if (!visited.has(link)) pendingPages.push(link);
    }
  }

  async function scan() {
    requestsMade = 0;
    const now = clock();
    const itemsByUrl = new Map();
    const warnings = [];
    let failures = 0;
    for (const source of SOURCES) {
      try {
        await scanSource(source, itemsByUrl, warnings);
      } catch (error) {
        failures += 1;
        warnings.push(`${source.label}: ${error instanceof AppError ? error.code : 'error de consulta'}`);
      }
    }
    if (failures === SOURCES.length) {
      throw new AppError(502, 'BN_SOURCE_UNAVAILABLE', 'No se pudo consultar el catálogo de BN Venta de Bienes.');
    }
    const items = [...itemsByUrl.values()].sort((a, b) =>
      a.category.localeCompare(b.category) || a.title.localeCompare(b.title, 'es-CR'));
    return {
      source: 'BN Venta de Bienes',
      sourceUrl: `${BN_BASE_URL}/propiedades`,
      scannedAt: now.toISOString(),
      notice: 'Consulta académica sin datos de contacto. Al importar se guarda localmente la foto principal de cada bien. Cada bien queda pendiente de revisión antes de publicarse; verificá precio y vigencia en la ficha original.',
      counts: {
        total: items.length,
        property: items.filter((item) => item.category === 'property').length,
        vehicle: items.filter((item) => item.category === 'vehicle').length,
        importable: items.filter((item) => item.canImport).length,
      },
      warnings,
      items,
    };
  }

  const service = {
    preview() {
      if (cached && cacheExpires > clock().getTime()) return Promise.resolve(cached);
      if (running) return running;
      running = scan().then((result) => {
        cached = result;
        cacheExpires = clock().getTime() + cacheMs;
        return result;
      }).finally(() => { running = null; });
      return running;
    },
    async buildCsv(urls) {
      const preview = await service.preview();
      let selected = preview.items.filter((item) => item.canImport);
      if (urls !== undefined) {
        if (!Array.isArray(urls) || urls.length === 0) {
          throw new AppError(422, 'BN_SELECTION_EMPTY', 'Seleccioná al menos un bien para importar.');
        }
        const wanted = new Set(urls);
        selected = selected.filter((item) => wanted.has(item.sourceUrl));
        if (selected.length === 0) {
          throw new AppError(422, 'BN_SELECTION_NOT_FOUND', 'Ninguno de los bienes seleccionados está disponible para importar.');
        }
      }
      if (selected.length > MAX_CSV_ROWS) selected = selected.slice(0, MAX_CSV_ROWS);
      return {csv: toCsv(selected), items: selected};
    },
    async fetchItemDetails(items) {
      const details=[];
      for(const item of items){
        const html=await fetchPage(item.sourceUrl);
        const parsed=parseBnDetailPage(html);
        if(!parsed.description){
          throw new AppError(502,'BN_DETAIL_INCOMPLETE','No se pudo extraer la descripción completa de una ficha BN. No se importó el lote; intentá de nuevo.');
        }
        details.push({...parsed,description:parsed.description||item.summary,
          informativeValue:parsed.informativeValue??item.price});
      }
      return details;
    },
    async downloadItemImages(item) {
      const urls = [...new Set(item.imageUrls || [])].slice(0, MAX_IMAGES_PER_ITEM);
      const buffers = [];
      for (const url of urls) {
        const buffer = await downloadImageBuffer(url, fetchImpl);
        if (!buffer) continue;
        try {
          buffers.push(await convertImageImpl(buffer));
        } catch { /* imagen inválida: se omite sin interrumpir la importación */ }
      }
      return buffers;
    },
    get limits() {
      return {maxImagesPerItem: MAX_IMAGES_PER_ITEM, maxImagesPerImport: MAX_IMAGES_PER_IMPORT};
    },
    async fetchImages(items) {
      const results = [];
      let remaining = MAX_IMAGES_PER_IMPORT;
      for (const item of items) {
        if (remaining <= 0) { results.push([]); continue; }
        const buffers = (await service.downloadItemImages(item)).slice(0, remaining);
        remaining -= buffers.length;
        results.push(buffers);
      }
      return results;
    },
  };
  return service;
}
