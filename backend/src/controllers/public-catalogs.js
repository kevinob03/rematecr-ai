import {randomUUID} from 'node:crypto';
import {AppError} from '../services/app-error.js';

function getCatalog(catalogs, id) {
  const catalog = catalogs?.[id];
  if (!catalog) throw new AppError(404, 'PUBLIC_CATALOG_NOT_FOUND', 'No encontramos ese catálogo público.');
  return catalog;
}

function sendPreviewImage(res, image) {
  if (!image) throw new AppError(404, 'PUBLIC_CATALOG_IMAGE_NOT_FOUND', 'No encontramos la fotografía de esta ficha.');
  res.type('image/webp').set({
    'Cache-Control': 'private, max-age=60',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  }).send(image);
}

export function createPublicCatalogsController({catalogs, imports, imageStorage}) {
  return {
    async preview(req, res) {
      const {catalog: catalogId} = req.validated.params;
      res.json(await getCatalog(catalogs, catalogId).preview());
    },
    async previewImage(req, res) {
      const {catalog: catalogId, itemId} = req.validated.params;
      const catalog = getCatalog(catalogs, catalogId);
      sendPreviewImage(res, await catalog.previewImage(itemId));
    },
    async importSelected(req, res) {
      const {catalog: catalogId} = req.validated.params;
      const {ids} = req.validated.body;
      const catalog = getCatalog(catalogs, catalogId);
      const {csv, items} = await catalog.buildCsv(ids);
      const itemDetails = await catalog.fetchItemDetails(items);
      const imageGroups = imageStorage && typeof catalog.fetchImages === 'function'
        ? await catalog.fetchImages(items)
        : items.map(() => []);
      const savedGroups = [];
      const imageIdsByRowNumber = {};
      const detailsByRowNumber = Object.fromEntries(itemDetails.map((details, index) => {
        const rowNumber = index + 2;
        const location = {
          ...(items[index].location ? {label: items[index].location} : {}),
          ...(details.location || {}),
        };
        return [rowNumber, {
          ...details,
          location,
          sourceEvidence: {
            ...(details.sourceEvidence || {}),
            sourceUrl: items[index].sourceUrl,
            sourceRecordId: items[index].itemId,
          },
        }];
      }));

      try {
        for (const [index, buffers] of imageGroups.entries()) {
          if (!buffers.length) continue;
          const imageIds = await imageStorage.saveBuffers(buffers);
          savedGroups.push(imageIds);
          imageIdsByRowNumber[index + 2] = imageIds;
        }
        const result = await imports.receive({
          eventId: catalog.eventPrefix + '-' + randomUUID(),
          sourceName: catalog.sourceName,
          actorId: req.user.id,
          csv,
          imageIdsByRowNumber,
          detailsByRowNumber,
        });
        res.status(202).json({
          ...result,
          importedItems: items.map((item, index) => ({
            code: item.code,
            title: item.title,
            category: item.category,
            price: itemDetails[index]?.informativeValue ?? item.price,
            sourceUrl: item.sourceUrl,
            imageCount: imageGroups[index]?.length ?? 0,
          })),
        });
      } catch (error) {
        const savedImages = savedGroups.flat();
        if (imageStorage && savedImages.length) await imageStorage.remove(savedImages);
        throw error;
      }
    },
  };
}
