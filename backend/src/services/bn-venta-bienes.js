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

function parseLocalizedMeasure(value) {
  const match = String(value ?? '').match(/[+-]?\d[\d.,]*/);
  if (!match) return null;
  const parsed = parseColonesAmount(match[0]);
  return parsed !== null && parsed > 0 ? parsed : null;
}

function fieldEvidence(status, value, quote, extra = {}) {
  return {
    status,
    value: value ?? null,
    ...(quote ? {quote: cleanText(quote, 600)} : {}),
    ...extra,
  };
}

function readPropertyType(typeLabel, title) {
  const raw = cleanText(typeLabel, 100);
  const fromTitle = cleanText(title, 180).match(/^(finca|vivienda|casa|apartamento|lote|terreno|local comercial|bodega)\b/i)?.[1];
  const label = raw && !/^inmobiliario$/i.test(raw) ? raw : (fromTitle || raw);
  if (!label) return {};
  const normalized = normalizeWords(label).join(' ');
  const values = [
    [/^(finca|fincas)$/, 'farm'],
    [/^(vivienda|casa|casas)$/, 'house'],
    [/^(apartamento|apartamentos)$/, 'apartment'],
    [/^(lote|lotes|terreno|terrenos)$/, 'land'],
    [/^(local comercial|comercial|bodega)$/, 'commercial'],
  ];
  return {
    propertyType: values.find(([pattern]) => pattern.test(normalized))?.[1] || 'other',
    propertyTypeLabel: label,
  };
}

function extractDescriptionFindings(description, category) {
  const rules = category === 'property' ? [
    ['easements', /(?:servidumbre|grav[aá]men|afectaci[oó]n)/i, 'Servidumbres o gravámenes mencionados'],
    ['boundary_work', /(?:demarcad[oa] de linderos|levantado de cercas|linderos.{0,80}(?:no est[aá]n bien definidos|no se ubican)|colindantes.{0,80}(?:no est[aá]n bien definidos|no se ubican))/i, 'Linderos o cercas requieren verificación'],
    ['utilities', /(?:no tiene|no cuenta con|carece de).{0,70}(?:servicios p[uú]blicos|agua|electricidad|electricidad|servicio el[eé]ctrico)/i, 'Servicios públicos por verificar o conectar'],
    ['occupancy', /(?:no cuenta con toma de posesi[oó]n|se encuentra ocupad[ao]|desaloj[oa])/i, 'Ocupación o toma de posesión requiere gestión'],
    ['environmental', /(?:descarg\w*.{0,100}(?:l[ií]quid|residual).{0,100}r[ií]o|ductos.{0,140}r[ií]o)/i, 'La ficha informa una situación ambiental que requiere revisión'],
    ['repairs', /(?:mal estado de mantenimiento|requiere.{0,40}(?:reparaci[oó]n|mantenimiento)|trabajo de reparaci[oó]n)/i, 'La descripción señala mantenimiento o reparaciones'],
  ] : [
    ['engine_unverified', /(?:no se pudo|no fue posible|no se logr[oó]) comprobar.{0,100}(?:funcionamiento|motor)|(?:motor).{0,100}(?:no se pudo|no fue posible).{0,70}(?:comprobar|verificar|arrancar)/i, 'No se pudo verificar el funcionamiento del motor'],
    ['mileage_unverified', /(?:no se pudo|no fue posible).{0,180}(?:lectura del kilometraje|leer el kilometraje|kilometraje)/i, 'La ficha indica que no se pudo verificar la lectura del kilometraje'],
    ['inspection_expired', /(?:revisi[oó]n t[eé]cnica|RTV).{0,80}(?:vencid[ao]|pendiente)/i, 'La revisión técnica figura vencida o pendiente'],
    ['repairs', /(?:mal estado|dañad[ao]s?|defectuos[ao]s?|golpes?|rayones?|requiere.{0,40}(?:reparaci[oó]n|mantenimiento))/i, 'La descripción reporta daños o mantenimiento pendiente'],
    ['not_tested', /no se realizaron pruebas.{0,100}(?:mec[aá]nic|el[eé]ctric|electr[oó]nic|ingenier)/i, 'La ficha indica que no se realizaron pruebas técnicas'],
  ];
  const sentences = String(description ?? '').split(/(?<=[.!?])\s+|\n+/).map(sentence => sentence.trim()).filter(Boolean);
  const findings = [];
  for (const [id, pattern, label] of rules) {
    const sentence = sentences.find(part => pattern.test(part));
    if (!sentence) continue;
    findings.push({id, label, quote: cleanText(sentence, 450)});
  }
  return findings;
}

