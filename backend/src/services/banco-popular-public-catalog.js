import {load} from 'cheerio';
import {AppError} from './app-error.js';
import {
  cleanCatalogText,
  convertCatalogImage,
  normalizeCatalogText,
  parseCatalogAmount,
  parseDataImage,
  toCatalogCsv,
  mapWithConcurrency,
} from './public-catalog-utils.js';

export const BANCO_POPULAR_BASE_URL = 'https://srv.bancopopular.fi.cr/Wb_BA_SharepointU';
const SOURCE_ORIGIN = 'https://srv.bancopopular.fi.cr';
const CACHE_MS = 12 * 60 * 1000;
const MAX_HTML_BYTES = 3 * 1024 * 1024;
const MAX_SELECTED = 30;
const MAX_PAGES_PER_CATEGORY = 2;
const MAX_ITEMS = 180;
const MAX_DETAIL_BYTES = 2 * 1024 * 1024;
const CATEGORIES = [
  {code: '1', typeLabel: 'Finca', category: 'property'},
  {code: '2', typeLabel: 'Casa', category: 'property'},
  {code: '3', typeLabel: 'Local comercial', category: 'property'},
  {code: '4', typeLabel: 'Lote', category: 'property'},
  {code: '5', typeLabel: 'Vehículo', category: 'vehicle'},
  {code: '6', typeLabel: 'Bodega', category: 'property'},
  {code: '7', typeLabel: 'Apartamento', category: 'property'},
  {code: '9', typeLabel: 'Parqueo', category: 'property'},
];

function listUrl(categoryCode, page = 1) {
  const url = new URL(BANCO_POPULAR_BASE_URL + '/Propiedad/RegresarPantalla');
  url.searchParams.set('codCategoria', categoryCode);
  url.searchParams.set('codProvincia', '0');
  url.searchParams.set('page', String(page));
  return url.href;
}

function previewImagePath(itemId) {
  return '/api/v1/imports/public-catalogs/banco-popular/images/' + encodeURIComponent(itemId);
}

function parseDiscount(value) {
  const match = String(value ?? '').match(/(\d{1,3}(?:[.,]\d{1,2})?)\s*%/);
  if (!match) return null;
  const normalized = match[1].replace(',', '.');
  const percent = Number(normalized);
  return Number.isFinite(percent) && percent >= 0 && percent <= 100 ? percent : null;
}

function parsePageCount($) {
  let maximum = 1;
  $('a[href]').each((_, element) => {
    const href = $(element).attr('href') || '';
    const match = href.match(/[?&]page=(\d+)/i);
    if (match) maximum = Math.max(maximum, Number(match[1]));
  });
  return Math.min(maximum, MAX_PAGES_PER_CATEGORY);
}

