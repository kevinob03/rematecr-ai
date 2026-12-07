import { AppError } from '../services/app-error.js';

export function createListingSubmissionModel(db) {
  return {
    async create({ payload, imageIds }) {
      const { rows } = await db.query(`INSERT INTO listing_submissions
        (title,category,summary,price,province,canton,district,details,contact_name,contact_phone,contact_method,contact_email,image_ids,
          photo_rights_confirmed,public_contact_confirmed,consent_version)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,$13::jsonb,$14,$15,'seller-listing-v1')
        RETURNING id,status,created_at AS "createdAt"`,
      [payload.title,payload.category,payload.summary,payload.price,payload.details.location.province,
        payload.details.location.canton,payload.details.location.district,JSON.stringify(payload.details),
        payload.contactName,payload.contactPhone,payload.contactMethod,payload.contactEmail,JSON.stringify(imageIds),
        payload.photoRightsConfirmed,payload.acceptedTerms]);
      return rows[0];
    },
    async pending({ page = 1, limit = 50 } = {}) {
      const { rows } = await db.query(`SELECT id,title,category,summary,price,province,canton,district,details,
        contact_name AS "contactName",contact_phone AS "contactPhone",contact_method AS "contactMethod",
        contact_email AS "contactEmail",image_ids AS "imageIds",consented_at AS "consentedAt",created_at AS "createdAt"
        FROM listing_submissions WHERE status='pending_review'
        ORDER BY created_at,id LIMIT $1 OFFSET $2`, [limit + 1,(page - 1) * limit]);
      return { items: rows.slice(0, limit), nextPage: rows.length > limit ? page + 1 : null };
    },
    async imageForSubmission(submissionId, imageId) {
      const { rows } = await db.query(`SELECT 1 FROM listing_submissions s
        WHERE s.id=$1 AND s.status='pending_review' AND s.image_ids @> jsonb_build_array($2::text)`, [submissionId,imageId]);
      return Boolean(rows[0]);
    },
    async publicImageExists(imageId) {
      const { rows } = await db.query(`SELECT 1 FROM asset_images i JOIN assets a ON a.id=i.asset_id
        WHERE i.id=$1 AND a.status='published' AND i.url=$2`, [imageId,`/api/v1/media/listings/${imageId}`]);
      return Boolean(rows[0]);
    },
    review(id, actorId, { action, reason }) {
      return db.transaction(async tx => {
        const { rows } = await tx.query(`SELECT * FROM listing_submissions
          WHERE id=$1 AND status='pending_review' FOR UPDATE`, [id]);
        const submission = rows[0];
        if (!submission) return null;
        let assetId = null;
        if (action === 'approve') {
          const duplicate = await tx.query(`SELECT 1 FROM assets WHERE status='published' AND category=$1
            AND lower(title)=lower($2) AND price=$3 LIMIT 1`, [submission.category,submission.title,submission.price]);
          if (duplicate.rows.length) throw new AppError(409,'POSSIBLE_DUPLICATE','Ya hay una publicación con el mismo título, categoría y precio. Revisá si corresponde a este envío.');
          await tx.query(`INSERT INTO sources(id,name,status) VALUES('seller-submissions','Publicaciones enviadas por vendedores','unverified')
            ON CONFLICT(id) DO NOTHING`);
          const created = await tx.query(`INSERT INTO assets
            (slug,title,category,summary,price,source_id,status,details,contact_name,contact_phone,contact_method,contact_email)
            VALUES($1,$2,$3,$4,$5,'seller-submissions','published',$6::jsonb,$7,$8,$9,$10) RETURNING id`,
          [`seller-${submission.id}`,submission.title,submission.category,submission.summary,submission.price,
            JSON.stringify(submission.details),submission.contact_name,submission.contact_phone,submission.contact_method,submission.contact_email]);
          assetId = created.rows[0].id;
          const imageIds = Array.isArray(submission.image_ids) ? submission.image_ids : JSON.parse(submission.image_ids);
          for (const [sortOrder, imageId] of imageIds.entries()) {
            await tx.query(`INSERT INTO asset_images(id,asset_id,url,alt,sort_order)
              VALUES($1,$2,$3,$4,$5)`, [imageId,assetId,`/api/v1/media/listings/${imageId}`,`Fotografía ${sortOrder + 1} de ${submission.title}`,sortOrder]);
          }
        }
        const status = action === 'approve' ? 'published' : 'rejected';
        const updated = await tx.query(`UPDATE listing_submissions SET status=$2,reviewed_by=$3,reviewed_at=now(),review_note=$4,asset_id=$5
          WHERE id=$1 RETURNING id,status,asset_id AS "assetId",image_ids AS "imageIds"`,
        [id,status,actorId,reason ?? null,assetId]);
        return updated.rows[0];
      });
    },
  };
}
