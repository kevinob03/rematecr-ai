import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildTechnicalReview } from '../../src/services/agents/technical.js';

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