function parseListPage(html, categoryDefinition, pageUrl, imageBuffers) {
  const $ = load(String(html ?? ''));
  const items = [];
  $('.propiedad').each((_, element) => {
    if (items.length >= MAX_ITEMS) return;
    const card = $(element);
    const anchor = card.find('a[href*="DetallePropiedad"]').first();
    const rawHref = anchor.attr('href');
    if (!rawHref) return;
    let sourceUrl;
    let parsedUrl;
    try {
      parsedUrl = new URL(rawHref, SOURCE_ORIGIN);
      if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'srv.bancopopular.fi.cr'
        || !parsedUrl.pathname.startsWith('/Wb_BA_SharepointU/Propiedad/DetallePropiedad')) return;
      sourceUrl = parsedUrl.href;
    } catch { return; }

    const assetId = parsedUrl.searchParams.get('codBien');
    if (!assetId || !/^\d{1,8}$/.test(assetId)) return;
    const detailBlock = card.find('.block').first();
    const cardText = cleanCatalogText(detailBlock.text(), 1200);
    const statusLabel = cleanCatalogText(anchor.find('p.expediente').first().text(), 60)
      || cleanCatalogText(card.find('p.expediente').first().text(), 60);
    const code = cleanCatalogText(detailBlock.find('p.expediente').first().text(), 50)
      || cleanCatalogText(anchor.find('p.expediente').first().text(), 50);
    const location = cleanCatalogText(detailBlock.find('p[class*="san-jose"], p[class*="alajuela"], p[class*="cartago"], p[class*="limon"], p[class*="heredia"], p[class*="guanacaste"], p[class*="puntarenas"]').first().text(), 220)
      || cleanCatalogText(detailBlock.find('p').filter((__, paragraph) => $(paragraph).find('.glyphicon-map-marker').length > 0).first().text(), 220);
    const priceQuote = cleanCatalogText(detailBlock.find('p .precio').first().text(), 90);
    const price = parseCatalogAmount(priceQuote);
    const referenceQuote = (() => {
      const text = detailBlock.find('p').first().text();
      return cleanCatalogText(text.match(/Precio\s+Real\s*:\s*[₡¢]?\s*[\d.,]+/i)?.[0], 140);
    })();
    const referencePrice = parseCatalogAmount(referenceQuote);
    const discountPercent = parseDiscount(detailBlock.find('.pull-right').first().text());
    const rawCategoryLabel = cleanCatalogText(detailBlock.find('p.tipo').first().text(), 100);
    const typeLabel = categoryDefinition.typeLabel || rawCategoryLabel.replace(/^todos los bienes$/i, '').trim();
    const availability = normalizeCatalogText(statusLabel);
    const canImport = availability === 'en venta' && price !== null && price > 0;
    const itemId = 'bp:' + assetId + ':' + categoryDefinition.code;
    const imageData = card.find('img').first().attr('src');
    const image = parseDataImage(imageData);
    if (image) imageBuffers.set(itemId, image);
    const summaryParts = [
      statusLabel,
      typeLabel,
      location,
      priceQuote ? 'Precio de venta ' + priceQuote : '',
      discountPercent !== null ? 'Descuento ' + discountPercent + '%' : '',
    ].filter(Boolean);
    const titleParts = [typeLabel, code || ('Bien ' + assetId), location].filter(Boolean);
    items.push({
      itemId,
      code: code || assetId,
      category: categoryDefinition.category,
      typeLabel,
      title: titleParts.join(' · ').slice(0, 180),
      location: location || undefined,
      summary: summaryParts.join(' · ').slice(0, 1000) || cardText,
      description: '',
      price: price === null ? null : Math.round(price),
      referencePrice,
      referencePriceQuote: referenceQuote,
      priceQuote,
      discountPercent,
      statusLabel: statusLabel || 'Estado no informado',
      canImport,
      unavailableReason: availability !== 'en venta'
        ? 'El Banco Popular no marca esta ficha como “En Venta”.'
        : price === null || price <= 0
          ? 'La ficha no publica un precio de venta válido.'
          : undefined,
      sourceUrl,
      listingUrl: pageUrl,
      imageUrls: image ? [previewImagePath(itemId)] : [],
      _image: image,
    });
  });
  return {items, pageCount: parsePageCount($)};
}

function redactVehicleIdentifiers(value) {
  return cleanCatalogText(value, 30000)
    .replace(/\b(?:n[uú]mero de serie|serie|chasis|vin)\b(?:\s*(?:,|y|\/)?\s*\b(?:n[uú]mero de serie|serie|chasis|vin)\b)*\s*(?:es|:|n[uú]mero)?\s*[A-HJ-NPR-Z0-9-]{8,25}/giu, '[identificador vehicular omitido]')
    .replace(/\bmotor\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)\s+[A-Z0-9-]{7,}\b/gu, 'motor $1')
    .replace(/\b(?:tel[eé]fono|celular|whatsapp|correo electr[oó]nico)\s*:?\s*[\w.+-]+(?:@[\w.-]+|\+?[\d()\s-]{7,})/giu, '[dato de contacto omitido]');
}