function extractFinancialNotes(description) {
  const rules = [
    ['transfer_stamps', 'Timbres de traspaso', /timbres de traspaso\s*(?::|por concepto de)?\s*(?:₡|¢)\s*([\d.,]*\d)/gi],
    ['mortgage_stamps', 'Timbres de hipoteca', /timbres de hipoteca\s*(?::|por concepto de)?\s*(?:₡|¢)\s*([\d.,]*\d)/gi],
    ['life_insurance', 'Póliza o prima de vida', /(?:p[oó]liza de vida|prima anual)[^.;\n]{0,160}?(?:monto aproximado\s*:?\s*(?:de\s*)?|es de\s*)(?:₡|¢)\s*([\d.,]*\d)/gi],
    ['monthly_payment', 'Cuota mensual aproximada', /cuota aproximada de\s*(?:₡|¢)\s*([\d.,]*\d)[^.;\n]{0,40}(?:por mes|mensual)/gi],
  ];
  const notes = [];
  const source = String(description ?? '');
  for (const [id, label, pattern] of rules) {
    for (const match of source.matchAll(pattern)) {
      const amount = parseColonesAmount(match[1].replace(/[.,]+$/, ''));
      if (amount === null) continue;
      const previousSentence = [...source.slice(0, match.index).matchAll(/[.!?]\s+(?=[A-ZÁÉÍÓÚÑ¿])/g)].at(-1);
      const start = Math.max(source.lastIndexOf('\n', match.index) + 1, previousSentence ? previousSentence.index + previousSentence[0].length : 0);
      const tail = source.slice(match.index + match[0].length);
      const nextSentence = tail.match(/[.!?]\s+(?=[A-ZÁÉÍÓÚÑ¿])/);
      const lineBreak = tail.indexOf('\n');
      const endOffset = [nextSentence ? nextSentence.index + 1 : -1, lineBreak].filter(index => index >= 0).reduce((earliest, index) => Math.min(earliest, index), tail.length);
      const end = match.index + match[0].length + endOffset;
      const quote = cleanText(source.slice(start, end), 600);
      const isMonthly = id === 'monthly_payment';
      const isEstimate = /aproximad[oa]|puede variar|podr[aá] variar/i.test(quote);
      notes.push({
        id: `${id}_${notes.length + 1}`,
        label,
        amount,
        currency: 'CRC',
        frequency: isMonthly ? 'monthly' : id === 'life_insurance' ? 'annual' : 'one_time',
        includedInAcquisitionTotal: false,
        status: isEstimate ? 'approximate' : 'conditional',
        note: 'No se suma al costo total automático: verificar monto, vigencia y si aplica al comprador.',
        quote,
      });
    }
  }
  const unique = new Map(notes.map(note => [`${note.label}:${note.amount}:${note.quote}`, note]));
  return [...unique.values()].slice(0, 12);
}

function extractVehicleCondition(description) {
  const match = String(description ?? '').match(/(?:estado general del veh[ií]culo|estado general del automotor)\s*(?:es|:)?\s*(muy bueno|bueno|regular|malo|deficiente)/i);
  if (!match) return null;
  const value = /^(muy bueno|bueno)$/i.test(match[1]) ? 'good'
    : /^regular$/i.test(match[1]) ? 'fair' : 'needs_repairs';
  return {value, quote: cleanText(match[0], 250)};
}

function readLocation($) {
  const fields = {};
  const container = $('.bnv_ct_dr').first();
  let address;
  for (const [selector, key, pattern] of [
    ['.bnv_txt_ubi_inter', 'address', /direcci[oó]n inmueble\s*:\s*(.+)/i],
    ['.bnv_txt_ubi_inter', 'province', /provincia\s*:\s*(.+)/i],
    ['.bnv_txt_ubi_inter', 'canton', /cant[oó]n\s*:\s*(.+)/i],
    ['.bnv_txt_ubi_inter', 'district', /distrito\s*:\s*(.+)/i],
  ]) {
    const value = container.find(selector).toArray().map(node => cleanText($(node).text(), key === 'address' ? 300 : 120))
      .map(text => text.match(pattern)?.[1]?.trim()).find(Boolean);
    if (value && key === 'address') address = value;
    else if (value) fields[key] = value;
  }
  const label = [address, fields.district, fields.canton, fields.province].filter(Boolean).join(', ');
  return {
    ...(address ? {address} : {}),
    ...fields,
    ...(label ? {label} : {}),
  };
}

