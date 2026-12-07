import { AppError } from '../services/app-error.js';

function sendImage(res, image) {
  if (!image) throw new AppError(404,'LISTING_IMAGE_NOT_FOUND','No encontramos esta fotografía.');
  res.type('image/webp').set({
    'Cache-Control':'private, no-store',
    'X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; sandbox",
  }).send(image);
}

export function createListingSubmissionController(listings) {
  return {
    async submit(req,res) {
      const result = await listings.submit(req.validated.body);
      res.status(202).json({ submission: result, message:'Recibimos tu publicación. El equipo la revisará antes de mostrarla en el catálogo.' });
    },
    async pending(req,res) {
      res.json(await listings.pending(req.validated.query));
    },
    async review(req,res) {
      const submission = await listings.review(req.validated.params.id,req.user.id,req.validated.body);
      if (!submission) throw new AppError(404,'LISTING_SUBMISSION_NOT_FOUND','No encontramos una publicación pendiente con ese folio.');
      res.json({ submission });
    },
    async preview(req,res) {
      sendImage(res,await listings.preview(req.validated.params.submissionId,req.validated.params.imageId));
    },
    async publicImage(req,res) {
      sendImage(res,await listings.publicImage(req.validated.params.id));
    },
  };
}