function textAfterDescriptionHeading($) {
  const heading = $('h3').filter((_, element) => normalizeCatalogText($(element).text(), 100) === 'descripcion').first();
  if (!heading.length) return '';
  const headingText = cleanCatalogText(heading.text(), 100);
  let node = heading.parent();
  for (let depth = 0; node.length && depth < 5; depth += 1, node = node.parent()) {
    const text = cleanCatalogText(node.text(), 30000);
    if (text.length > headingText.length + 20) {
      const index = normalizeCatalogText(text).indexOf('descripcion');
      if (index >= 0) {
        const result = text.slice(index + headingText.length).trim();
        if (result.length > 20 && result.length < 30000) return result;
      }
    }
  }
  const body = cleanCatalogText($('body').text(), 30000);
  const index = normalizeCatalogText(body).lastIndexOf('descripcion');
  return index >= 0 ? body.slice(index + headingText.length).trim() : '';
}

function parseLabeledAmount(text, labelPattern) {
  const match = String(text ?? '').match(labelPattern);
  return match ? parseCatalogAmount(match[1]) : null;
}

export function parseBancoPopularDetail(html, item, {extractedAt = new Date().toISOString()} = {}) {
  const $ = load(String(html ?? ''));
  const bodyText = cleanCatalogText($('body').text(), 30000);
  const description = redactVehicleIdentifiers(textAfterDescriptionHeading($));
  const priceQuote = cleanCatalogText(bodyText.match(/Precio\s+Venta\s*:\s*[₡¢]?\s*[\d.,]+/i)?.[0], 140);
  const priceFromDetail = parseLabeledAmount(bodyText, /Precio\s+Venta\s*:\s*[₡¢]?\s*([\d.,]+)/i);
  const referencePriceQuote = cleanCatalogText(bodyText.match(/Precio\s+Real\s*:\s*[₡¢]?\s*[\d.,]+/i)?.[0], 140);
  const referencePrice = parseLabeledAmount(bodyText, /Precio\s+Real\s*:\s*[₡¢]?\s*([\d.,]+)/i);
  const discountPercent = parseDiscount(bodyText.match(/Descuento\s*:\s*[\d.,]+\s*%/i)?.[0]);
  const locationMatch = bodyText.match(/Localizaci[oó]n:\s*(.*?)\s+Provincia:/i);
  const location = cleanCatalogText(locationMatch?.[1], 300) || item.location;
  const conditionMatch = item.category === 'vehicle'
    ? description.match(/\b(?:se encuentra|est[aá]) en estado (muy bueno|bueno|regular|malo|muy malo)\b/i)
    : null;
  const yearMatch = item.category === 'vehicle' ? description.match(/\baño\s+((?:19|20)\d{2})\b/i) : null;
  const condition = conditionMatch
    ? (/^(?:muy )?bueno$/i.test(conditionMatch[1]) ? 'good' : /^regular$/i.test(conditionMatch[1]) ? 'fair' : 'poor')
    : undefined;
  const informativeValue = priceFromDetail ?? item.price;
  const propertyTypeLabel = item.category === 'property' ? item.typeLabel : undefined;
  return {
    description: description || item.summary,
    informativeValue,
    appraisedValue: undefined,
    discountPercent: discountPercent ?? item.discountPercent,
    ...(propertyTypeLabel ? {propertyTypeLabel} : {}),
    ...(condition ? {condition} : {}),
    ...(yearMatch ? {year: Number(yearMatch[1])} : {}),
    location: location ? {label: location} : undefined,
    ...(referencePrice !== null ? {financialNotes: [{
      status: 'reported',
      label: 'Precio Real indicado por la fuente',
      amount: referencePrice,
      currency: 'CRC',
      quote: referencePriceQuote,
    }]} : {}),
    extractionMethod: 'banco-popular-public-detail-v1',
    sourceEvidence: {
      schemaVersion: 'banco-popular-public-detail-v1',
      sourceUrl: item.sourceUrl,
      sourceRecordId: item.code,
      extractedAt,
      fields: {
        category: {status: 'reported', value: item.category},
        ...(propertyTypeLabel ? {propertyTypeLabel: {status: 'reported', value: propertyTypeLabel}} : {}),
        location: {status: location ? 'reported' : 'not_reported', value: location || null},
        informativeValue: {status: informativeValue !== null && informativeValue !== undefined ? 'reported' : 'not_reported', value: informativeValue ?? null, quote: priceQuote || item.priceQuote || undefined, currency: 'CRC'},
        referencePrice: {status: referencePrice !== null ? 'reported' : 'not_reported', value: referencePrice, quote: referencePriceQuote || undefined, label: 'Precio Real'},
        discountPercent: {status: discountPercent !== null ? 'reported' : item.discountPercent !== null ? 'reported' : 'not_reported', value: discountPercent ?? item.discountPercent ?? null},
        description: {status: description ? 'reported' : 'not_reported', value: description ? true : null, quote: description ? cleanCatalogText(description, 600) : undefined},
        condition: {status: condition ? 'reported' : 'not_reported', value: condition || null, quote: conditionMatch?.[0]},
        year: {status: yearMatch ? 'reported' : 'not_reported', value: yearMatch ? Number(yearMatch[1]) : null, quote: yearMatch?.[0]},
        availability: {status: item.statusLabel ? 'reported' : 'not_reported', value: item.statusLabel || null},
        appraisedValue: {status: 'not_reported', value: null},
      },
      notes: item.category === 'vehicle'
        ? ['Se omitieron identificadores registrales del vehículo y posibles datos de contacto de la descripción importada.']
        : ['Se omitieron posibles datos de contacto de la descripción importada.'],
    },
  };
}

