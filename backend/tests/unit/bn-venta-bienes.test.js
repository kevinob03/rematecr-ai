import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parse} from 'csv-parse/sync';
import sharp from 'sharp';
import {createBnVentaBienesService, isAllowedImageUrl, parseBnListing, parsePriceColones} from '../../src/services/bn-venta-bienes.js';
import {createBnVentaBienesController} from '../../src/controllers/bn-venta-bienes.js';
import {createListingImageStorage} from '../../src/services/listing-images.js';
import {mkdtemp, readFile, stat, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

const PROPERTY_HTML = `
<div data-jplist-group="data-group-1">
  <a href="https://ventadebienes.bncr.fi.cr/propiedades/vivienda-san-jose-1234-1" class="bnv_col_ventas" data-jplist-item data-post-id="111">
    <div class="bnv_col_img" style="background:url('https://ventadebienes.bncr.fi.cr/hubfs/casa.jpg'); background-size:cover;"><div class="bnv_tag_descuento">40% descuento</div></div>
    <div style="display:none">
      <div data-tipo="vivienda">Vivienda</div>
      <div data-provincia="san-jose">SAN JOSÉ</div>
      <div data-habitacion="3">3</div>
      <div data-banios="2">2</div>
      <div class="data-precio">1234567800</div>
      <div class="data-estado">venta-directa</div>
    </div>
    <div class="bnv_info_col">
      <span class="bnv_tag_tipo">Vivienda</span>
      <h4 class="bnv_titulo_col_in">Vivienda San José (1234-1)</h4>
      <div class="bnv_txt_col_ubi_in">SAN JOSÉ, CENTRAL</div>
      <div class="bnv_col_precio">₡12.345.678,00</div>
      <div>Contacto del asesor: nombre@example.com 8888-8888</div>
    </div>
  </a>
  <a href="https://ventadebienes.bncr.fi.cr/propiedades/vivienda-san-jose-1234-1" class="bnv_col_ventas" data-jplist-item>
    <h4 class="bnv_titulo_col_in">Vivienda San José (1234-1)</h4>
    <div class="bnv_col_precio">₡12.345.678,00</div>
  </a>
  <a href="https://ventadebienes.bncr.fi.cr/vehiculos-y-maquinaria/otro-1" class="bnv_col_ventas" data-jplist-item>
    <h4 class="bnv_titulo_col_in">Bien de otra sección</h4>
    <div class="bnv_col_precio">₡1.000.000,00</div>
  </a>
</div>`;

const VEHICLE_HTML = `
<div data-jplist-group="data-group-1">
  <a href="https://ventadebienes.bncr.fi.cr/vehiculos-y-maquinaria/jac-js2-10271-1" class="bnv_col_ventas" data-jplist-item>
    <div class="bnv_col_img"><div class="bnv_tag_descuento">45% descuento</div></div>
    <div style="display:none">
      <div class="data-marca" data-marca="jac">JAC</div>
      <div data-provincia="alajuela">Alajuela</div>
      <div data-canton="alajuela">Alajuela</div>
      <div class="data-anio" data-anio="2024">2024</div>
      <div class="data-estado">venta-directa</div>
    </div>
    <div class="bnv_info_col">
      <div class="bnv_txt_col_codigo">Código: 10271-1</div>
      <h4 class="bnv_titulo_col_in">JAC, JS2 (10271-1)</h4>
      <div class="bnv_txt_col_anio">Año: 2024</div>
      <div class="bnv_col_precio">₡3.850.000,00</div>
    </div>
  </a>
</div>`;

function fakeFetch(url) {
  const html = url.includes('vehiculos-y-maquinaria') ? VEHICLE_HTML : PROPERTY_HTML;
  return Promise.resolve(new Response(html, {status: 200, headers: {'content-type': 'text/html'}}));
}

function service() {
  return createBnVentaBienesService({
    fetchImpl: fakeFetch,
    clock: () => new Date('2026-12-08T15:00:00Z'),
    delayMs: 0,
    sleepImpl: () => Promise.resolve(),
  });
}

test('BN-01 parsea precios en formato costarricense', () => {
  assert.equal(parsePriceColones('₡56.323.696,58'), 56323697);
  assert.equal(parsePriceColones('₡3.850.000,00'), 3850000);
  assert.equal(parsePriceColones('₡1.800.000'), 1800000);
  assert.equal(parsePriceColones(''), null);
  assert.equal(parsePriceColones('sin precio'), null);
});

test('BN-02 extrae propiedades excluyendo otra sección y sin datos de contacto', () => {
  const {items} = parseBnListing(PROPERTY_HTML, {
    category: 'property',
    url: 'https://ventadebienes.bncr.fi.cr/propiedades',
  });
  assert.equal(items.length, 2);
  const vivienda = items[0];
  assert.deepEqual(vivienda.imageUrls, ['https://ventadebienes.bncr.fi.cr/hubfs/casa.jpg']);
  assert.equal(vivienda.code, '1234-1');
  assert.equal(vivienda.category, 'property');
  assert.equal(vivienda.price, 12345678);
  assert.equal(vivienda.discountPercent, 40);
  assert.match(vivienda.location, /SAN JOSÉ/);
  assert.equal(vivienda.title, 'Vivienda en San José, Central');
  assert.doesNotMatch(vivienda.summary, /example\.com|8888/);
  assert.doesNotMatch(vivienda.title, /Asesor/);
});

test('BN-02b convierte títulos inmobiliarios genéricos a lenguaje natural', () => {
  const html = `<a href="https://ventadebienes.bncr.fi.cr/propiedades/inmobiliario-10203-1" class="bnv_col_ventas">
    <div style="display:none"><div data-provincia="puntarenas">PUNTARENAS</div><div data-canton="buenos-aires">BUENOS AIRES</div><div data-distrito="buenos-aires">BUENOS AIRES</div></div>
    <h4 class="bnv_titulo_col_in">Inmobiliario 10203-1</h4><div class="bnv_tag_tipo">Inmobiliario</div>
  </a>`;
  const {items} = parseBnListing(html, {category: 'property', url: 'https://ventadebienes.bncr.fi.cr/propiedades'});
  assert.equal(items[0].code, '10203-1');
  assert.equal(items[0].title, 'Propiedad en Puntarenas, Buenos Aires');
});

test('BN-03 extrae vehículos con código, marca, año y ubicación', () => {
  const {items} = parseBnListing(VEHICLE_HTML, {
    category: 'vehicle',
    url: 'https://ventadebienes.bncr.fi.cr/vehiculos-y-maquinaria',
  });
  assert.equal(items.length, 1);
  assert.deepEqual(items[0].imageUrls, []);
  assert.equal(items[0].code, '10271-1');
  assert.equal(items[0].category, 'vehicle');
  assert.equal(items[0].title, 'JAC, JS2');
  assert.equal(items[0].price, 3850000);
  assert.equal(items[0].year, 2024);
  assert.equal(items[0].location, 'Alajuela');
});

test('BN-04 preview deduplica por URL y cuenta por categoría', async () => {
  const preview = await service().preview();
  assert.equal(preview.counts.total, 2);
  assert.equal(preview.counts.property, 1);
  assert.equal(preview.counts.vehicle, 1);
  assert.equal(preview.counts.importable, 2);
});

test('BN-05 buildCsv genera un CSV válido con los encabezados de importación', async () => {
  const preview = await service().preview();
  const target = preview.items.find((item) => item.category === 'vehicle');
  const {csv, items} = await service().buildCsv([target.sourceUrl]);
  assert.equal(items.length, 1);
  const records = parse(csv, {columns: true, skip_empty_lines: true});
  assert.deepEqual(Object.keys(records[0]).sort(), ['category', 'price', 'sourceUrl', 'summary', 'title']);
  assert.equal(records[0].category, 'vehicle');
  assert.equal(records[0].price, '3850000');
  assert.ok(records[0].sourceUrl.startsWith('https://ventadebienes.bncr.fi.cr/'));
});

test('BN-06 buildCsv rechaza selección vacía o inexistente', async () => {
  const svc = service();
  await assert.rejects(svc.buildCsv([]), {code: 'BN_SELECTION_EMPTY'});
  await assert.rejects(
    svc.buildCsv(['https://ventadebienes.bncr.fi.cr/propiedades/no-existe-9999-9']),
    {code: 'BN_SELECTION_NOT_FOUND'},
  );
});

test('BN-07 el controlador importa vía imports.receive sin publicar directo', async () => {
  const received = [];
  const csv = 'title,category,summary,price,sourceUrl\n"JAC, JS2 (10271-1)",vehicle,Resumen,3850000,https://ventadebienes.bncr.fi.cr/vehiculos-y-maquinaria/jac-js2-10271-1\n';
  const bnVentaBienes = {
    buildCsv: async (urls) => {
      assert.deepEqual(urls, ['https://ventadebienes.bncr.fi.cr/vehiculos-y-maquinaria/jac-js2-10271-1']);
      return {csv, items: [{code: '10271-1', title: 'JAC, JS2 (10271-1)', category: 'vehicle', price: 3850000, sourceUrl: urls[0], imageUrls: []}]};
    },
    fetchItemDetails: async () => [{summary:'Descripción verificada', informativeValue:3850000, appraisedValue:null, discountPercent:null, folio:null}],
    fetchImages: async () => [[]],
  };
  const imports = {
    receive: async (payload) => {
      received.push(payload);
      return {batchId: 'batch-1', rows: [{id: 'row-1', status: 'pending_review'}], replay: false};
    },
  };
  const controller = createBnVentaBienesController({bnVentaBienes, imports});
  const res = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  await controller.importSelected({
    user: {id: 'admin-1'},
    validated: {body: {urls: ['https://ventadebienes.bncr.fi.cr/vehiculos-y-maquinaria/jac-js2-10271-1']}},
  }, res);
  assert.equal(res.statusCode, 202);
  assert.equal(received[0].sourceName, 'BN Venta de Bienes');
  assert.equal(received[0].actorId, 'admin-1');
  assert.equal(received[0].csv, csv);
  assert.match(received[0].eventId, /^bn-[0-9a-f-]+$/);
  assert.equal(res.body.rows.length, 1);
});

test('BN-08 valida hosts de imagen y descarga sin host permitido', async () => {
  assert.equal(isAllowedImageUrl('https://ventadebienes.bncr.fi.cr/hubfs/casa.jpg'), true);
  assert.equal(isAllowedImageUrl('https://48395929.fs1.hubspotusercontent-na1.net/hubfs/48395929/casa.jpg'), true);
  assert.equal(isAllowedImageUrl('https://evil.example/casa.jpg'), false);
  assert.equal(isAllowedImageUrl('http://ventadebienes.bncr.fi.cr/hubfs/casa.jpg'), false);
  const svc = createBnVentaBienesService({
    fetchImpl: async () => { throw new Error('no debería llamarse'); },
    delayMs: 0,
    sleepImpl: () => Promise.resolve(),
  });
  assert.deepEqual(await svc.downloadItemImages({imageUrls: ['https://evil.example/casa.jpg']}), []);
});

test('BN-09 convierte PNG a WebP <= 1,2 MB, guarda y lee el archivo', async () => {
  const png = await sharp({
    create: {width: 8, height: 8, channels: 3, background: {r: 80, g: 120, b: 160}},
  }).png().toBuffer();
  const svc = createBnVentaBienesService({
    fetchImpl: async () => new Response(png, {
      status: 200,
      headers: {'content-type': 'image/png', 'content-length': String(png.length)},
    }),
    delayMs: 0,
    sleepImpl: () => Promise.resolve(),
  });
  const buffers = await svc.downloadItemImages({imageUrls: ['https://ventadebienes.bncr.fi.cr/hubfs/casa.png']});
  assert.equal(buffers.length, 1);
  assert.ok(buffers[0].length <= 1_200_000);
  assert.equal(buffers[0].toString('ascii', 0, 4), 'RIFF');
  assert.equal(buffers[0].toString('ascii', 8, 12), 'WEBP');

  const dir = await mkdtemp(join(tmpdir(), 'bn-images-'));
  try {
    const storage = createListingImageStorage(dir);
    const [imageId] = await storage.saveBuffers(buffers);
    assert.match(imageId, /^[0-9a-f-]{36}$/);
    const saved = await readFile(join(dir, `${imageId}.webp`));
    assert.equal(saved.toString('ascii', 8, 12), 'WEBP');
    assert.deepEqual(await storage.read(imageId), saved);
    await storage.remove([imageId]);
    await assert.rejects(stat(join(dir, `${imageId}.webp`)));
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('BN-10 respeta el máximo de imágenes por importación', async () => {
  const png = await sharp({
    create: {width: 4, height: 4, channels: 3, background: {r: 1, g: 2, b: 3}},
  }).png().toBuffer();
  const svc = createBnVentaBienesService({
    fetchImpl: async () => new Response(png, {status: 200, headers: {'content-type': 'image/png'}}),
    delayMs: 0,
    sleepImpl: () => Promise.resolve(),
  });
  const items = Array.from({length: 120}, (_, index) => ({
    imageUrls: ['https://ventadebienes.bncr.fi.cr/hubfs/casa.png'],
    rowNumber: index + 2,
  }));
  const groups = await svc.fetchImages(items);
  assert.equal(groups.flat().length, 100);
  assert.equal(groups[0].length, 1);
  assert.equal(groups[119].length, 0);
});

test('BN-11 el controlador guarda imágenes y envía imageIdsByRowNumber sin publicar', async () => {
  const received = [];
  const removed = [];
  const webp = await sharp({
    create: {width: 4, height: 4, channels: 3, background: {r: 9, g: 9, b: 9}},
  }).webp().toBuffer();
  const bnVentaBienes = {
    buildCsv: async () => ({
      csv: 'title,category,summary,price,sourceUrl\nCasa,property,Resumen,100,https://ventadebienes.bncr.fi.cr/propiedades/casa-1\n',
      items: [{code: '1-1', title: 'Casa', category: 'property', price: 100, sourceUrl: 'https://ventadebienes.bncr.fi.cr/propiedades/casa-1', imageUrls: ['https://ventadebienes.bncr.fi.cr/hubfs/casa.jpg']}],
    }),
    fetchItemDetails: async () => [{summary:'Descripción verificada', informativeValue:100, appraisedValue:null, discountPercent:null, folio:null}],
    fetchImages: async () => [[webp]],
  };
  const imports = {
    receive: async (payload) => {
      received.push(payload);
      return {batchId: 'batch-1', rows: [{id: 'row-1', status: 'pending_review'}], replay: false};
    },
    pendingImage: async () => webp,
  };
  const imageStorage = {
    saveBuffers: async (buffers) => {
      assert.equal(buffers.length, 1);
      return ['11111111-1111-4111-8111-111111111111'];
    },
    remove: async (ids) => removed.push(...ids),
    read: async () => webp,
  };
  const controller = createBnVentaBienesController({bnVentaBienes, imports, imageStorage});
  const res = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  await controller.importSelected({
    user: {id: 'admin-1'},
    validated: {body: {urls: ['https://ventadebienes.bncr.fi.cr/propiedades/casa-1']}},
  }, res);
  assert.equal(res.statusCode, 202);
  assert.deepEqual(received[0].imageIdsByRowNumber, {2: ['11111111-1111-4111-8111-111111111111']});
  assert.deepEqual(removed, []);
  assert.equal(res.body.importedItems[0].imageCount, 1);

  // Si el staging falla, las imágenes guardadas se eliminan.
  const failingController = createBnVentaBienesController({
    bnVentaBienes,
    imports: {receive: async () => { throw new Error('staging failed'); }},
    imageStorage,
  });
  await assert.rejects(failingController.importSelected({
    user: {id: 'admin-1'},
    validated: {body: {urls: ['https://ventadebienes.bncr.fi.cr/propiedades/casa-1']}},
  }, {status() { return this; }, json() { return this; }}));
  assert.deepEqual(removed, ['11111111-1111-4111-8111-111111111111']);
});
