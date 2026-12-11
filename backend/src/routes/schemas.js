import { z } from 'zod';
import { CRM_STAGES } from '../services/crm.js';

function pageNumber(fallback, max) {
  return z.string()
    .regex(/^[1-9][0-9]*$/)
    .optional()
    .transform((value) => Number(value ?? fallback))
    .pipe(z.number().int().min(1).max(max));
}

const paging = {
  page: pageNumber(1, 10_000),
  limit: pageNumber(50, 100),
};
const priceFilter = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().int().max(2147483647)).optional();
const listingLocation = z.strictObject({
  province:z.string().trim().min(2).max(80),
  canton:z.string().trim().min(2).max(100),
  district:z.string().trim().min(2).max(100),
});
const featureList = z.array(z.string().trim().min(2).max(80)).min(1).max(12);
const propertyDetails = z.strictObject({
  location:listingLocation,
  propertyType:z.enum(['house','apartment','land','commercial','farm','other']),
  bedrooms:z.number().int().min(0).max(30),
  bathrooms:z.number().min(0).max(30),
  parking:z.number().int().min(0).max(30),
  landAreaM2:z.number().positive().max(100000000),
  constructionAreaM2:z.number().min(0).max(100000000),
  condition:z.enum(['new','excellent','good','needs_repairs','project']),
  features:featureList,
  appraisedValue:z.number().int().positive().max(2000000000).optional(),
  discountPercent:z.number().min(0).max(100).optional(),
  folioReference:z.string().trim().max(100).optional(),
});
const vehicleDetails = z.strictObject({
  location:listingLocation,
  make:z.string().trim().min(1).max(80),
  model:z.string().trim().min(1).max(100),
  year:z.number().int().min(1950).max(new Date().getFullYear()+2),
  mileageKm:z.number().int().min(0).max(3000000),
  fuel:z.enum(['gasoline','diesel','hybrid','electric','lpg','other']),
  transmission:z.enum(['manual','automatic','cvt','other']),
  bodyType:z.enum(['sedan','hatchback','suv','pickup','van','truck','motorcycle','other']),
  color:z.string().trim().min(2).max(50),
  condition:z.enum(['new','excellent','good','fair','needs_repairs']),
  engineCc:z.number().int().positive().max(20000).optional(),
  features:featureList,
  conditionReport:z.strictObject({
    engine:z.enum(['reported_good','reported_fair','reported_poor','not_reported']),
    transmission:z.enum(['reported_good','reported_fair','reported_poor','not_reported']),
    brakes:z.enum(['reported_good','reported_fair','reported_poor','not_reported']),
    tires:z.enum(['reported_good','reported_fair','reported_poor','not_reported']),
    maintenance:z.enum(['documented','partial','none_reported','not_reported']),
    accidentHistory:z.enum(['seller_reports_none','seller_reports_accident','not_reported']),
    inspection:z.enum(['seller_reports_current','seller_reports_expired','not_reported']),
    knownIssues:z.string().trim().min(2).max(1200),
    notes:z.string().trim().min(20).max(1200),
  }),
});
const submissionCommon = {
  title:z.string().trim().min(6).max(180),
  summary:z.string().trim().min(80).max(4000),
  price:z.number().int().min(1).max(2000000000),
  contactName:z.string().trim().min(2).max(120),
  contactPhone:z.string().trim().regex(/^(?:\+506[ -]?)?[2-8][0-9]{3}[ -]?[0-9]{4}$/),
  contactMethod:z.enum(['call','whatsapp']),
  contactEmail:z.string().trim().toLowerCase().max(254).email(),
  images:z.array(z.string().regex(/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/).max(1800000)).min(2).max(8),
  photoRightsConfirmed:z.literal(true),
  acceptedTerms:z.literal(true),
};
const listingSubmission = z.discriminatedUnion('category', [
  z.strictObject({...submissionCommon,category:z.literal('property'),details:propertyDetails}),
  z.strictObject({...submissionCommon,category:z.literal('vehicle'),details:vehicleDetails}),
]);

function newPassword() {
  return z.string().min(12).max(72).refine(value => Buffer.byteLength(value) <= 72);
}

