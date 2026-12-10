import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateScoreEvidence, createScoreAgent } from '../../src/services/agents/score/score.js';

const completeProperty = {
  id: 'asset-1', category: 'property', price: 100, summary: 'Finca descrita', sourceUrl: 'https://example.test/finca',
  images: [{ url: '/photo.webp' }], details: {
    propertyType: 'farm', landAreaM2: 1000, constructionAreaM2: 100, condition: 'good',
    location: { label: 'Alajuela, Grecia' },
  },
};

test('AG-05 devuelve afinidad parcial y excluye factores sin evidencia', () => {
  const result = calculateScoreEvidence({ asset: completeProperty, budget: null, categories: [] });
  assert.equal(result.status, 'partial');
  assert.equal(result.score, 100);
  assert.equal(result.availableWeight, 35);
  assert.deepEqual(result.missing, ['economy', 'useAndLocation']);
  assert.match(result.explanation, /factores sin evidencia se excluyeron/i);
});

test('AG-05 puntúa afinidad económica con precio publicado y advierte costos excluidos', () => {
  const result = calculateScoreEvidence({ asset: completeProperty, budget: 50, categories: ['property'] });
  const economy = result.breakdown.find(part => part.id === 'economy');
  assert.equal(economy.value, 50);
  assert.match(economy.evidence, /no incluye gastos adicionales/i);
});

test('AG-05 muestra evidencia insuficiente si no hay ningún dato puntuable', () => {
  const result = calculateScoreEvidence({ asset: { category: 'property', details: {} }, budget: null, categories: [] });
  assert.equal(result.status, 'not_evaluable');
  assert.equal(result.score, null);
  assert.equal(result.availableWeight, 0);
});

test('AG-05 no inventa compatibilidad de categoría ni ubicación preferida', () => {
  const result = calculateScoreEvidence({ asset: completeProperty, budget: 100, categories: ['vehicle'] });
  const interest = result.breakdown.find(part => part.id === 'useAndLocation');
  assert.equal(interest.value, 0);
  assert.match(interest.evidence, /no coincide/i);
  assert.match(interest.evidence, /no hay una ubicación preferida guardada/i);
});

test('AG-05 registra ejecución exitosa sin llamar a un proveedor de IA', async () => {
  const events = [];
  const agent = createScoreAgent({
    assets: { get: async () => completeProperty },
    preferences: { get: async () => ({ budget: 80, categories: ['property'] }) },
    executions: {
      begin: async (...args) => { events.push(['begin', ...args]); return 'execution-1'; },
      finish: async (...args) => events.push(['finish', ...args]),
    },
  });
  const result = await agent({ actorId: 'buyer-1', assetId: completeProperty.id });
  assert.equal(result.status, 'provisional');
  assert.deepEqual(events, [
    ['begin', 'AG-05', 'buyer-1', 'propuesta-0.2-parcial'],
    ['finish', 'execution-1', 'succeeded', 'OK'],
  ]);
});

test('AG-05 registra error del servicio como ejecución fallida y propaga el error', async () => {
  const events = [];
  const failure = new Error('preferences unavailable');
  const agent = createScoreAgent({
    assets: { get: async () => completeProperty },
    preferences: { get: async () => { throw failure; } },
    executions: {
      begin: async () => 'execution-2',
      finish: async (...args) => events.push(args),
    },
  });
  await assert.rejects(agent({ actorId: 'buyer-1', assetId: completeProperty.id }), /preferences unavailable/);
  assert.deepEqual(events, [['execution-2', 'failed', 'SCORE_FAILED']]);
});