export function parseBnDetailPage(html, {category, title = '', typeLabel = '', sourceUrl = '', extractedAt = new Date().toISOString()} = {}) {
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
  const details = {};
  const evidence = {};
  const pageTitle = cleanText($('.bnv_contenedor h3, .bnv_intro_left h3, h1').first().text() || title, 180);
  const detailType = category === 'property' ? readPropertyType(typeLabel, pageTitle || title) : {};
  if (detailType.propertyType) {
    Object.assign(details, detailType);
    evidence.propertyType = fieldEvidence('reported', detailType.propertyType, detailType.propertyTypeLabel, {label: detailType.propertyTypeLabel});
  } else if (category === 'property') {
    evidence.propertyType = fieldEvidence('not_reported', null);
  }

  const areaEntries = [];
  $('.bnv_col_espe').each((_, node) => {
    const $entry = $(node);
    const label = cleanText($entry.find('.bnv_txt_espe').first().text(), 80);
    const rawValue = cleanText($entry.find('.bnv_txt_esp_no').first().text(), 80);
    if (label) areaEntries.push({label, rawValue, value: parseLocalizedMeasure(rawValue)});
  });
  if (category === 'property') {
    const land = areaEntries.find(entry => /área\s+(?:del\s+)?terreno/i.test(entry.label));
    const construction = areaEntries.find(entry => /área\s+(?:de\s+)?construcción/i.test(entry.label));
    details.landAreaM2 = land?.value ?? undefined;
    details.constructionAreaM2 = construction?.value ?? undefined;
    evidence.landAreaM2 = fieldEvidence(land?.value ? 'reported' : 'not_reported', land?.value, land ? `${land.rawValue} ${land.label}` : undefined, {unit: 'm²'});
    evidence.constructionAreaM2 = fieldEvidence(construction?.value ? 'reported' : 'not_reported', construction?.value, construction ? `${construction.rawValue} ${construction.label}` : undefined, {unit: 'm²'});
  }

  const location = readLocation($);
  if (Object.keys(location).length) {
    details.location = location;
    evidence.location = fieldEvidence('reported', location, Object.entries(location).map(([key, value]) => `${key}: ${value}`).join('; '));
  } else {
    evidence.location = fieldEvidence('not_reported', null);
  }

  if (category === 'vehicle') {
    const folioText = cleanText($('.bnv_txt_folio_interna').first().text(), 180);
    const brand = folioText.match(/marca\s*:\s*([^|,]+)/i)?.[1]?.trim();
    const model = description.match(/\bestilo\s+([^,.;]+)/i)?.[1]?.trim();
    const yearMatch = description.match(/\ba[ñn]o\s*(?:de\s*)?(?:fabricaci[oó]n\s*)?[:#]?\s*(19\d{2}|20\d{2})\b/i);
    const mileageMatch = description.match(/(?:kilometraje|od[oó]metro)(?:\s+(?:registrado|indicado|de ingreso|del veh[ií]culo))?\s*(?::|=|\b(?:es|era|fue|marcaba|marca|registra|registr[oó]|indica)\b)\s*(\d[\d.,]*)\s*(?:km|kil[oó]metros)?/i);
    const mileage = mileageMatch ? parseLocalizedMeasure(mileageMatch[1]) : null;
    const condition = extractVehicleCondition(description);
    if (brand) details.make = cleanText(brand, 80);
    if (model) details.model = cleanText(model, 100);
    if (yearMatch) details.year = Number(yearMatch[1]);
    if (mileage) details.mileageKm = mileage;
    if (condition) details.condition = condition.value;
    evidence.make = fieldEvidence(brand ? 'reported' : 'not_reported', details.make, brand);
    evidence.model = fieldEvidence(model ? 'reported' : 'not_reported', details.model, model);
    evidence.year = fieldEvidence(yearMatch ? 'reported' : 'not_reported', details.year, yearMatch?.[0]);
    evidence.mileageKm = fieldEvidence(mileage ? 'reported' : 'not_reported', mileage, mileageMatch?.[0], {unit: 'km'});
    evidence.condition = fieldEvidence(condition ? 'reported' : 'not_reported', condition?.value, condition?.quote);
  }

  if (category === 'property') {
    const poorConstruction = description.match(/(?:construcciones?|edificaciones?).{0,100}mal estado de mantenimiento|mal estado de mantenimiento.{0,100}(?:construcciones?|edificaciones?)/i);
    if (poorConstruction) {
      details.constructionCondition = 'poor';
      details.constructionConditionScope = 'construcciones';
      evidence.constructionCondition = fieldEvidence('reported', 'poor', poorConstruction[0], {scope: 'construcciones'});
    } else {
      evidence.constructionCondition = fieldEvidence('not_reported', null);
    }
    evidence.condition = fieldEvidence('not_reported', null);
  }

  const descriptionFindings = extractDescriptionFindings(description, category);
  if (descriptionFindings.length) details.descriptionFindings = descriptionFindings;
  const financialNotes = extractFinancialNotes(description);
  if (financialNotes.length) details.financialNotes = financialNotes;
  const result = {
    description,
    informativeValue:parseColonesAmount($('.bnv_precio_interna').first().text()),
    appraisedValue:parseColonesAmount($('.bnv_txt_avaluo_inter').first().text()),
    discountPercent:parseDiscount($('.bnv_tag_descuento_inte').first().text()),
    folioReference:folioReference||undefined,
    ...details,
    sourceEvidence: {
      schemaVersion: 'bn-detail-evidence-v1',
      sourceUrl: sourceUrl || undefined,
      extractedAt,
      fields: evidence,
      financialNotes: financialNotes.map(note => ({
        status: note.status, label: note.label, amount: note.amount, currency: note.currency, quote: note.quote,
      })),
    },
  };
  return result;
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
        const parsed=parseBnDetailPage(html, {
          category: item.category,
          title: item.title,
          typeLabel: item.typeLabel,
          sourceUrl: item.sourceUrl,
          extractedAt: clock().toISOString(),
        });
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