export const schemas = {
  listingSubmission,
  listingImageParams:z.strictObject({submissionId:z.string().uuid(),imageId:z.string().uuid()}),
  listingReview:z.strictObject({
    action:z.enum(['approve','reject']),
    reason:z.string().trim().min(1).max(500).optional(),
  }).refine(({action,reason})=>action!=='reject'||Boolean(reason),{message:'Indicá el motivo del rechazo.',path:['reason']}),
  csvImport:z.strictObject({eventId:z.string().regex(/^[a-zA-Z0-9:_-]{1,120}$/),sourceName:z.string().trim().min(1).max(120),csv:z.string().min(1).max(500000)}),
  bnImport:z.strictObject({
    urls:z.array(z.string().trim().url().max(2000).refine(value=>value.startsWith('https://ventadebienes.bncr.fi.cr/'),{message:'La URL debe pertenecer a BN Venta de Bienes.'})).max(500).optional(),
  }).strict(),
  publicCatalogParams:z.strictObject({
    catalog:z.enum(['ccss','banco-popular']),
  }),
  publicCatalogImageParams:z.strictObject({
    catalog:z.enum(['ccss','banco-popular']),
    itemId:z.string().regex(/^[a-z0-9:_-]{1,120}$/i),
  }),
  publicCatalogImport:z.strictObject({
    ids:z.array(z.string().trim().min(1).max(120)).min(1).max(30)
      .refine(ids=>new Set(ids).size===ids.length,{message:'No repitas bienes en la selección.'}),
  }),
  importImageParams:z.strictObject({rowId:z.string().uuid(),imageId:z.string().uuid()}),
  importReview:z.strictObject({
    approve:z.boolean(),
    reason:z.string().trim().min(1).max(500).optional(),
  }).refine(({approve,reason})=>approve||Boolean(reason),{message:'Indicá el motivo del rechazo.',path:['reason']}),
  importApproveSelected:z.strictObject({
    ids:z.array(z.string().uuid()).min(1).max(100).refine(ids=>new Set(ids).size===ids.length),
  }),
  importApproveAll:z.strictObject({}),
  importRejectAll:z.strictObject({reason:z.string().trim().min(1).max(500)}),
  importPending:z.strictObject({...paging,
    category:z.enum(['property','vehicle']).optional(),
    search:z.string().trim().max(120).optional(),
  }),
  workflowEvent: z.strictObject({ eventId: z.string().regex(/^[a-zA-Z0-9:_-]{1,120}$/) }),
  documentReview: z.strictObject({
    status:z.enum(['approved','rejected']),
    reason:z.string().trim().min(1).max(500).optional(),
  }).refine(({status,reason})=>status!=='rejected'||Boolean(reason),{message:'Indicá el motivo del rechazo.',path:['reason']}),
  preferences: z.strictObject({
    budget: z.number().int().min(0).max(2147483647).nullable(),
    categories: z.array(z.enum(['vehicle','property'])).max(2).refine(v => new Set(v).size === v.length),
    alertsEnabled: z.boolean(),
  }),
  exchange: z.strictObject({ amount: z.string().regex(/^\d{1,12}$/).transform(Number) }),
  identificationLookup: z.strictObject({ identification: z.string().regex(/^\d{9,12}$/) }).strict(),
  registration: z.object({
    name: z.string().trim().min(1).max(120),
    identification: z.string().regex(/^\d{9,12}$/),
    identificationMode: z.enum(['hacienda','manual']),
    email: z.string().trim().toLowerCase().max(254).email(),
    password: newPassword(),
    accepted: z.literal(true),
    version: z.literal('cuenta-v4'),
    terms: z.literal('terminos-demo-v2'),
    privacy: z.literal('privacidad-demo-v3'),
  }).strict(),
  recovery: z.object({ email: z.string().trim().toLowerCase().max(254).email() }).strict(),
  reset: z.object({ token: z.string().regex(/^[a-zA-Z0-9_-]{43}$/), password: newPassword() }).strict(),
  rename: z.object({ name: z.string().trim().min(1).max(120) }).strict(),
  closure: z.object({ password: z.string().min(1).max(72).refine(p => Buffer.byteLength(p) <= 72), confirmed: z.literal(true) }).strict(),
  id: z.object({ id: z.string().uuid() }).strict(),
  login: z.object({
    email: z.string().trim().toLowerCase().max(254).email(),
    password: z.string().min(1).max(72).refine((password) => Buffer.byteLength(password) <= 72),
  }).strict(),
  assets: z.object({
    ...paging,
    category: z.enum(['vehicle', 'property']).optional(),
    search: z.string().trim().max(120).optional(),
    minPrice: priceFilter,
    maxPrice: priceFilter,
  }).strict().refine(f => f.minPrice === undefined || f.maxPrice === undefined || f.minPrice <= f.maxPrice),
  pagination: z.object(paging).strict(),
  simulation: z.object({
    assetId: z.string().uuid(),
    costs: z.array(z.object({
      id: z.string().trim().min(1).max(64),
      amount: z.number().int().nonnegative().max(2_000_000_000).nullable(),
    }).strict()).max(35),
  }).strict(),
  crmCreate: z.object({
    assetId: z.string().uuid(),
    subject: z.string().trim().min(1).max(180),
    comment: z.string().trim().max(2_000).default(''),
    consent: z.literal(true),
  }).strict(),
  crmStage: z.object({ stage: z.enum(CRM_STAGES) }).strict(),
};
