import {AppError} from '../services/app-error.js';

async function publishPendingImport(tx,row,actorId){
  const duplicate=await tx.query(`SELECT id FROM assets WHERE status='published' AND category=$1
    AND lower(title)=lower($2) AND price=$3 LIMIT 1`,[row.category,row.title,row.price]);
  if(duplicate.rows.length) return {skipped:true,id:row.id,title:row.title,reason:'POSSIBLE_DUPLICATE'};
  await tx.query(`INSERT INTO sources(id,name,status) VALUES($1,$2,'verified')
    ON CONFLICT(id) DO NOTHING`,['import-'+row.batch_id,row.source_name]);
  const sourceDetails=row.source_details&&typeof row.source_details==='object'?row.source_details:{};
  const {rows:created}=await tx.query(`INSERT INTO assets(slug,title,category,summary,price,source_id,source_url,status,details)
    VALUES($1,$2,$3,$4,$5,$6,$7,'published',$8::jsonb) RETURNING id`,
    ['import-'+row.id,row.title,row.category,row.summary,row.price,'import-'+row.batch_id,row.source_url,JSON.stringify(sourceDetails)]);
  const assetId=created[0].id;
  const {rows:rowImages}=await tx.query(`SELECT image_id,sort_order FROM import_row_images
    WHERE row_id=$1 ORDER BY sort_order`,[row.id]);
  for(const image of rowImages) await tx.query(`INSERT INTO asset_images(id,asset_id,url,alt,sort_order)
    VALUES($1,$2,$3,$4,$5)`,[image.image_id,assetId,`/api/v1/media/listings/${image.image_id}`,
      `Fotografía ${image.sort_order+1} de ${row.title}`,image.sort_order]);
  await tx.query('UPDATE import_rows SET status=$2,asset_id=$3,reviewed_by=$4,reviewed_at=now(),review_note=NULL WHERE id=$1',
    [row.id,'published',assetId,actorId]);
  return {id:row.id,title:row.title,status:'published',assetId};
}

const STAGED_IMAGE_IDS = `(SELECT COALESCE(jsonb_agg(i.image_id ORDER BY i.sort_order),'[]'::jsonb) FROM import_row_images i WHERE i.row_id=r.id)`;

