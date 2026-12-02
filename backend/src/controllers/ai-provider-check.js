import { checkAiProvider } from '../services/ai-provider-check.js';

export function createAiProviderCheckController({ config, fetchImpl }) {
  return async (_req, res, next) => {
    try {
      res.json(await checkAiProvider({ config, fetchImpl }));
    } catch (error) {
      next(error);
    }
  };
}
