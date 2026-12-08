import {AppError} from '../services/app-error.js';

export function createImportsController(imports){
  return {
    async receive(req,res){
      res.status(202).json(await imports.receive({...req.validated.body,actorId:req.user.id}));
    },
    async pending(req,res){
      res.json(await imports.pending(req.validated.query));
    },
    async pendingSummary(req,res){
      res.json(await imports.pendingSummary());
    },
    async history(req,res){
      res.json(await imports.history(req.validated.query));
    },
    async batchDetails(req,res){
      const batch=await imports.batchDetails(req.validated.params.id);
      if(!batch) throw new AppError(404,'IMPORT_BATCH_NOT_FOUND','No encontramos esa importación.');
      res.json({batch});
    },
    async review(req,res){
      const result=await imports.review(req.validated.params.id,req.user.id,req.validated.body);
      if(!result) throw new AppError(404,'IMPORT_ROW_NOT_FOUND','No encontramos esa fila pendiente.');
      res.json({row:result});
    },
    async approveSelected(req,res){
      res.json(await imports.approveMany(req.validated.body.ids,req.user.id));
    },
    async approveAll(req,res){
      res.json(await imports.approveMany(null,req.user.id));
    },
    async rejectAll(req,res){
      res.json(await imports.rejectAll(req.validated.body.reason,req.user.id));
    },
  };
}
