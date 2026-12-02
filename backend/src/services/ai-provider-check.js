import { z } from 'zod';
import { AppError } from './app-error.js';
import { requestStructured } from './agents/provider.js';

const checkSchema = z.strictObject({ connected: z.literal(true) });

export async function checkAiProvider({ config, fetchImpl }) {
  if (!config) throw new AppError(503, 'AI_NOT_CONFIGURED', 'No hay proveedores de IA configurados.');
  const attempts = [];
  const result = await requestStructured({
    config,
    fetchImpl,
    schema: checkSchema,
    instruction: 'Return only valid JSON with the property connected set to true.',
    data: { check: 'RemateCR AI connectivity check. Synthetic data only.' },
    onProviderAttempt: provider => attempts.push({ id: provider.id, model: provider.model }),
  });
  return { connected: result.connected, provider: attempts.at(-1), attempts };
}
