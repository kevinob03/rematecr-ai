import { extname, join, resolve } from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { createPreferencesModel } from './models/preferences.js';
import { createPreferencesService } from './services/preferences.js';
import { createPreferencesController } from './controllers/preferences.js';
import { createRequireRoles } from './middlewares/auth.js';
import { handleErrors, notFound } from './middlewares/errors.js';
import { requestContext, requireAllowedOrigin } from './middlewares/request.js';
import { createAssetModel } from './models/assets.js';
import { createAuditModel } from './models/audit.js';
import { createAuthModel } from './models/auth.js';
import { createCrmModel } from './models/crm.js';
import { createApiRouter } from './routes/api.js';
import { createAssetService } from './services/assets.js';
import { createAuditService } from './services/audit.js';
import { createAuthService } from './services/auth.js';
import { createAccountMailer } from './services/account-mail.js';
import { createCrmService } from './services/crm.js';
import { createSimulator } from './services/simulations.js';
import { createImportsModel } from './models/imports.js';
import { createImportService } from './services/imports.js';
import { createWorkflowRouter } from './routes/workflows.js';
import { createListingSubmissionModel } from './models/listing-submissions.js';
import { createListingSubmissionService } from './services/listing-submissions.js';
import { createListingImageStorage } from './services/listing-images.js';
import { createSicopOpenDataService } from './services/sicop-open-data.js';
import { createBnVentaBienesService } from './services/bn-venta-bienes.js';
import { createPublicCatalogServices } from './services/public-catalogs.js';
import { createHaciendaIdentificationService } from './services/hacienda-identification.js';
import { repositoryRoot } from './config/env.js';

export function createApp({ db, config, staticDir, listingStorageDir, logger = console, configureRoutes, mailer = createAccountMailer(config) }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy ?? false);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: { upgradeInsecureRequests: config.secureCookies ? [] : null },
    },
    strictTransportSecurity: config.secureCookies ? undefined : false,
  }));

  const lookupIdentification = createHaciendaIdentificationService();
  const auth = createAuthService(createAuthModel(db), config, { ...mailer, lookupIdentification }, logger);
  const assets = createAssetService(createAssetModel(db));
  const audit = createAuditService(createAuditModel(db));
  const crm = createCrmService(createCrmModel(db));
  const preferenceService = createPreferencesService(createPreferencesModel(db));
  const preferences = createPreferencesController(preferenceService);
  const listingImages = createListingImageStorage(listingStorageDir ?? join(repositoryRoot, '.local', 'listing-images'));
  const imports = createImportService(createImportsModel(db), {imageStorage: listingImages});
  const listings = createListingSubmissionService(createListingSubmissionModel(db),listingImages);
  app.use('/api/v1/internal/workflows', createWorkflowRouter({
    token: config.workflowToken,
    preferences,
    imports,
  }));

  app.use(
    '/api/v1',
    requestContext,
    requireAllowedOrigin(config.allowedOrigins ?? []),
    createApiRouter({
      db, config, logger, auth, assets, audit, crm, imports, listings, preferences: { ...preferences, service: preferenceService },
      sicopOpenData: createSicopOpenDataService(),
      bnVentaBienes: createBnVentaBienesService(),
      publicCatalogs: createPublicCatalogServices(),
      lookupIdentification,
      listingImages,
      simulate: createSimulator(assets),
      requireRoles: createRequireRoles(auth),
      configureRoutes,
    }),
    notFound,
  );
  app.use('/api', requestContext, notFound);

  if (staticDir) {
    const frontendDir = resolve(staticDir);
    app.use(express.static(frontendDir));
    app.get('/{*path}', (req, res, next) => {
      if (extname(req.path) || !req.accepts('html')) return next();
      return res.sendFile(resolve(frontendDir, 'index.html'));
    });
  }

  app.use(notFound);
  app.use(handleErrors(logger));
  return app;
}
