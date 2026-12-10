import {randomUUID} from 'node:crypto';
import {AppError} from '../services/app-error.js';

function sendImage(res, image) {
  if (!image) throw new AppError(404, 'IMPORT_IMAGE_NOT_FOUND', 'No encontramos esta fotografía.');
  res.type('image/webp').set({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  }).send(image);
}

/**
 * Integración académica acotada con BN Venta de Bienes.
 * La imagen principal de cada bien se guarda localmente como WebP y solo se
 * publica cuando el administrador aprueba la fila; al rechazarla se elimina.
 */
export function createBnVentaBienesController({bnVentaBienes, imports, imageStorage}) {
  return {
    async preview(_req, res) {
      res.json(await bnVentaBienes.preview());
    },
    async importSelected(req, res) {
      const {urls} = req.validated.body;
      const {csv, items} = await bnVentaBienes.buildCsv(urls);
      const itemDetails=await bnVentaBienes.fetchItemDetails(items);
      const rows = items.map((item, index) => ({...item, rowNumber: index + 2}));
      const imageGroups = imageStorage && typeof bnVentaBienes.fetchImages === 'function'
        ? await bnVentaBienes.fetchImages(rows)
        : rows.map(() => []);
      const savedGroups = [];
      const imageIdsByRowNumber = {};
      const detailsByRowNumber = Object.fromEntries(itemDetails.map((details,index)=>[index+2,{
        ...details,
        location: {
          ...(items[index].location ? {label: items[index].location} : {}),
          ...(details.location || {}),
        },
        extractionMethod: 'bn-detail-evidence-v1',
      }]));
      try {
        for (const [index, buffers] of imageGroups.entries()) {
          if (!buffers.length) continue;
          const imageIds = await imageStorage.saveBuffers(buffers);
          savedGroups.push(imageIds);
          imageIdsByRowNumber[rows[index].rowNumber] = imageIds;
        }
        const result = await imports.receive({
          eventId: `bn-${randomUUID()}`,
          sourceName: 'BN Venta de Bienes',
          actorId: req.user.id,
          csv,
          imageIdsByRowNumber,
          detailsByRowNumber,
        });
        res.status(202).json({...result, importedItems: items.map((item,index) => ({
          code: item.code,
          title: item.title,
          category: item.category,
          price: itemDetails[index]?.informativeValue??item.price,
          appraisedValue: itemDetails[index]?.appraisedValue??null,
          sourceUrl: item.sourceUrl,
          imageCount: imageGroups[index]?.length ?? 0,
        }))});
      } catch (error) {
        const savedImages = savedGroups.flat();
        if (imageStorage && savedImages.length) await imageStorage.remove(savedImages);
        throw error;
      }
    },
    async pendingImage(req, res) {
      sendImage(res, await imports.pendingImage(req.validated.params.rowId, req.validated.params.imageId));
    },
  };
}
