import { z } from 'zod';
import { AppError } from '../../app-error.js';
import { calculateSimulation } from '../../simulations.js';
import { requestStructured, trackProviderAttempt } from '../provider.js';

const intentSchema = z.strictObject({
  intent: z.enum(['search', 'analyze', 'compare', 'follow_up', 'documents', 'help']),
  category: z.enum(['vehicle', 'property']).nullable(),
  search: z.string().trim().min(1).max(100).nullable(),
});

const money = value => `₡${new Intl.NumberFormat('es-CR').format(value)}`;

function summarizeAnalysis(asset, financial, technical) {
  const concerns = technical?.risks?.length
    ? `La ficha también señala: ${technical.risks[0]}`
    : 'El análisis técnico no encontró alertas explícitas en los datos que pudo revisar.';
  const costText = financial?.explanation
    || 'No se pudo completar la revisión de costos; el precio publicado no debe tomarse como costo total.';
  const notesText = financial?.sourceNotes?.length
    ? `La ficha también enumera ${financial.sourceNotes.length} importe(s) aproximado(s) o condicionados que mantuve fuera del total.`
    : '';
  return `Ya revisé ${asset.title}. El precio publicado es ${money(asset.price)}. ${concerns} ${costText} ${notesText} La revisión se limita a la información de la ficha y a las partidas registradas; verificá los datos y costos en la fuente antes de decidir.`;
}

function publicItem(item) {
  return {id: item.id, title: item.title, category: item.category, price: item.price, source: item.source};
}

export function createRemyAgent({config, assets, executions, fetchImpl, financeAgent, technicalAgent}) {
  return async ({actorId, query, assetId}) => {
    if (!config) throw new AppError(503, 'AI_NOT_CONFIGURED', 'Remy requiere configurar un proveedor de IA.');
    const execution = await executions.begin('AG-08', actorId, config.model);
    try {
      const parsed = assetId ? {intent: 'analyze', category: null, search: null} : await requestStructured({
        config,
        fetchImpl,
        schema: intentSchema,
        onProviderAttempt: trackProviderAttempt(executions, execution),
        instruction: 'Clasifica la solicitud en search, analyze, compare, follow_up, documents o help. Usa analyze cuando se solicite evaluar condición, descripción, características, ubicación, riesgos o costos de un bien concreto. Para analyze o search, devuelve en search solo el nombre, modelo, código o ubicación que permita encontrar el bien; si no identifica ninguno, devuelve null. Propón categoría solo si se menciona claramente. No afirmes que ejecutaste acciones ni inventes bienes.',
        data: {query},
      });

      const destinations = {compare: '/comparar', follow_up: '/seguimiento', documents: '/consultar-documentos', help: '/ayuda'};
      const messages = {
        compare: 'Elegí hasta dos bienes para comparar sus costos conocidos.',
        follow_up: 'Abrí la ficha del bien y enviá una solicitud voluntaria de seguimiento.',
        documents: 'Podés consultar documentos aprobados y revisar las citas por página.',
        help: 'El catálogo muestra información publicada y costos estimados. Verificá la ficha original antes de tomar decisiones.',
      };

      let result;
      if (parsed.intent === 'search' || parsed.intent === 'analyze') {
        if (!assetId && !parsed.search) {
          result = {intent: parsed.intent, message: 'Decime el nombre, código o ubicación del bien para buscar su ficha.', items: []};
        } else if (!assetId) {
          const found = await assets.list({
            page: 1,
            limit: 5,
            category: parsed.category || undefined,
            search: parsed.search || undefined,
          });
          if (!found.items.length) {
            result = {intent: parsed.intent, message: 'No encontré ese bien en el catálogo disponible.', items: []};
          } else if (parsed.intent === 'search' || found.items.length > 1) {
            result = {
              intent: parsed.intent,
              message: parsed.intent === 'search'
                ? 'Encontré estos bienes en el catálogo.'
                : 'Encontré varias coincidencias. Elegí el bien que querés que revise.',
              items: found.items.map(publicItem),
            };
          } else {
            result = await analyzeAsset({
              asset: await assets.get(found.items[0].id), actorId, financeAgent, technicalAgent,
            });
          }
        } else {
          result = await analyzeAsset({asset: await assets.get(assetId), actorId, financeAgent, technicalAgent});
        }
      } else {
        result = {intent: parsed.intent, message: messages[parsed.intent], path: destinations[parsed.intent], items: []};
      }

      await executions.finish(execution, 'succeeded', 'OK');
      return result;
    } catch (error) {
      await executions.finish(execution, 'failed', error instanceof AppError ? error.code : 'REMY_FAILED');
      throw error;
    }
  };
}

async function analyzeAsset({asset, actorId, financeAgent, technicalAgent}) {
  const financePromise = Promise.resolve().then(() => {
    if (!financeAgent) throw new AppError(503, 'FINANCE_AGENT_UNAVAILABLE', 'El agente financiero no está disponible.');
    return financeAgent({
      actorId,
      simulation: calculateSimulation({...asset, costs: asset.costs || []}, []),
      financialNotes: asset.details?.financialNotes || [],
    });
  });
  const technicalPromise = Promise.resolve().then(() => {
    if (!technicalAgent) throw new AppError(503, 'TECHNICAL_AGENT_UNAVAILABLE', 'El análisis técnico no está disponible.');
    return technicalAgent({actorId, assetId: asset.id, asset});
  });
  const [financeResult, technicalResult] = await Promise.allSettled([financePromise, technicalPromise]);
  const financial = financeResult.status === 'fulfilled' ? financeResult.value : null;
  const technical = technicalResult.status === 'fulfilled' ? technicalResult.value : null;
  const location = asset.details?.location;
  const locationLabel = typeof location === 'string' ? location : location?.label
    || [location?.address, location?.district, location?.canton, location?.province].filter(Boolean).join(', ');
  const reviewedAsset = {
    id: asset.id,
    title: asset.title,
    category: asset.category,
    price: asset.price,
    description: asset.summary,
    location: locationLabel || null,
    source: asset.source,
    sourceUrl: asset.sourceUrl,
  };
  const partial = !financial || !technical || technical.status === 'partial';
  return {
    intent: 'analyze',
    message: summarizeAnalysis(asset, financial, technical),
    analysis: {
      asset: reviewedAsset,
      financial: financial
        ? {status: 'succeeded', ...financial}
        : {status: 'unavailable', message: 'La revisión de costos no pudo completarse.'},
      technical: technical
        ? {status: 'succeeded', data: technical}
        : {status: 'unavailable', message: 'El análisis técnico no pudo completarse.'},
      partial,
    },
    items: [],
  };
}
