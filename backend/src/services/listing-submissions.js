import { AppError } from './app-error.js';

export function createListingSubmissionService(model, imageStorage) {
  return {
    async submit(payload) {
      const imageIds = await imageStorage.saveDataUrls(payload.images);
      try {
        return await model.create({ payload, imageIds });
      } catch (error) {
        await imageStorage.remove(imageIds);
        throw error;
      }
    },
    pending: model.pending,
    async review(id, actorId, body) {
      const result = await model.review(id, actorId, body);
      if (!result) return null;
      if (result.status === 'rejected') await imageStorage.remove(result.imageIds);
      return result;
    },
    async preview(submissionId, imageId) {
      if (!await model.imageForSubmission(submissionId,imageId)) return null;
      const image = await imageStorage.read(imageId);
      if (!image) throw new AppError(410,'LISTING_IMAGE_EXPIRED','La imagen de esta solicitud ya no está disponible.');
      return image;
    },
    async publicImage(imageId) {
      if (!await model.publicImageExists(imageId)) return null;
      const image = await imageStorage.read(imageId);
      if (!image) throw new AppError(404,'LISTING_IMAGE_NOT_FOUND','No encontramos esta fotografía.');
      return image;
    },
  };
}
