import {parse} from 'csv-parse/sync';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {AppError} from './app-error.js';

const rowSchema=z.object({
  title:z.string().trim().min(1).max(180),
  category:z.enum(['vehicle','property']),
  summary:z.string().trim().max(1000).default(''),
  price:z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(0).max(2147483647)),
  sourceUrl:z.string().url().max(2000).refine(value=>value.startsWith('https://')),
}).strict();

export function createImportService(model,{imageStorage}={}){
  return {
    pending:model.pending,
    pendingSummary:model.pendingSummary,
    history:model.history,
    batchDetails:model.batchDetails,
    approveMany:model.approveMany,
    async rejectAll(reason,actorId){
      const result=await model.rejectAll(reason,actorId);
      if(imageStorage&&result.imageIds.length)await imageStorage.remove(result.imageIds);
      return {...result,imageIds:undefined};
    },
    async review(id,actorId,body){
      const result=await model.review(id,actorId,body);
      if(result?.status==='rejected'&&imageStorage) await imageStorage.remove(result.imageIds||[]);
      if(result&&result.status==='rejected') return {...result,imageIds:undefined};
      return result;
    },
    async pendingImage(rowId,imageId){
      if(!imageStorage||!model.pendingImageExists) return null;
      if(!await model.pendingImageExists(rowId,imageId)) return null;
      return imageStorage.read(imageId);
    },
    async receive({eventId,sourceName,actorId,csv,imageIdsByRowNumber,detailsByRowNumber}={}){
      if(Buffer.byteLength(csv)>500_000) throw new AppError(413,'CSV_TOO_LARGE','El CSV supera 500 KB.');
      let records;
      let duplicateHeaders=false;
      try{records=parse(csv,{columns(headers){
        const names=headers.map(header=>header.trim());
        duplicateHeaders=new Set(names).size!==names.length;
        if(duplicateHeaders) throw new Error('CSV_DUPLICATE_COLUMN');
        return names;
      },skip_empty_lines:true,bom:true,relax_column_count:false,trim:true,max_record_size:4000});}
      catch{
        if(duplicateHeaders) throw new AppError(422,'CSV_DUPLICATE_COLUMN','El CSV no puede repetir encabezados.');
        throw new AppError(422,'CSV_INVALID','El CSV no se pudo leer. Revisá encabezados, comillas y filas.');
      }
      const expected=['title','category','summary','price','sourceUrl'];
      if(!records.length||records.length>500||Object.keys(records[0]).sort().join()!==[...expected].sort().join()){
        throw new AppError(422,'CSV_COLUMNS','El CSV debe tener title, category, summary, price y sourceUrl, con hasta 500 filas.');
      }
      const rows=records.map((row,index)=>{
        const result=rowSchema.safeParse(row);
        if(!result.success) throw new AppError(422,'CSV_ROW_INVALID',`La fila ${index+2} tiene campos inválidos.`);
        const rowNumber=index+2;
        const supplied=detailsByRowNumber?.[rowNumber]||{};
        const description=typeof supplied.description==='string'?supplied.description.trim().slice(0,30000):'';
        const sourceDetails={};
        for(const key of [
          'informativeValue','appraisedValue','discountPercent','folioReference','location',
          'propertyType','propertyTypeLabel','landAreaM2','constructionAreaM2','condition',
          'constructionCondition','constructionConditionScope','make','model','year','mileageKm',
          'descriptionFindings','financialNotes','sourceEvidence','extractionMethod',
        ]){
          const value=supplied[key];
          if(value!==undefined&&value!==null)sourceDetails[key]=value;
        }
        const price=sourceDetails.informativeValue===undefined?result.data.price:Math.round(sourceDetails.informativeValue);
        return {...result.data,price,summary:description||result.data.summary,rowNumber,sourceDetails};
      });
      const payloadHash=createHash('sha256').update(JSON.stringify({sourceName,rows})).digest('hex');
      let staged;
      try{
        staged=await model.stage({eventId,sourceName,actorId,submissionMethod:actorId?'admin':'workflow',payloadHash,rows,imageIdsByRowNumber});
      }catch(error){
        const savedImages=Object.values(imageIdsByRowNumber||{}).flat();
        if(imageStorage&&savedImages.length) await imageStorage.remove(savedImages);
        throw error;
      }
      const stagedImages=Object.values(imageIdsByRowNumber||{}).flat();
      if(staged.replay&&imageStorage&&stagedImages.length) await imageStorage.remove(stagedImages);
      return staged;
    },
  };
}
