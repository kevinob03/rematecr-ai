import express, { Router } from 'express';
import { createFavoritesController } from '../controllers/favorites.js';
import { createExchangeController } from '../controllers/exchange.js';
import { createExchangeService } from '../services/exchange.js';
import { createAssetController } from '../controllers/assets.js';
import { createAuditController } from '../controllers/audit.js';
import { createAuthController } from '../controllers/auth.js';
import { createCrmController } from '../controllers/crm.js';
import { createHealthController } from '../controllers/health.js';
import { createSimulationController } from '../controllers/simulations.js';
import { createImportsController } from '../controllers/imports.js';
import { createListingSubmissionController } from '../controllers/listing-submissions.js';
import { createSicopOpenDataController } from '../controllers/sicop-open-data.js';
import { createBnVentaBienesController } from '../controllers/bn-venta-bienes.js';
import { createPublicCatalogsController } from '../controllers/public-catalogs.js';
import { createIdentificationController } from '../controllers/identification.js';
import { limitLogin, limitListingSubmission } from '../middlewares/request.js';
import { validate } from '../middlewares/validate.js';
import { schemas } from './schemas.js';

export function createApiRouter({ db, config, logger, auth, assets, audit, crm, imports, listings, preferences, simulate, requireRoles, configureRoutes, sicopOpenData, bnVentaBienes, publicCatalogs, listingImages, lookupIdentification }) {
  const router = Router();
  const authController = createAuthController(auth, config);
  const assetController = createAssetController(assets);
  const crmController = createCrmController(crm);
  const importsController = createImportsController(imports);
  const listingController = createListingSubmissionController(listings);
  const sicopController = createSicopOpenDataController(sicopOpenData);
  const bnController = bnVentaBienes ? createBnVentaBienesController({bnVentaBienes, imports, imageStorage: listingImages}) : null;
  const publicCatalogsController = publicCatalogs ? createPublicCatalogsController({catalogs: publicCatalogs, imports, imageStorage: listingImages}) : null;

  router.post('/listing-submissions',limitListingSubmission(),express.json({limit:'16mb'}),
    validate({body:schemas.listingSubmission}),listingController.submit);
  router.use(express.json({limit:'600kb'}));

  router.get('/health', createHealthController(db, logger));
  router.get('/policies', authController.policies);
  router.get('/auth/acceptances', requireRoles(), authController.acceptances);
  router.get('/preferences', requireRoles('buyer'), preferences.get);
  router.put('/preferences', requireRoles('buyer'), validate({body:schemas.preferences}), preferences.save);
  router.get('/alerts', requireRoles('buyer'), validate({query:schemas.pagination}), preferences.alerts);
  router.get('/exchange-rate', validate({ query: schemas.exchange }), createExchangeController(createExchangeService()));
  router.get('/auth/identification', limitLogin(), validate({ query: schemas.identificationLookup }), createIdentificationController(lookupIdentification));
  router.post('/auth/register', limitLogin(), validate({ body: schemas.registration }), authController.register);
  router.post('/auth/recover', limitLogin(), validate({ body: schemas.recovery }), authController.recover);
  router.post('/auth/reset', limitLogin(), validate({ body: schemas.reset }), authController.reset);
  router.patch('/auth/me', requireRoles(), validate({ body: schemas.rename }), authController.rename);
  router.post('/auth/closure', requireRoles(), limitLogin(), validate({ body: schemas.closure }), authController.close);
  router.get('/auth/closures', requireRoles('admin'), validate({ query: schemas.pagination }), authController.listClosures);
  router.post('/auth/closure-status', limitLogin(), validate({ body: schemas.id }), authController.status);
  router.post('/auth/closures/:id/approve', requireRoles('admin'), validate({ params: schemas.id }), authController.approve);
  router.post('/auth/login', limitLogin(), validate({ body: schemas.login }), authController.login);
  router.get('/auth/me', requireRoles(), authController.me);
  router.post('/auth/logout', authController.logout);

  router.get('/assets', validate({ query: schemas.assets }), assetController.list);
  router.get('/media/listings/:id',validate({params:schemas.id}),listingController.publicImage);
  router.get('/listing-submissions/pending',requireRoles('admin'),validate({query:schemas.pagination}),listingController.pending);
  router.get('/listing-submissions/:submissionId/images/:imageId',requireRoles('admin'),
    validate({params:schemas.listingImageParams}),listingController.preview);
  router.patch('/listing-submissions/:id',requireRoles('admin'),
    validate({params:schemas.id,body:schemas.listingReview}),listingController.review);
  router.post('/imports/csv',requireRoles('admin'),validate({body:schemas.csvImport}),importsController.receive);
  router.get('/imports/sicop/preview',requireRoles('admin'),sicopController.preview);
  if (bnController) {
    router.get('/imports/bn-venta-bienes/preview',requireRoles('admin'),bnController.preview);
    router.post('/imports/bn-venta-bienes',requireRoles('admin'),validate({body:schemas.bnImport}),bnController.importSelected);
    router.get('/imports/:rowId/images/:imageId',requireRoles('admin'),
      validate({params:schemas.importImageParams}),bnController.pendingImage);
  }
  if (publicCatalogsController) {
    router.get('/imports/public-catalogs/:catalog/preview',requireRoles('admin'),
      validate({params:schemas.publicCatalogParams}),publicCatalogsController.preview);
    router.get('/imports/public-catalogs/:catalog/images/:itemId',requireRoles('admin'),
      validate({params:schemas.publicCatalogImageParams}),publicCatalogsController.previewImage);
    router.post('/imports/public-catalogs/:catalog',requireRoles('admin'),
      validate({params:schemas.publicCatalogParams,body:schemas.publicCatalogImport}),publicCatalogsController.importSelected);
  }
  router.get('/imports/pending/summary',requireRoles('admin'),importsController.pendingSummary);
  router.get('/imports/pending',requireRoles('admin'),validate({query:schemas.importPending}),importsController.pending);
  router.get('/imports/history',requireRoles('admin'),validate({query:schemas.pagination}),importsController.history);
  router.get('/imports/batches/:id',requireRoles('admin'),validate({params:schemas.id}),importsController.batchDetails);
  router.post('/imports/approve-selected',requireRoles('admin'),validate({body:schemas.importApproveSelected}),importsController.approveSelected);
  router.post('/imports/approve-all',requireRoles('admin'),validate({body:schemas.importApproveAll}),importsController.approveAll);
  router.post('/imports/reject-all',requireRoles('admin'),validate({body:schemas.importRejectAll}),importsController.rejectAll);
  router.patch('/imports/:id',requireRoles('admin'),validate({params:schemas.id,body:schemas.importReview}),importsController.review);
  const favorites = createFavoritesController(assets);
  router.get('/favorites', requireRoles('buyer'), validate({ query: schemas.pagination }), favorites.list);
  router.route('/favorites/:id').all(requireRoles('buyer'), validate({ params: schemas.id }))
    .get(favorites.read).put(favorites.save).delete(favorites.remove);
  router.get('/assets/:id', validate({ params: schemas.id }), assetController.get);
  router.delete('/assets/:id', requireRoles('admin'), validate({ params: schemas.id }), assetController.remove);
  router.get('/assets/:id/prices', validate({params:schemas.id,query:schemas.pagination}), assetController.history);
  router.post(
    '/simulations',
    requireRoles('buyer', 'admin'),
    validate({ body: schemas.simulation }),
    createSimulationController(simulate),
  );

  router.get(
    '/crm/requests',
    requireRoles('buyer', 'admin'),
    validate({ query: schemas.pagination }),
    crmController.list,
  );
  router.post(
    '/crm/requests',
    requireRoles('buyer'),
    validate({ body: schemas.crmCreate }),
    crmController.create,
  );
  router.get(
    '/crm/requests/:id',
    requireRoles('buyer', 'admin'),
    validate({ params: schemas.id }),
    crmController.get,
  );
  router.patch(
    '/crm/requests/:id/stage',
    requireRoles('admin'),
    validate({ params: schemas.id, body: schemas.crmStage }),
    crmController.setStage,
  );
  router.get('/audit/summary', requireRoles('admin', 'auditor'), createAuditController(audit));

  configureRoutes?.({ router, db, assets, preferences, requireRoles, simulate, validate, schemas });
  return router;
}