export function createBancoPopularPublicCatalogService({
  fetchImpl = globalThis.fetch,
  clock = () => new Date(),
  cacheMs = CACHE_MS,
} = {}) {
  let cached = null;
  let cacheExpires = 0;
  let running = null;
  const images = new Map();

  async function fetchHtml(url, limit = MAX_HTML_BYTES) {
    let requested;
    try { requested = new URL(url); } catch {
      throw new AppError(422, 'BP_URL_INVALID', 'La dirección del catálogo de Banco Popular no es válida.');
    }
    if (requested.protocol !== 'https:' || requested.hostname !== 'srv.bancopopular.fi.cr'
      || !requested.pathname.startsWith('/Wb_BA_SharepointU/Propiedad/')) {
      throw new AppError(422, 'BP_URL_NOT_ALLOWED', 'La consulta solo permite las fichas públicas de Bienes Adjudicados del Banco Popular.');
    }
    let response;
    try {
      response = await fetchImpl(requested.href, {
        headers: {'user-agent': 'RemateCR-AI/0.1 (consulta de catálogo público)', accept: 'text/html'},
        redirect: 'follow',
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw new AppError(502, 'BP_SOURCE_UNAVAILABLE', 'No se pudo consultar Bienes Adjudicados del Banco Popular.');
    }
    if (!response.ok) throw new AppError(502, 'BP_SOURCE_UNAVAILABLE', 'El Banco Popular no respondió correctamente al consultar sus bienes adjudicados.');
    try {
      const finalUrl = new URL(response.url || requested.href);
      if (finalUrl.protocol !== 'https:' || finalUrl.hostname !== 'srv.bancopopular.fi.cr'
        || !finalUrl.pathname.startsWith('/Wb_BA_SharepointU/Propiedad/')) throw new Error('redirect rejected');
    } catch {
      throw new AppError(502, 'BP_SOURCE_REDIRECTED', 'La consulta del Banco Popular fue redirigida fuera del catálogo oficial.');
    }
    const html = await response.text();
    if (Buffer.byteLength(html) > limit) {
      throw new AppError(502, 'BP_SOURCE_TOO_LARGE', 'La página del Banco Popular supera el límite de lectura configurado.');
    }
    return html;
  }

  async function scan() {
    const scannedAt = clock().toISOString();
    const imageBuffers = new Map();
    const firstPages = await mapWithConcurrency(CATEGORIES, 3, async category => {
      const url = listUrl(category.code, 1);
      try {
        const html = await fetchHtml(url);
        return {category, url, ...parseListPage(html, category, url, imageBuffers)};
      } catch (error) {
        return {category, url, error};
      }
    });
    const successfulFirstPages = firstPages.filter(page => !page.error);
    const warnings = firstPages.filter(page => page.error)
      .map(page => page.category.typeLabel + ': no se pudo consultar esta categoría.');
    if (!successfulFirstPages.length) {
      throw new AppError(502, 'BP_SOURCE_UNAVAILABLE', 'No se pudieron consultar las categorías del catálogo del Banco Popular.');
    }
    const laterPageJobs = [];
    for (const page of successfulFirstPages) {
      const maximum = Math.min(page.pageCount, MAX_PAGES_PER_CATEGORY);
      for (let number = 2; number <= maximum; number += 1) {
        laterPageJobs.push({category: page.category, page: number});
      }
    }
    const laterPages = await mapWithConcurrency(laterPageJobs, 3, async job => {
      const url = listUrl(job.category.code, job.page);
      try {
        const html = await fetchHtml(url);
        return {items: parseListPage(html, job.category, url, imageBuffers).items};
      } catch {
        warnings.push(job.category.typeLabel + ' (página ' + job.page + '): no se pudo consultar esta página.');
        return {items: []};
      }
    });

    const byId = new Map();
    for (const page of successfulFirstPages) {
      for (const item of page.items) if (!byId.has(item.itemId)) byId.set(item.itemId, item);
    }
    for (const page of laterPages) {
      for (const item of page.items) if (!byId.has(item.itemId)) byId.set(item.itemId, item);
    }
    images.clear();
    for (const [itemId, buffer] of imageBuffers) images.set(itemId, {input: buffer, webp: null});
    const items = [...byId.values()].slice(0, MAX_ITEMS).map(({_image, ...item}) => item);
    const importable = items.filter(item => item.canImport);
    return {
      source: 'Banco Popular · Bienes Adjudicados',
      sourceUrl: BANCO_POPULAR_BASE_URL + '/',
      scannedAt,
      notice: 'Se consultan fichas públicas de inmuebles y vehículos por categoría. Solo se importan bienes que la fuente marca “En Venta”; cada selección consulta la ficha original, omite datos de contacto e identificadores vehiculares y queda pendiente de aprobación administrativa.',
      counts: {
        total: items.length,
        property: items.filter(item => item.category === 'property').length,
        vehicle: items.filter(item => item.category === 'vehicle').length,
        importable: importable.length,
        unavailable: items.length - importable.length,
      },
      warnings,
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
        throw new AppError(422, 'BP_SELECTION_EMPTY', 'Seleccioná al menos un bien del Banco Popular.');
      }
      if (ids.length > MAX_SELECTED) {
        throw new AppError(422, 'PUBLIC_CATALOG_SELECTION_LIMIT', 'Podés importar hasta 30 bienes por operación.');
      }
      const byId = new Map(preview.items.map(item => [item.itemId, item]));
      const selected = ids.map(id => byId.get(id)).filter(Boolean);
      if (selected.length !== ids.length) {
        throw new AppError(422, 'BP_SELECTION_NOT_FOUND', 'La selección del Banco Popular venció o contiene fichas que ya no aparecen. Volvé a consultar el catálogo.');
      }
      if (selected.some(item => !item.canImport)) {
        throw new AppError(422, 'BP_ASSET_NOT_FOR_SALE', 'Solo se pueden importar bienes que la fuente marque como En Venta.');
      }
      return {csv: toCatalogCsv(selected), items: selected};
    },
    async fetchItemDetails(items) {
      return mapWithConcurrency(items, 3, async item => {
        const html = await fetchHtml(item.sourceUrl, MAX_DETAIL_BYTES);
        const details = parseBancoPopularDetail(html, item, {extractedAt: clock().toISOString()});
        if (!details.description || details.description === item.summary) {
          throw new AppError(502, 'BP_DETAIL_INCOMPLETE', 'No se pudo leer la descripción de una ficha del Banco Popular; no se importó el lote.');
        }
        return details;
      });
    },
    async previewImage(itemId) {
      const current = images.get(itemId);
      if (!current) return null;
      if (current.webp) return current.webp;
      current.webp = await convertCatalogImage(current.input);
      return current.webp;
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
