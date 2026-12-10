import { AppError } from '../../app-error.js';

export const SCORE_VERSION = 'propuesta-0.2-parcial';
const proposedWeights = {
  economy: 0.4,
  useAndLocation: 0.25,
  attributes: 0.2,
  dataCompleteness: 0.15,
};

const propertyFields = ['propertyType', 'landAreaM2', 'constructionAreaM2', 'condition'];
const vehicleFields = ['make', 'model', 'year', 'mileageKm', 'condition'];
const hasValue = value => value !== undefined && value !== null && value !== ''
  && (!Array.isArray(value) || value.length > 0);

function hasLocation(details) {
  const value = details.location;
  if (typeof value === 'string') return Boolean(value.trim());
  return Boolean(value && (value.label || value.address || value.district || value.canton || value.province));
}

export function calculateScoreEvidence({ budget, categories = [], asset }) {
  const details = asset.details && typeof asset.details === 'object' ? asset.details : {};
  const fields = asset.category === 'property' ? propertyFields : vehicleFields;
  const parts = [];

  const economyAvailable = Number.isInteger(budget) && budget > 0 && Number.isInteger(asset.price) && asset.price > 0;
  parts.push({ id: 'economy', weight: proposedWeights.economy, status: economyAvailable ? 'available' : 'missing',
    value: economyAvailable ? Math.min(100, Math.round((budget / asset.price) * 100)) : null,
    evidence: economyAvailable ? 'Compara tu presupuesto con el precio publicado; no incluye gastos adicionales.' : 'Completá tu presupuesto para comparar capacidad frente al precio publicado.' });

  const interestAvailable = Array.isArray(categories) && categories.length > 0;
  const locationAvailable = hasLocation(details);
  const useAndLocationAvailable = interestAvailable && locationAvailable;
  const categoryMatch = interestAvailable && categories.includes(asset.category);
  parts.push({ id: 'useAndLocation', weight: proposedWeights.useAndLocation, status: useAndLocationAvailable ? 'available' : 'missing',
    value: useAndLocationAvailable ? (categoryMatch ? 100 : 0) : null,
    evidence: useAndLocationAvailable
      ? `La categoría ${categoryMatch ? 'coincide' : 'no coincide'} con tus intereses guardados; la ficha incluye ubicación, pero no hay una ubicación preferida guardada para comparar.`
      : 'Se requiere una categoría de interés guardada y una ubicación informada en la ficha.' });

  const attributeCount = fields.filter(key => hasValue(details[key])).length;
  const attributesAvailable = attributeCount > 0;
  parts.push({ id: 'attributes', weight: proposedWeights.attributes, status: attributesAvailable ? 'available' : 'missing',
    value: attributesAvailable ? Math.round(attributeCount / fields.length * 100) : null,
    evidence: `${attributeCount} de ${fields.length} atributos estructurados de esta categoría están informados.` });

  const completenessFields = [hasValue(asset.summary), hasLocation(details), Boolean(asset.sourceUrl), hasValue(asset.images)];
  const completenessCount = completenessFields.filter(Boolean).length;
  const completenessAvailable = completenessCount > 0;
  parts.push({ id: 'dataCompleteness', weight: proposedWeights.dataCompleteness, status: completenessAvailable ? 'available' : 'missing',
    value: completenessAvailable ? Math.round(completenessCount / completenessFields.length * 100) : null,
    evidence: `${completenessCount} de ${completenessFields.length} elementos básicos están disponibles: descripción, ubicación, fuente y fotografías.` });

  const available = parts.filter(part => part.status === 'available');
  const totalWeight = available.reduce((sum, part) => sum + part.weight, 0);
  const score = totalWeight > 0
    ? Math.round(available.reduce((sum, part) => sum + part.value * part.weight, 0) / totalWeight)
    : null;
  const missing = parts.filter(part => part.status === 'missing').map(part => part.id);
  return {
    version: SCORE_VERSION,
    status: score === null ? 'not_evaluable' : missing.length ? 'partial' : 'provisional',
    score,
    currency: 'CRC',
    availableWeight: Math.round(totalWeight * 100),
    breakdown: parts,
    missing,
    explanation: score === null
      ? 'Todavía no hay evidencia suficiente para calcular una afinidad.'
      : `Afinidad parcial calculada con ${Math.round(totalWeight * 100)}% del peso propuesto. Los factores sin evidencia se excluyeron del cálculo. El resultado no es una recomendación de compra ni una evaluación profesional.`,
  };
}

export function createScoreAgent({ assets, preferences, executions }) {
  return async ({ actorId, assetId }) => {
    const executionId = await executions.begin('AG-05', actorId, SCORE_VERSION);
    try {
      const [asset, profile] = await Promise.all([
        assets.get(assetId),
        preferences.get(actorId),
      ]);
      const result = calculateScoreEvidence({ budget: profile.budget, categories: profile.categories, asset });
      await executions.finish(executionId, 'succeeded', 'OK');
      return result;
    } catch (error) {
      await executions.finish(executionId, 'failed', error instanceof AppError ? error.code : 'SCORE_FAILED');
      throw error;
    }
  };
}
