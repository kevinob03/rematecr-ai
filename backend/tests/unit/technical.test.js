import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildTechnicalReview, createTechnicalAgent } from '../../src/services/agents/technical.js';

const property = {
  category: 'property', title: 'Finca de prueba', price: 40000000,
  summary: 'Descripción suficiente del inmueble.', source: 'Fuente BN', sourceUrl: 'https://example.test/finca',
  images: [{ url: '/image.webp' }], details: {
    location: { province: 'Alajuela', canton: 'Grecia', district: 'San Isidro' },
    propertyType: 'farm', landAreaM2: 1200, constructionAreaM2: 80, condition: 'good',
  },
};

test('AG-09 identifica ventajas y datos faltantes sin inventar evidencia', () => {
  const result = buildTechnicalReview({ ...property, details: { ...property.details, propertyType: undefined } });
  assert.equal(result.status, 'partial');
  assert.match(result.advantages.join(' '), /Alajuela/);
  assert.match(result.missing.join(' '), /tipo de inmueble/);
  assert.deepEqual(result.risks, []);
});

test('AG-09 señala riesgo de condición y reporte técnico incompleto', () => {
  const result = buildTechnicalReview({ ...property, category: 'vehicle', details: {
    location: { province: 'San José', canton: 'San José', district: 'Carmen' },
    make: 'Marca', model: 'Modelo', year: 2018, mileageKm: 180000, condition: 'fair',
    conditionReport: { engine: 'not_reported', transmission: 'not_reported', brakes: 'not_reported', tires: 'not_reported', maintenance: 'not_reported', accidentHistory: 'not_reported', inspection: 'not_reported', knownIssues: '', notes: '' },
  }});
  assert.match(result.risks.join(' '), /condición|reporte técnico/);
});

test('AG-09 reporta condición de construcciones sin atribuirla al terreno y calcula completitud', () => {
  const result = buildTechnicalReview({ ...property, details: {
    ...property.details,
    constructionCondition: 'poor',
    constructionConditionScope: 'construcciones',
  } });
  assert.equal(result.completeness, 100);
  assert.match(result.risks.join(' '), /construcciones.*no se generaliza.*terreno/i);
});

test('AG-09 lee riesgos explícitos de la descripción y devuelve sus citas de origen', () => {
  const result = buildTechnicalReview({
    ...property,
    summary: 'La finca se encuentra ocupada. No tiene conectados los servicios públicos. El oferente asume la gestión de desalojo.',
    details: {
      ...property.details,
      descriptionFindings: [
        {id: 'occupancy', label: 'Ocupación o toma de posesión requiere gestión', quote: 'La finca se encuentra ocupada.'},
        {id: 'utilities', label: 'Servicios públicos por verificar o conectar', quote: 'No tiene conectados los servicios públicos.'},
      ],
    },
  });
  assert.match(result.risks.join(' '), /ocupaci[oó]n|servicios p[uú]blicos/i);
  assert.deepEqual(result.descriptionFindings.map(finding => finding.quote), [
    'La finca se encuentra ocupada.',
    'No tiene conectados los servicios públicos.',
  ]);
});

test('AG-09 registra ejecución exitosa y falla de ficha en el historial', async () => {
  const events = [];
  let assetFailure = null;
  const agent = createTechnicalAgent({
    assets: { get: async () => { if (assetFailure) throw assetFailure; return property; } },
    executions: {
      begin: async (...args) => { events.push(['begin', ...args]); return 'execution-technical'; },
      finish: async (...args) => events.push(['finish', ...args]),
    },
  });
  const result = await agent({ actorId: 'buyer-1', assetId: 'asset-1' });
  assert.equal(result.status, 'ready');
  assetFailure = Object.assign(new Error('not found'), { code: 'ASSET_NOT_FOUND' });
  await assert.rejects(agent({ actorId: 'buyer-1', assetId: 'missing' }), /not found/);
  assert.deepEqual(events, [
    ['begin', 'AG-09', 'buyer-1', 'rules-0.1'],
    ['finish', 'execution-technical', 'succeeded', 'OK'],
    ['begin', 'AG-09', 'buyer-1', 'rules-0.1'],
    ['finish', 'execution-technical', 'failed', 'ASSET_NOT_FOUND'],
  ]);
});
