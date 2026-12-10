const propertyFields = [
  ['propertyType', 'tipo de inmueble'], ['landAreaM2', 'área del terreno'],
  ['constructionAreaM2', 'área construida'], ['condition', 'condición'],
];
const vehicleFields = [
  ['make', 'marca'], ['model', 'modelo'], ['year', 'año'],
  ['mileageKm', 'kilometraje'], ['condition', 'condición'],
];

function present(value) {
  return value !== undefined && value !== null && value !== ''
    && (!Array.isArray(value) || value.length > 0);
}

function locationLabel(location) {
  if (!location) return '';
  if (typeof location === 'string') return location;
  return location.label || [location.address, location.district, location.canton, location.province]
    .filter(Boolean).join(', ');
}

function money(value) {
  return `₡${new Intl.NumberFormat('es-CR').format(value)}`;
}

export function buildTechnicalReview(asset) {
  const details = asset.details && typeof asset.details === 'object' ? asset.details : {};
  const advantages = [];
  const risks = [];
  const missing = [];
  const fields = asset.category === 'property' ? propertyFields : vehicleFields;
  const location = locationLabel(details.location);

  if (location) advantages.push(`Ubicación registrada: ${location}.`);
  else missing.push('ubicación detallada');
  for (const [key, label] of fields) if (!present(details[key])) missing.push(label);

  if (asset.category === 'property') {
    if (present(details.landAreaM2)) advantages.push(`Área de terreno informada: ${details.landAreaM2.toLocaleString('es-CR')} m².`);
    if (present(details.constructionAreaM2) && details.constructionAreaM2 > 0) advantages.push(`Área construida informada: ${details.constructionAreaM2.toLocaleString('es-CR')} m².`);
    if (['needs_repairs', 'project'].includes(details.condition)) risks.push('La ficha reporta una condición que puede requerir reparaciones o inversión adicional.');
    if (present(details.appraisedValue) && details.appraisedValue > asset.price) advantages.push(`El valor de avalúo informado supera el precio publicado (${money(details.appraisedValue)} frente a ${money(asset.price)}); debe verificarse con la fuente.`);
  } else {
    if (present(details.year)) advantages.push(`Año informado: ${details.year}.`);
    if (present(details.mileageKm)) advantages.push(`Kilometraje informado: ${Number(details.mileageKm).toLocaleString('es-CR')} km.`);
    if (['needs_repairs', 'fair'].includes(details.condition)) risks.push('La ficha reporta una condición que requiere revisión técnica antes de comprar.');
    const report = details.conditionReport;
    if (!report || Object.values(report).every(value => value === 'not_reported' || value === '')) risks.push('No hay un reporte técnico verificable completo en la ficha.');
  }

  if (!present(asset.summary)) missing.push('descripción');
  if (!present(asset.images)) missing.push('fotografías');
  if (!asset.sourceUrl) missing.push('fuente original');
  const expectedCount = fields.length + 3;
  return {
    version: 'rules-0.1', status: missing.length ? 'partial' : 'ready',
    completeness: Math.max(0, Math.round(((expectedCount - missing.length) / expectedCount) * 100)),
    advantages, risks, missing: [...new Set(missing)],
    source: asset.source || 'Fuente sin confirmar', sourceUrl: asset.sourceUrl || null,
  };
}

export function createTechnicalAgent({ assets, executions }) {
  return async ({ actorId, assetId }) => {
    const executionId = await executions.begin('AG-09', actorId, 'rules-0.1');
    try {
      const result = buildTechnicalReview(await assets.get(assetId));
      await executions.finish(executionId, 'succeeded', 'OK');
      return result;
    } catch (error) {
      await executions.finish(executionId, 'failed', error?.code || 'TECHNICAL_REVIEW_FAILED');
      throw error;
    }
  };
}