export function createImportsModel(db){
  return {
    pendingImageExists(rowId,imageId){
      return db.query(`SELECT 1 FROM import_row_images WHERE row_id=$1 AND image_id=$2`,[rowId,imageId])
        .then(({rows})=>Boolean(rows[0]));
    },
    async stage({eventId,sourceName,actorId,submissionMethod,payloadHash,rows,imageIdsByRowNumber={}}){
      return db.transaction(async tx=>{
        const batch=await tx.query(`INSERT INTO import_batches(event_id,source_name,created_by,submission_method,payload_hash)
          VALUES($1,$2,$3,$4,$5) ON CONFLICT(event_id) DO NOTHING RETURNING id`,[eventId,sourceName,actorId,submissionMethod,payloadHash]);
        if(!batch.rows.length){
          const prior=await tx.query('SELECT id,created_by,submission_method,payload_hash FROM import_batches WHERE event_id=$1',[eventId]);
          if(prior.rows[0].created_by!==actorId||prior.rows[0].submission_method!==submissionMethod||prior.rows[0].payload_hash!==payloadHash){
            throw new AppError(409,'IMPORT_EVENT_CONFLICT','Este identificador de envío ya se usó con otros datos. Generá una nueva importación.');
          }
          const results=await tx.query('SELECT id,status FROM import_rows WHERE batch_id=$1 ORDER BY row_number',[prior.rows[0].id]);
          return {batchId:prior.rows[0].id,rows:results.rows,replay:true};
        }
        const batchId=batch.rows[0].id;
        for(const row of rows){
          const {rows:created}=await tx.query(`INSERT INTO import_rows(batch_id,row_number,title,category,summary,price,source_url,source_details)
            VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb) RETURNING id`,
            [batchId,row.rowNumber,row.title,row.category,row.summary,row.price,row.sourceUrl,JSON.stringify(row.sourceDetails||{})]);
          const imageIds=imageIdsByRowNumber[row.rowNumber]||[];
          for(const [sortOrder,imageId] of imageIds.entries()) await tx.query(`INSERT INTO import_row_images(row_id,image_id,sort_order)
            VALUES($1,$2,$3)`,[created[0].id,imageId,sortOrder]);
        }
        const staged=await tx.query('SELECT id,status FROM import_rows WHERE batch_id=$1 ORDER BY row_number',[batchId]);
        return {batchId,rows:staged.rows,replay:false};
      });
    },
    async pending({page=1,limit=50,category,search}={}){
      const {rows}=await db.query(`SELECT r.id,r.row_number AS "rowNumber",r.title,r.category,r.summary,r.price,
        r.source_url AS "sourceUrl",b.source_name AS "sourceName",b.submission_method AS "submissionMethod",r.batch_id AS "batchId",
        ${STAGED_IMAGE_IDS} AS "imageIds"
        FROM import_rows r JOIN import_batches b ON b.id=r.batch_id
        WHERE r.status='pending_review'
          AND ($3::text IS NULL OR r.category=$3)
          AND ($4::text IS NULL OR strpos(lower(r.title||' '||b.source_name||' '||coalesce(r.summary,'')),lower($4))>0)
        ORDER BY b.created_at,r.row_number LIMIT $1 OFFSET $2`,
        [limit+1,(page-1)*limit,category||null,search?.trim()||null]);
      return {items:rows.slice(0,limit),nextPage:rows.length>limit?page+1:null};
    },
    async pendingSummary(){
      const {rows}=await db.query(`SELECT count(*)::int AS "all",
        (count(*) FILTER (WHERE category='property'))::int AS property,
        (count(*) FILTER (WHERE category='vehicle'))::int AS vehicle
        FROM import_rows WHERE status='pending_review'`);
      return rows[0];
    },
    async history({page=1,limit=20}={}){
      const {rows}=await db.query(`SELECT b.id,b.source_name AS "sourceName",b.status,b.submission_method AS "submissionMethod",b.created_at AS "createdAt",
          count(r.id)::int AS "totalRows",
          (count(r.id) FILTER (WHERE r.status='pending_review'))::int AS "pendingRows",
          (count(r.id) FILTER (WHERE r.status='published'))::int AS "publishedRows",
          (count(r.id) FILTER (WHERE r.status='rejected'))::int AS "rejectedRows",
          max(r.reviewed_at) AS "lastReviewedAt"
        FROM import_batches b LEFT JOIN import_rows r ON r.batch_id=b.id
        GROUP BY b.id ORDER BY b.created_at DESC,b.id DESC LIMIT $1 OFFSET $2`,
        [limit+1,(page-1)*limit]);
      return {items:rows.slice(0,limit),nextPage:rows.length>limit?page+1:null};
    },
    async batchDetails(batchId){
      const batch=await db.query(`SELECT id,source_name AS "sourceName",status,submission_method AS "submissionMethod",created_at AS "createdAt"
        FROM import_batches WHERE id=$1`,[batchId]);
      if(!batch.rows[0]) return null;
      const {rows}=await db.query(`SELECT r.id,r.row_number AS "rowNumber",r.title,r.category,r.summary,r.price,
          r.source_url AS "sourceUrl",r.status,r.review_note AS "reviewNote",r.reviewed_at AS "reviewedAt",u.name AS "reviewedBy",r.asset_id AS "assetId",
          ${STAGED_IMAGE_IDS} AS "imageIds"
        FROM import_rows r LEFT JOIN users u ON u.id=r.reviewed_by
        WHERE r.batch_id=$1 ORDER BY r.row_number`,[batchId]);
      return {...batch.rows[0],items:rows};
    },
    review(id,actorId,{approve,reason}){
      return db.transaction(async tx=>{
        const {rows}=await tx.query(`SELECT r.*,b.source_name FROM import_rows r JOIN import_batches b ON b.id=r.batch_id
          WHERE r.id=$1 AND r.status='pending_review' FOR UPDATE OF r`,[id]);
        const row=rows[0];
        if(!row) return null;
        let assetId=null;
        if(approve){
          const result=await publishPendingImport(tx,row,actorId);
          if(result.skipped) throw new AppError(409,'POSSIBLE_DUPLICATE','Esta fila puede ser duplicada. Revisala antes de aprobarla.');
          assetId=result.assetId;
        }
        await tx.query('UPDATE import_rows SET status=$2,asset_id=$3,reviewed_by=$4,reviewed_at=now(),review_note=$5 WHERE id=$1',
          [id,approve?'published':'rejected',assetId,actorId,reason??null]);
        const {rows:pending}=await tx.query("SELECT 1 FROM import_rows WHERE batch_id=$1 AND status='pending_review' LIMIT 1",[row.batch_id]);
        if(!pending.length) await tx.query("UPDATE import_batches SET status='reviewed' WHERE id=$1",[row.batch_id]);
        const {rows:stagedImages}=approve?{rows:[]}:await tx.query(
          'SELECT image_id FROM import_row_images WHERE row_id=$1 ORDER BY sort_order',[id]);
        return {id,status:approve?'published':'rejected',assetId,reviewNote:reason??null,
          imageIds:stagedImages.map(image=>image.image_id)};
      });
    },
    async approveMany(ids,actorId){
      return db.transaction(async tx=>{
        const selected=ids
          ? await tx.query(`SELECT r.*,b.source_name FROM import_rows r JOIN import_batches b ON b.id=r.batch_id
              WHERE r.id=ANY($1::uuid[]) AND r.status='pending_review' ORDER BY b.created_at,r.row_number FOR UPDATE OF r`,[ids])
          : await tx.query(`SELECT r.*,b.source_name FROM import_rows r JOIN import_batches b ON b.id=r.batch_id
              WHERE r.status='pending_review' ORDER BY b.created_at,r.row_number FOR UPDATE OF r`);
        const approved=[];const skipped=[];const batchIds=new Set();
        for(const row of selected.rows){
          batchIds.add(row.batch_id);
          const result=await publishPendingImport(tx,row,actorId);
          if(result.skipped) skipped.push(result); else approved.push(result);
        }
        const batches=[...batchIds];
        if(batches.length) await tx.query(`UPDATE import_batches b SET status='reviewed'
          WHERE b.id=ANY($1::uuid[]) AND NOT EXISTS(
            SELECT 1 FROM import_rows r WHERE r.batch_id=b.id AND r.status='pending_review'
          )`,[batches]);
        return {approvedCount:approved.length,skippedCount:skipped.length,selectedCount:selected.rows.length};
      });
    },
    async rejectAll(reason,actorId){
      return db.transaction(async tx=>{
        const {rows}=await tx.query(`SELECT id,batch_id FROM import_rows
          WHERE status='pending_review' ORDER BY batch_id,row_number FOR UPDATE`);
        const ids=rows.map(row=>row.id);
        if(!ids.length)return {rejectedCount:0,selectedCount:0,imageIds:[]};
        const {rows:imageRows}=await tx.query(`SELECT image_id FROM import_row_images
          WHERE row_id=ANY($1::uuid[]) ORDER BY row_id,sort_order`,[ids]);
        await tx.query(`UPDATE import_rows SET status='rejected',asset_id=NULL,reviewed_by=$2,reviewed_at=now(),review_note=$3
          WHERE id=ANY($1::uuid[])`,[ids,actorId,reason]);
        const batchIds=[...new Set(rows.map(row=>row.batch_id))];
        await tx.query(`UPDATE import_batches b SET status='reviewed'
          WHERE b.id=ANY($1::uuid[]) AND NOT EXISTS(
            SELECT 1 FROM import_rows r WHERE r.batch_id=b.id AND r.status='pending_review'
          )`,[batchIds]);
        return {rejectedCount:ids.length,selectedCount:ids.length,imageIds:imageRows.map(row=>row.image_id)};
      });
    },
  };
}
