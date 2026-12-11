import sharp from 'sharp';

export function cleanCatalogText(value, maxLength = 1000) {
  return String(value ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function normalizeCatalogText(value, maxLength = 240) {
  return cleanCatalogText(value, maxLength)
    .toLocaleLowerCase('es-CR')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

export function parseCatalogAmount(value) {
  let raw = String(value ?? '').replace(/[^\d.,-]/g, '');
  if (!raw || !/\d/.test(raw)) return null;

  const comma = raw.lastIndexOf(',');
  const period = raw.lastIndexOf('.');
  if (comma >= 0 && period >= 0) {
    const decimal = comma > period ? ',' : '.';
    const thousands = decimal === ',' ? /\./g : /,/g;
    raw = raw.replace(thousands, '');
    if (decimal === ',') raw = raw.replace(',', '.');
  } else if (comma >= 0) {
    if (/^-?\d{1,3}(,\d{3})+$/.test(raw)) raw = raw.replace(/,/g, '');
    else raw = raw.replace(',', '.');
  } else if (period >= 0) {
    if (/^-?\d{1,3}(\.\d{3})+$/.test(raw)) raw = raw.replace(/\./g, '');
  }

  const amount = Number(raw);
  return Number.isFinite(amount) && amount >= 0 && amount <= 2147483647
    ? Math.round(amount * 100) / 100
    : null;
}

export function toCatalogCsv(items) {
  const escape = value => {
    const text = String(value ?? '');
    return /[",\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  };
  const lines = ['title,category,summary,price,sourceUrl'];
  for (const item of items) {
    lines.push([item.title, item.category, item.summary, String(item.price), item.sourceUrl].map(escape).join(','));
  }
  return lines.join('\n') + '\n';
}

export async function convertCatalogImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0 || buffer.length > 8 * 1024 * 1024) return null;
  try {
    for (const [width, quality] of [[1280,72],[1120,60],[960,48],[800,36]]) {
      const output = await sharp(buffer, {limitInputPixels: 24_000_000})
        .rotate()
        .resize({width, withoutEnlargement: true})
        .webp({quality})
        .toBuffer();
      if (output.length <= 1_200_000) return output;
    }
    return null;
  } catch {
    return null;
  }
}

export function parseDataImage(value, maxBytes = 2 * 1024 * 1024) {
  const match = String(value ?? '').match(/^data:image\/(jpeg|jpg|png|webp);base64,([a-z0-9+/=\s]+)$/i);
  if (!match) return null;
  try {
    const buffer = Buffer.from(match[2], 'base64');
    if (!buffer.length || buffer.length > maxBytes) return null;
    const validSignature =
      (match[1].toLowerCase() === 'jpg' || match[1].toLowerCase() === 'jpeg')
        ? buffer[0] === 0xff && buffer[1] === 0xd8
        : match[1].toLowerCase() === 'png'
          ? buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
          : buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    return validSignature ? buffer : null;
  } catch {
    return null;
  }
}

export async function mapWithConcurrency(items, concurrency, callback) {
  const results = new Array(items.length);
  let next = 0;
  const workers = Array.from({length: Math.min(concurrency, items.length)}, async () => {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await callback(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}
