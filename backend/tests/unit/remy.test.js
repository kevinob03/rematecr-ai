import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRemyAgent} from '../../src/services/agents/remy/remy.js';

const config = {
  url: 'https://example.test/v1/chat/completions', key: 'test-only', model: 'test-model',
  providers: [{id: 'primary', url: 'https://example.test/v1/chat/completions', key: 'test-only', model: 'test-model'}],
};

function providerResponse(result) {
  return Response.json({choices: [{message: {content: JSON.stringify(result)}}]});
}

function executionSpy() {
  const events = [];
  return {
    events,
    async begin(...args) { events.push(['begin', ...args]); return 'remy-execution'; },
    async useProvider(...args) { events.push(['provider', ...args]); },
    async finish(...args) { events.push(['finish', ...args]); },
  };
}

const asset = {
  id: 'a5de5e72-977b-4729-890c-92a3d7c25404',
  title: 'Finca en Grecia', category: 'property', price: 258639958,
  summary: 'Finca con descripción y riesgos reportados.', source: 'BN Venta de Bienes',
  sourceUrl: 'https://example.test/finca',
  details: {
    location: {province: 'Alajuela', canton: 'Grecia', district: 'San Isidro'},
    landAreaM2: 26372,
    financialNotes: [{id: 'transfer_1', label: 'Timbres de traspaso', amount: 10500000, includedInAcquisitionTotal: false}],
  },
  costs: [{id: 'unknown-fees', label: 'Otros gastos', amount: null}],
  images: [],
};

test('AG-08 Remy coordina búsqueda única con AG-06 y AG-09 y devuelve datos y fuente del bien', async () => {
  const events = executionSpy();
  let financeInput;
  let technicalInput;
  const remy = createRemyAgent({
    config, executions: events,
    fetchImpl: async () => providerResponse({intent: 'analyze', category: 'property', search: 'Finca en Grecia'}),
    assets: {list: async () => ({items: [{id: asset.id, title: asset.title, price: asset.price, source: asset.source, category: asset.category}]}), get: async id => {
      assert.equal(id, asset.id); return asset;
    }},
    financeAgent: async input => { financeInput = input; return {explanation: 'Subtotal conocido y otros gastos pendientes.', model: 'test-model'}; },
    technicalAgent: async input => { technicalInput = input; return {
      status: 'partial', completeness: 60, advantages: ['Área de terreno informada.'],
      risks: ['Verificar linderos.'], missing: ['área construida'], descriptionFindings: [],
      source: asset.source, sourceUrl: asset.sourceUrl,
    }; },
  });

  const result = await remy({actorId: 'buyer-1', query: 'Analizá la finca en Grecia'});
  assert.equal(result.intent, 'analyze');
  assert.equal(result.analysis.asset.id, asset.id);
  assert.equal(result.analysis.asset.description, asset.summary);
  assert.match(result.analysis.asset.location, /Grecia/);
  assert.match(result.message, /Finca en Grecia/);
  assert.match(result.message, /Verificar linderos/);
  assert.equal(financeInput.actorId, 'buyer-1');
  assert.equal(financeInput.simulation.price, asset.price);
  assert.deepEqual(financeInput.financialNotes, asset.details.financialNotes);
  assert.deepEqual(technicalInput, {actorId: 'buyer-1', assetId: asset.id, asset});
  assert.equal(result.analysis.technical.data.completeness, 60);
  assert.equal(result.analysis.partial, true);
  assert.deepEqual(events.events.map(event => event[0]), ['begin', 'provider', 'finish']);
});

test('Remy permite seleccionar directamente un bien sin volver a exponer atributos privados', async () => {
  const events = executionSpy();
  let askedProvider = false;
  const remy = createRemyAgent({
    config, executions: events, fetchImpl: async () => { askedProvider = true; throw new Error('no debe llamar al modelo'); },
    assets: {get: async () => asset, list: async () => assert.fail('No debe volver a buscar')},
    financeAgent: async () => ({explanation: 'Precio publicado; total pendiente.', model: 'test-model'}),
    technicalAgent: async () => ({status: 'partial', completeness: 10, advantages: [], risks: [], missing: ['condición'], descriptionFindings: [], source: asset.source, sourceUrl: asset.sourceUrl}),
  });
  const result = await remy({actorId: 'buyer-1', query: 'Analiza este bien seleccionado', assetId: asset.id});
  assert.equal(askedProvider, false);
  assert.equal(result.analysis.asset.id, asset.id);
  assert.equal(result.analysis.financial.status, 'succeeded');
});

test('Remy solicita elegir si la búsqueda de análisis tiene varios resultados', async () => {
  const events = executionSpy();
  let agentsCalled = false;
  const remy = createRemyAgent({
    config, executions: events, fetchImpl: async () => providerResponse({intent: 'analyze', category: 'property', search: 'Finca'}),
    assets: {list: async () => ({items: [asset, {...asset, id: '29e873e8-211a-4ed9-bfad-ecfeecff1b38', title: 'Otra finca'}]})},
    financeAgent: async () => { agentsCalled = true; },
    technicalAgent: async () => { agentsCalled = true; },
  });
  const result = await remy({actorId: 'buyer-1', query: 'Revisá una finca'});
  assert.equal(result.analysis, undefined);
  assert.equal(result.items.length, 2);
  assert.match(result.message, /Elegí el bien/);
  assert.equal(agentsCalled, false);
});
