import {createCcssPublicCatalogService} from './ccss-public-catalog.js';
import {createBancoPopularPublicCatalogService} from './banco-popular-public-catalog.js';

export function createPublicCatalogServices(options = {}) {
  const ccss = createCcssPublicCatalogService(options.ccss);
  ccss.sourceName = 'CCSS · Catálogo de propiedades';
  ccss.eventPrefix = 'ccss';

  const bancoPopular = createBancoPopularPublicCatalogService(options.bancoPopular);
  bancoPopular.sourceName = 'Banco Popular · Bienes Adjudicados';
  bancoPopular.eventPrefix = 'banco-popular';

  return {
    ccss,
    'banco-popular': bancoPopular,
  };
}
