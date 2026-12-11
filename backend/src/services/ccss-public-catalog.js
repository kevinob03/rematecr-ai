import {load} from 'cheerio';
import {AppError} from './app-error.js';
import {
  cleanCatalogText,
  convertCatalogImage,
  normalizeCatalogText,
  parseCatalogAmount,
  toCatalogCsv,
  mapWithConcurrency,
} from './public-catalog-utils.js';

export const CCSS_CATALOG_URL = 'https://www.ccss.sa.cr/index.php/assets/propiedades';
const CCSS_ORIGIN = 'https://www.ccss.sa.cr';
const CACHE_MS = 10 * 60 * 1000;
const MAX_HTML_BYTES = 4 * 1024 * 1024;
const MAX_SELECTED = 30;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function itemImagePath(itemId) {
  return '/api/v1/imports/public-catalogs/ccss/images/' + encodeURIComponent(itemId);
}

function mapPropertyType(value) {
  const normalized = normalizeCatalogText(value, 80);
  if (normalized.includes('casa')) return 'house';
  if (normalized.includes('lote') || normalized.includes('terreno')) return 'land';
  if (normalized.includes('apartamento')) return 'apartment';
  if (normalized.includes('finca')) return 'farm';
  return 'other';
}

export function parseCcssCatalog(html, {scannedAt = new Date().toISOString()} = {}) {
  const $ = load(String(html ?? ''));
  const cards = $('.vp-card');
  const imageUrlsById = new Map();
  const items = [];

  cards.each((_, element) => {
    const card = $(element);
    const trigger = card.find('.vp-card-img-trigger').first();
    const onclick = trigger.attr('onclick') || card.find('[onclick]').first().attr('onclick') || '';
    const record = onclick.match(/modal\(\s*(\d+)\s*,\s*['"]id['"]\s*,\s*['"]([^'"]+)['"]/i);
    const recordId = record?.[1];
    const catalogId = record?.[2];
    if (!recordId || !['ivm', 'activos'].includes(String(catalogId).toLowerCase())) return;

    const typeLabel = cleanCatalogText(card.find('.vp-card-badge-tipo').first().text(), 80);
    const location = cleanCatalogText(card.find('.vp-card-location').first().text(), 180);
    const description = cleanCatalogText(card.find('.vp-card-description').first().text(), 30000);
    const priceQuote = cleanCatalogText(card.find('.vp-card-price').first().text(), 100);
    const price = parseCatalogAmount(priceQuote);
    const notice = cleanCatalogText(card.find('.vp-card-cartel').first().text(), 220);
    const normalizedNotice = normalizeCatalogText(notice);
    const stateBadge = card.find('.vp-card-badge-estado').first();
    const hasVisibleSaleBadge = Boolean(stateBadge.length)
      && !String(stateBadge.attr('class') || '').split(/\s+/).includes('d-none')
      && normalizeCatalogText(stateBadge.text()).includes('en venta');
    const upcoming = normalizedNotice.includes('proximamente')
      || normalizedNotice.includes('proceso de publicacion')
      || normalizedNotice.includes('aun no esta disponible');
    const statusLabel = upcoming ? 'Próximamente en venta'
      : hasVisibleSaleBadge ? 'En venta'
        : 'Estado no confirmado';
    const canImport = hasVisibleSaleBadge && !upcoming && price !== null && price > 0;
    const itemId = 'ccss:' + String(catalogId).toLowerCase() + ':' + recordId;
    const imageSrc = card.find('img.vp-card-img').first().attr('src');
    let imageUrl = null;
    if (imageSrc) {
      try {
        const url = new URL(imageSrc, CCSS_CATALOG_URL);
        if (url.protocol === 'https:' && url.hostname === 'www.ccss.sa.cr'
          && url.pathname.startsWith('/index.php/arc/propiedades/')) {
          imageUrl = url.href;
          imageUrlsById.set(itemId, imageUrl);
        }
      } catch { /* omite una imagen con URL no válida */ }
    }

    const titleParts = [typeLabel || 'Propiedad', location, 'CCSS ' + String(catalogId).toUpperCase() + ' ' + recordId].filter(Boolean);
    const summaryParts = [typeLabel, location, statusLabel, priceQuote].filter(Boolean);
    if (description) summaryParts.push(description);
    const sourceUrl = CCSS_CATALOG_URL + '#catalogo-propiedades';
    items.push({
      itemId,
      code: recordId,
      catalogId: String(catalogId).toLowerCase(),
      title: titleParts.join(' · ').slice(0, 180),
      category: 'property',
      typeLabel: typeLabel || undefined,
      propertyType: mapPropertyType(typeLabel),
      location: location || undefined,
      description,
      summary: summaryParts.join(' · ').slice(0, 1000),
      price: price === null ? null : Math.round(price),
      discountPercent: null,
      statusLabel,
      canImport,
      unavailableReason: upcoming
        ? 'La CCSS indica que la propiedad está próximamente en venta; se puede revisar, pero no importarla como disponible.'
        : !hasVisibleSaleBadge
          ? 'La ficha no confirma que la propiedad esté actualmente en venta.'
          : price === null || price <= 0
            ? 'La ficha no publica un precio base válido.'
            : undefined,
      sourceUrl,
      sourceRecordUrl: sourceUrl,
      imageUrls: imageUrl ? [itemImagePath(itemId)] : [],
      _imageUrl: imageUrl,
      _notice: notice,
      _priceQuote: priceQuote,
      _scannedAt: scannedAt,
    });
  });

  return {items, imageUrlsById, cardsFound: cards.length};
}

export function createCcssPublicCatalogService({
  fetchImpl = globalThis.fetch,
  clock = () => new Date(),
  cacheMs = CACHE_MS,
} = {}) {
  let cached = null;
  let cacheExpires = 0;
  let running = null;
  const images = new Map();

  async function fetchHtml(url) {
    if (url !== CCSS_CATALOG_URL) {
      throw new AppError(422, 'CCSS_URL_NOT_ALLOWED', 'La consulta solo permite la ficha pública del catálogo de la CCSS.');
    }
    let response;
    try {
      response = await fetchImpl(url, {
        headers: {'user-agent': 'RemateCR-AI/0.1 (consulta de catálogo público)', accept: 'text/html'},
        redirect: 'follow',
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw new AppError(502, 'CCSS_SOURCE_UNAVAILABLE', 'No se pudo consultar el catálogo público de la CCSS.');
    }
    if (!response.ok) throw new AppError(502, 'CCSS_SOURCE_UNAVAILABLE', 'La CCSS no respondió correctamente al consultar su catálogo.');
    try {
      const finalUrl = new URL(response.url || url);
      if (finalUrl.protocol !== 'https:' || finalUrl.hostname !== 'www.ccss.sa.cr') {
        throw new Error('CCSS redirect host rejected');
      }
    } catch {
      throw new AppError(502, 'CCSS_SOURCE_REDIRECTED', 'La consulta de la CCSS fue redirigida fuera del sitio oficial.');
    }
    const html = await response.text();
    if (Buffer.byteLength(html) > MAX_HTML_BYTES) {
      throw new AppError(502, 'CCSS_SOURCE_TOO_LARGE', 'La página de la CCSS supera el límite de lectura configurado.');
    }
    return html;
  }

  async function fetchImage(url) {
    let parsed;
    try { parsed = new URL(url); } catch { return null; }
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'www.ccss.sa.cr'
      || !parsed.pathname.startsWith('/index.php/arc/propiedades/')) return null;
    let response;
    try {
      response = await fetchImpl(parsed.href, {
        headers: {'user-agent': 'RemateCR-AI/0.1 (consulta de catálogo público)', accept: 'image/jpeg,image/png,image/webp'},
        redirect: 'follow',
        signal: AbortSignal.timeout(10_000),
      });
    } catch { return null; }
    if (!response.ok) return null;
    try {
      const finalUrl = new URL(response.url || parsed.href);
      if (finalUrl.protocol !== 'https:' || finalUrl.hostname !== 'www.ccss.sa.cr') return null;
    } catch { return null; }
    const contentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) return null;
    const declaredLength = Number(response.headers.get('content-length') || 0);
    if (declaredLength > MAX_IMAGE_BYTES) return null;
    const input = Buffer.from(await response.arrayBuffer());
    if (!input.length || input.length > MAX_IMAGE_BYTES) return null;
    return convertCatalogImage(input);
  }

  async function scan() {
    const scannedAt = clock().toISOString();
    const html = await fetchHtml(CCSS_CATALOG_URL);
    const parsed = parseCcssCatalog(html, {scannedAt});
    if (parsed.cardsFound === 0) {
      throw new AppError(502, 'CCSS_SOURCE_FORMAT_CHANGED', 'No pudimos identificar las fichas públicas de la CCSS.');
    }
    images.clear();
    for (const [itemId, url] of parsed.imageUrlsById) images.set(itemId, {url, buffer: null});
    const items = parsed.items.map(({_imageUrl, _notice, _priceQuote, _scannedAt, ...item}) => item);
    return {
      source: 'CCSS · Catálogo de propiedades',
      sourceUrl: CCSS_CATALOG_URL,
      scannedAt,
      notice: 'Se consultan únicamente datos que la CCSS publica en su catálogo. Los bienes con estado “Próximamente en venta” o sin confirmación de venta se muestran para consulta, pero no se importan al catálogo publicado.',
      counts: {
        total: items.length,
        property: items.length,
        vehicle: 0,
        importable: items.filter(item => item.canImport).length,
        upcoming: items.filter(item => item.statusLabel === 'Próximamente en venta').length,
      },
      warnings: [],
      items,
    };
  }

  const service = {
    preview() {
      if (cached && cacheExpires > clock().getTime()) return Promise.resolve(cached);
      if (running) return running;
      running = scan().then(result => {
        cached = result;
        cacheExpires = clock().getTime() + cacheMs;
        return result;
      }).finally(() => { running = null; });
      return running;
    },
    async buildCsv(ids) {
      const preview = await service.preview();
      if (!Array.isArray(ids) || ids.length === 0) {
        throw new AppError(422, 'CCSS_SELECTION_EMPTY', 'Seleccioná al menos una propiedad de la CCSS.');
      }
      if (ids.length > MAX_SELECTED) {
        throw new AppError(422, 'PUBLIC_CATALOG_SELECTION_LIMIT', 'Podés importar hasta 30 bienes por operación.');
      }
      const byId = new Map(preview.items.map(item => [item.itemId, item]));
      const selected = ids.map(id => byId.get(id)).filter(Boolean);
      if (selected.length !== ids.length) {
        throw new AppError(422, 'CCSS_SELECTION_NOT_FOUND', 'La selección de la CCSS venció o contiene fichas que ya no aparecen. Volvé a consultar el catálogo.');
      }
      if (selected.some(item => !item.canImport)) {
        throw new AppError(422, 'CCSS_ASSET_NOT_FOR_SALE', 'No se puede importar una propiedad de la CCSS que aún no esté confirmada como En venta.');
      }
      return {csv: toCatalogCsv(selected), items: selected};
    },
    async fetchItemDetails(items) {
      return items.map(item => ({
        description: item.description,
        informativeValue: item.price,
        propertyType: item.propertyType,
        propertyTypeLabel: item.typeLabel,
        location: item.location ? {label: item.location} : undefined,
        extractionMethod: 'ccss-public-card-v1',
        sourceEvidence: {
          schemaVersion: 'ccss-public-card-v1',
          sourceUrl: item.sourceUrl,
          sourceRecordId: item.itemId,
          extractedAt: clock().toISOString(),
          fields: {
            category: {status: 'reported', value: 'property'},
            propertyTypeLabel: {status: item.typeLabel ? 'reported' : 'not_reported', value: item.typeLabel || null},
            location: {status: item.location ? 'reported' : 'not_reported', value: item.location || null},
            informativeValue: {status: item.price ? 'reported' : 'not_reported', value: item.price, quote: item.price ? item.price.toLocaleString('es-CR') : undefined, currency: 'CRC'},
            description: {status: item.description ? 'reported' : 'not_reported', value: item.description ? true : null},
            availability: {status: 'reported', value: item.statusLabel, quote: item.unavailableReason || item.statusLabel},
            appraisedValue: {status: 'not_reported', value: null},
            constructionAreaM2: {status: 'not_reported', value: null},
          },
        },
      }));
    },
    async previewImage(itemId) {
      const current = images.get(itemId);
      if (!current) return null;
      if (current.buffer) return current.buffer;
      current.buffer = await fetchImage(current.url);
      return current.buffer;
    },
    async fetchImages(items) {
      return mapWithConcurrency(items, 3, async item => {
        const image = await service.previewImage(item.itemId);
        return image ? [image] : [];
      });
    },
    get maxSelected() { return MAX_SELECTED; },
  };
  return service;
}
