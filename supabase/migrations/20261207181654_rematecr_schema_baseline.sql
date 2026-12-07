-- Source: 001_initial.sql
CREATE TABLE roles (
  id text PRIMARY KEY,
  label text NOT NULL CHECK (length(btrim(label)) > 0)
);

INSERT INTO roles (id, label) VALUES
  ('buyer', 'Comprador'),
  ('admin', 'Administrador'),
  ('auditor', 'Auditor');

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  email text NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 3 AND 254),
  password_hash text NOT NULL CHECK (length(password_hash) = 60),
  role_id text NOT NULL REFERENCES roles (id),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX users_role_idx ON users (role_id);

CREATE TABLE sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > created_at),
  CHECK (revoked_at IS NULL OR revoked_at >= created_at)
);

CREATE INDEX sessions_user_idx ON sessions (user_id);
CREATE INDEX sessions_expires_idx ON sessions (expires_at);

CREATE TABLE sources (
  id text PRIMARY KEY,
  name text NOT NULL CHECK (length(btrim(name)) > 0),
  status text NOT NULL CHECK (status IN ('demo', 'verified', 'unverified')),
  is_demo boolean GENERATED ALWAYS AS (status = 'demo') STORED
);

CREATE TABLE assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (length(btrim(title)) > 0),
  category text NOT NULL CHECK (category IN ('vehicle', 'property')),
  summary text NOT NULL DEFAULT '',
  price integer NOT NULL CHECK (price >= 0),
  source_id text NOT NULL REFERENCES sources (id),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived'))
);

CREATE INDEX assets_source_idx ON assets (source_id);
CREATE INDEX assets_catalog_idx ON assets (category, title, id) WHERE status = 'published';

CREATE TABLE asset_costs (
  id text NOT NULL CHECK (length(btrim(id)) BETWEEN 1 AND 60),
  asset_id uuid NOT NULL REFERENCES assets (id) ON DELETE CASCADE,
  label text NOT NULL CHECK (length(btrim(label)) BETWEEN 1 AND 100),
  amount integer CHECK (amount >= 0),
  sort_order integer NOT NULL CHECK (sort_order >= 0),
  PRIMARY KEY (asset_id, id),
  UNIQUE (asset_id, sort_order)
);

CREATE TABLE crm_stages (
  id text PRIMARY KEY,
  label text NOT NULL CHECK (length(btrim(label)) > 0)
);

INSERT INTO crm_stages (id, label) VALUES
  ('received', 'Solicitud recibida'),
  ('reviewing', 'En revisión'),
  ('follow_up', 'Seguimiento pendiente'),
  ('attended', 'Atendida'),
  ('closed', 'Cerrada');

CREATE TABLE crm_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES assets (id),
  user_id uuid NOT NULL REFERENCES users (id),
  subject text NOT NULL CHECK (length(btrim(subject)) BETWEEN 1 AND 180),
  comment text NOT NULL DEFAULT '' CHECK (length(comment) <= 2000),
  stage text NOT NULL DEFAULT 'received' REFERENCES crm_stages (id),
  consented_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (updated_at >= created_at)
);

CREATE INDEX crm_requests_owner_order_idx ON crm_requests (user_id, updated_at DESC, id DESC);
CREATE INDEX crm_requests_board_order_idx ON crm_requests (updated_at DESC, id DESC);
CREATE INDEX crm_requests_asset_idx ON crm_requests (asset_id);
CREATE INDEX crm_requests_stage_idx ON crm_requests (stage);

CREATE TABLE crm_stage_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id uuid NOT NULL REFERENCES crm_requests (id) ON DELETE CASCADE,
  stage text NOT NULL REFERENCES crm_stages (id),
  actor_id uuid NOT NULL REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX crm_stage_history_request_order_idx ON crm_stage_history (request_id, created_at, id);
CREATE INDEX crm_stage_history_actor_idx ON crm_stage_history (actor_id);
CREATE INDEX crm_stage_history_stage_idx ON crm_stage_history (stage);


-- Source: 002_ai_executions.sql
CREATE TABLE ai_executions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_code text NOT NULL CHECK (agent_code ~ '^AG-0[1-8]$'),
  user_id uuid NOT NULL REFERENCES users (id),
  model text NOT NULL CHECK (length(model) BETWEEN 1 AND 128),
  status text NOT NULL CHECK (status IN ('in_progress', 'succeeded', 'failed')),
  result_code text,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CHECK (completed_at IS NULL OR completed_at >= started_at),
  CHECK (
    (status = 'in_progress' AND completed_at IS NULL AND result_code IS NULL)
    OR
    (status = 'succeeded' AND completed_at IS NOT NULL AND result_code IS NOT NULL AND result_code = 'OK')
    OR
    (status = 'failed' AND completed_at IS NOT NULL AND result_code IS NOT NULL AND result_code <> 'OK')
  )
);

CREATE INDEX ai_executions_user_idx ON ai_executions (user_id, started_at DESC);


-- Source: 003_accounts.sql
CREATE TABLE account_acceptances (
  user_id uuid PRIMARY KEY REFERENCES users(id),
  version text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE password_resets (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  digest text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE closure_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
  requested_at timestamptz NOT NULL DEFAULT now()
);


-- Source: 004_closure_statistics.sql
CREATE TABLE archived_crm_counts (
  stage text PRIMARY KEY REFERENCES crm_stages(id),
  requests bigint NOT NULL CHECK (requests >= 0),
  transitions bigint NOT NULL CHECK (transitions >= 0)
);

ALTER TABLE closure_requests ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE closure_requests ADD COLUMN completed_at timestamptz;
ALTER TABLE crm_stage_history ALTER COLUMN actor_id DROP NOT NULL;


-- Source: 005_favorites.sql
CREATE TABLE favorites (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  asset_id uuid NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, asset_id)
);
CREATE INDEX favorites_asset_idx ON favorites(asset_id);


-- Source: 006_opportunity_alerts.sql
CREATE TABLE buyer_preferences (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  budget integer CHECK (budget >= 0),
  alerts_enabled boolean NOT NULL DEFAULT false,
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE buyer_interests (
  user_id uuid NOT NULL REFERENCES buyer_preferences(user_id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('vehicle','property')),
  PRIMARY KEY (user_id,category)
);
CREATE TABLE asset_price_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  asset_id uuid NOT NULL REFERENCES assets(id),
  price integer NOT NULL,
  source_id text NOT NULL REFERENCES sources(id),
  observed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX price_events_asset_idx ON asset_price_events(asset_id,id DESC);
INSERT INTO asset_price_events(asset_id,price,source_id) SELECT id,price,source_id FROM assets WHERE status='published';
CREATE FUNCTION record_published_price() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status='published' AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status
     OR OLD.price IS DISTINCT FROM NEW.price OR OLD.source_id IS DISTINCT FROM NEW.source_id) THEN
    INSERT INTO asset_price_events(asset_id,price,source_id) VALUES(NEW.id,NEW.price,NEW.source_id);
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER asset_price_event AFTER INSERT OR UPDATE OF price,status,source_id ON assets
FOR EACH ROW EXECUTE FUNCTION record_published_price();
CREATE TABLE buyer_alerts (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id bigint NOT NULL REFERENCES asset_price_events(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,event_id)
);
CREATE TABLE alert_workflow_runs (
  event_key text PRIMARY KEY,
  created_count integer NOT NULL DEFAULT 0,
  executed_at timestamptz NOT NULL DEFAULT now()
);


-- Source: 007_policy_acceptances.sql
CREATE TABLE policy_acceptances (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  policy_id text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, policy_id)
);


-- Source: 008_document_drafts.sql
CREATE TABLE authorized_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  original_name text NOT NULL CHECK(length(original_name) BETWEEN 1 AND 180),
  sha256 text NOT NULL,
  page_count integer NOT NULL CHECK(page_count BETWEEN 1 AND 100),
  extracted_fields jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending_review' CHECK(status IN ('pending_review','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  UNIQUE(owner_id,sha256)
);
CREATE INDEX authorized_documents_review_idx ON authorized_documents(status,created_at);


-- Source: 009_document_text.sql
ALTER TABLE authorized_documents ADD COLUMN page_text jsonb NOT NULL DEFAULT '[]';


-- Source: 010_import_reviews.sql
CREATE TABLE import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id text NOT NULL UNIQUE,
  source_name text NOT NULL,
  created_by uuid NOT NULL REFERENCES users(id),
  status text NOT NULL DEFAULT 'pending_review' CHECK(status IN ('pending_review','reviewed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE import_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES import_batches(id) ON DELETE CASCADE,
  row_number integer NOT NULL,
  title text NOT NULL,
  category text NOT NULL CHECK(category IN ('vehicle','property')),
  summary text NOT NULL DEFAULT '',
  price integer NOT NULL CHECK(price>=0),
  source_url text NOT NULL,
  status text NOT NULL DEFAULT 'pending_review' CHECK(status IN ('pending_review','published','rejected')),
  asset_id uuid REFERENCES assets(id),
  reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  UNIQUE(batch_id,row_number)
);
CREATE INDEX import_rows_review_idx ON import_rows(status,batch_id,row_number);


-- Source: 011_source_urls.sql
ALTER TABLE sources ADD COLUMN source_url text;
ALTER TABLE sources ADD CONSTRAINT sources_source_url_https CHECK(source_url IS NULL OR source_url LIKE 'https://%');


-- Source: 012_asset_source_urls.sql
ALTER TABLE assets ADD COLUMN source_url text;
ALTER TABLE assets ADD CONSTRAINT assets_source_url_https CHECK(source_url IS NULL OR source_url LIKE 'https://%');


-- Source: 013_import_payload_hash.sql
ALTER TABLE import_batches ADD COLUMN payload_hash text NOT NULL DEFAULT '';


-- Source: 014_import_review_reason.sql
ALTER TABLE import_rows ADD COLUMN review_note text;

UPDATE import_rows
SET review_note='Motivo no registrado: decisión anterior a esta migración.'
WHERE status='rejected';

ALTER TABLE import_rows ADD CONSTRAINT import_rows_rejection_note_check
  CHECK (status <> 'rejected' OR (review_note IS NOT NULL AND length(btrim(review_note)) BETWEEN 1 AND 500));


-- Source: 015_import_batch_status.sql
UPDATE import_batches b
SET status='reviewed'
WHERE NOT EXISTS (
  SELECT 1 FROM import_rows r
  WHERE r.batch_id=b.id AND r.status='pending_review'
);


-- Source: 016_document_review_reason.sql
ALTER TABLE authorized_documents ADD COLUMN review_note text;

UPDATE authorized_documents
SET review_note='Motivo no registrado: decisión anterior a esta migración.'
WHERE status='rejected';

ALTER TABLE authorized_documents ADD CONSTRAINT authorized_documents_rejection_note_check
  CHECK (status <> 'rejected' OR (review_note IS NOT NULL AND length(btrim(review_note)) BETWEEN 1 AND 500));


-- Source: 017_import_workflow_origin.sql
ALTER TABLE import_batches ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE import_batches ADD COLUMN submission_method text NOT NULL DEFAULT 'admin'
  CHECK (submission_method IN ('admin','workflow'));
ALTER TABLE import_batches ADD CONSTRAINT import_batches_submitter_check
  CHECK ((submission_method='admin' AND created_by IS NOT NULL)
      OR (submission_method='workflow' AND created_by IS NULL));


-- Source: 018_ai_execution_provider.sql
ALTER TABLE ai_executions ADD COLUMN provider text NOT NULL DEFAULT 'unknown'
  CHECK (provider IN ('unknown','primary','backup'));


-- Source: 019_ai_execution_deepseek.sql
ALTER TABLE ai_executions DROP CONSTRAINT ai_executions_provider_check;
ALTER TABLE ai_executions ADD CONSTRAINT ai_executions_provider_check
  CHECK (provider IN ('unknown','primary','backup','deepseek'));


-- Source: 020_catalog_listings.sql
ALTER TABLE assets
  ADD COLUMN details jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN contact_name text,
  ADD COLUMN contact_phone text,
  ADD COLUMN contact_method text CHECK (contact_method IS NULL OR contact_method IN ('call', 'whatsapp')),
  ADD COLUMN contact_email text,
  ADD CONSTRAINT assets_details_object CHECK (jsonb_typeof(details) = 'object');

CREATE TABLE asset_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  url text NOT NULL CHECK (url LIKE '/images/%' OR url LIKE '/api/v1/media/listings/%'),
  alt text NOT NULL CHECK (length(btrim(alt)) BETWEEN 1 AND 240),
  sort_order integer NOT NULL CHECK (sort_order BETWEEN 0 AND 7),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(asset_id, sort_order),
  UNIQUE(asset_id, url)
);
CREATE INDEX asset_images_asset_order_idx ON asset_images(asset_id, sort_order, id);

CREATE TABLE listing_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 6 AND 180),
  category text NOT NULL CHECK (category IN ('vehicle', 'property')),
  summary text NOT NULL CHECK (length(btrim(summary)) BETWEEN 80 AND 4000),
  price integer NOT NULL CHECK (price BETWEEN 1 AND 2000000000),
  province text NOT NULL CHECK (length(btrim(province)) BETWEEN 2 AND 80),
  canton text NOT NULL CHECK (length(btrim(canton)) BETWEEN 2 AND 100),
  district text NOT NULL CHECK (length(btrim(district)) BETWEEN 2 AND 100),
  details jsonb NOT NULL CHECK (jsonb_typeof(details) = 'object'),
  contact_name text NOT NULL CHECK (length(btrim(contact_name)) BETWEEN 2 AND 120),
  contact_phone text NOT NULL CHECK (length(btrim(contact_phone)) BETWEEN 8 AND 24),
  contact_method text NOT NULL CHECK (contact_method IN ('call', 'whatsapp')),
  contact_email text NOT NULL CHECK (contact_email = lower(btrim(contact_email)) AND length(contact_email) <= 254),
  image_ids jsonb NOT NULL CHECK (jsonb_typeof(image_ids) = 'array' AND jsonb_array_length(image_ids) BETWEEN 2 AND 8),
  photo_rights_confirmed boolean NOT NULL DEFAULT true,
  public_contact_confirmed boolean NOT NULL DEFAULT true,
  consent_version text NOT NULL DEFAULT 'seller-listing-v1',
  consented_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'published', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_note text CHECK (review_note IS NULL OR length(review_note) <= 500),
  asset_id uuid REFERENCES assets(id) ON DELETE SET NULL,
  CHECK ((status = 'pending_review' AND reviewed_at IS NULL AND asset_id IS NULL)
      OR (status IN ('published', 'rejected') AND reviewed_at IS NOT NULL)),
  CHECK (status <> 'published' OR asset_id IS NOT NULL)
);
CREATE INDEX listing_submissions_review_idx ON listing_submissions(status, created_at DESC, id);

INSERT INTO sources (id, name, status) VALUES
  ('seller-submissions', 'Publicaciones enviadas por vendedores', 'unverified')
ON CONFLICT (id) DO NOTHING;


-- Source: 021_demo_inventory_images.sql
-- Portadas generadas para el inventario ficticio de demostración.
-- Cada archivo es una imagen ilustrativa creada para RemateCR AI.
WITH image_map(slug, url, alt) AS (VALUES
  ('casa-demo-alajuela-02','/images/demo/casa-verde.jpg','Casa ficticia con cochera en Alajuela'),
  ('casa-demo-heredia-03','/images/demo/casa-esquina.jpg','Casa ficticia esquinera en Heredia'),
  ('casa-demo-cartago-04','/images/demo/casa-azul.jpg','Casa ficticia familiar en Cartago'),
  ('casa-demo-san-jose-05','/images/demo/casa-minimalista.jpg','Casa compacta ficticia en San José'),
  ('casa-demo-guanacaste-06','/images/demo/casa-veranda.jpg','Casa ficticia con terraza en Guanacaste'),
  ('casa-demo-puntarenas-07','/images/demo/casa-patio.jpg','Casa ficticia con patio en Puntarenas'),
  ('casa-demo-limon-08','/images/demo/casa-jardin.jpg','Casa ficticia con jardín en Limón'),
  ('casa-demo-heredia-09','/images/demo/casa-porche-1.jpg','Casa ficticia con veranda en Heredia'),
  ('casa-demo-alajuela-10','/images/demo/casa-rural.jpg','Casa ficticia con patio central en Alajuela'),
  ('casa-demo-san-jose-11','/images/demo/casa-familiar.jpg','Casa ficticia de dos plantas en San José'),
  ('casa-demo-cartago-12','/images/demo/casa-carport.jpg','Casa ficticia con carport en Cartago'),
  ('vehiculo-demo-pickup-03','/images/demo/pick-up-blanca.jpg','Pick-up ficticia de trabajo'),
  ('vehiculo-demo-sedan-04','/images/demo/sedan-plateado.jpg','Sedán ficticio económico'),
  ('vehiculo-demo-hatchback-05','/images/demo/hatchback-azul.jpg','Hatchback ficticio urbano'),
  ('vehiculo-demo-moto-06','/images/demo/motocicleta-roja.jpg','Motocicleta ficticia urbana'),
  ('vehiculo-demo-suv-07','/images/demo/suv-gris.jpg','SUV ficticio familiar'),
  ('vehiculo-demo-van-08','/images/demo/van-blanca.jpg','Van ficticia de carga'),
  ('vehiculo-demo-sedan-09','/images/demo/sedan-azul.jpg','Sedán híbrido ficticio'),
  ('vehiculo-demo-suv-10','/images/demo/suv-naranja.jpg','Crossover ficticio compacto'),
  ('vehiculo-demo-pickup-11','/images/demo/pick-up-verde.jpg','Pick-up ficticia antigua')
), missing AS (
  SELECT a.id, m.url, m.alt
  FROM image_map m
  JOIN assets a ON a.slug = m.slug AND a.status = 'published'
  WHERE NOT EXISTS (SELECT 1 FROM asset_images i WHERE i.asset_id = a.id)
)
INSERT INTO asset_images(id, asset_id, url, alt, sort_order)
SELECT gen_random_uuid(), id, url, alt, 0 FROM missing;


-- Source: 022_demo_gallery_secondary.sql
-- Segundas vistas ilustrativas para las fichas ficticias del catálogo de muestra.
WITH image_map(slug, url, alt) AS (VALUES
  ('casa-demo-alajuela-02','/images/demo/casa-cocina-demo.jpg','Vista ilustrativa de cocina generada para la demostración'),
  ('casa-demo-heredia-03','/images/demo/casa-sala-demo.jpg','Vista ilustrativa de sala generada para la demostración'),
  ('casa-demo-cartago-04','/images/demo/casa-dormitorio-demo.jpg','Vista ilustrativa de dormitorio generada para la demostración'),
  ('casa-demo-san-jose-05','/images/demo/casa-patio-demo.jpg','Vista ilustrativa de patio generada para la demostración'),
  ('casa-demo-guanacaste-06','/images/demo/casa-sala-demo.jpg','Vista ilustrativa de sala generada para la demostración'),
  ('casa-demo-puntarenas-07','/images/demo/casa-cocina-demo.jpg','Vista ilustrativa de cocina generada para la demostración'),
  ('casa-demo-limon-08','/images/demo/casa-patio-demo.jpg','Vista ilustrativa de patio generada para la demostración'),
  ('casa-demo-heredia-09','/images/demo/casa-dormitorio-demo.jpg','Vista ilustrativa de dormitorio generada para la demostración'),
  ('casa-demo-alajuela-10','/images/demo/casa-sala-demo.jpg','Vista ilustrativa de sala generada para la demostración'),
  ('casa-demo-san-jose-11','/images/demo/casa-cocina-demo.jpg','Vista ilustrativa de cocina generada para la demostración'),
  ('casa-demo-cartago-12','/images/demo/casa-patio-demo.jpg','Vista ilustrativa de patio generada para la demostración'),
  ('vehiculo-a','/images/demo/auto-sedan-interior-demo.jpg','Vista ilustrativa del interior de un sedán ficticio'),
  ('vehiculo-b','/images/demo/auto-pickup-batea-demo.jpg','Vista ilustrativa de batea de una pick-up ficticia'),
  ('crossover-ficticio-demo-2022','/images/demo/auto-suv-interior-demo.jpg','Vista ilustrativa del interior de un vehículo ficticio'),
  ('vehiculo-demo-pickup-03','/images/demo/auto-pickup-batea-demo.jpg','Vista ilustrativa de batea de una pick-up ficticia'),
  ('vehiculo-demo-sedan-04','/images/demo/auto-sedan-interior-demo.jpg','Vista ilustrativa del interior de un sedán ficticio'),
  ('vehiculo-demo-hatchback-05','/images/demo/auto-sedan-interior-demo.jpg','Vista ilustrativa del interior de un vehículo compacto ficticio'),
  ('vehiculo-demo-moto-06','/images/demo/auto-moto-panel-demo.jpg','Vista ilustrativa del tablero de una motocicleta ficticia'),
  ('vehiculo-demo-suv-07','/images/demo/auto-suv-interior-demo.jpg','Vista ilustrativa del interior de una SUV ficticia'),
  ('vehiculo-demo-van-08','/images/demo/auto-van-carga-demo.jpg','Vista ilustrativa del área de carga de una van ficticia'),
  ('vehiculo-demo-sedan-09','/images/demo/auto-sedan-interior-demo.jpg','Vista ilustrativa del interior de un sedán ficticio'),
  ('vehiculo-demo-suv-10','/images/demo/auto-suv-interior-demo.jpg','Vista ilustrativa del interior de un crossover ficticio'),
  ('vehiculo-demo-pickup-11','/images/demo/auto-pickup-batea-demo.jpg','Vista ilustrativa de batea de una pick-up ficticia')
), pending AS (
  SELECT a.id, m.url, m.alt,
         (SELECT count(*)::integer FROM asset_images i WHERE i.asset_id = a.id) AS current_count
  FROM image_map m
  JOIN assets a ON a.slug = m.slug AND a.status = 'published'
  WHERE (SELECT count(*) FROM asset_images i WHERE i.asset_id = a.id) < 2
)
INSERT INTO asset_images(id, asset_id, url, alt, sort_order)
SELECT gen_random_uuid(), id, url, alt, current_count FROM pending;


CREATE TABLE IF NOT EXISTS schema_scripts (script_key text PRIMARY KEY,digest text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now());
INSERT INTO schema_scripts (script_key,digest) VALUES
  ('migrations/001_initial.sql','86af50313363071a2012c643bda8aa45b36319c654fd78f524ef3fe49ec5590f'),
  ('migrations/002_ai_executions.sql','25993d093141d0039db70c2b263a82e00c47746719573e31ff2b3f2d4a2354bf'),
  ('migrations/003_accounts.sql','dfb2b0d74dc6b4601b61870fef7028535129606a35a81610c28106889a69be71'),
  ('migrations/004_closure_statistics.sql','dba2839c17cbb02b5791963a77a612971db203436b5db130bcaaa61b4a52871e'),
  ('migrations/005_favorites.sql','2f505fa2d8bb16aeb4e829453f3e8cb53b3e19d19a9643d1a4dd803785c5c54d'),
  ('migrations/006_opportunity_alerts.sql','6ddb566e6f56997550686756abbbcb4f1af9e1373152329497543e90387cea4f'),
  ('migrations/007_policy_acceptances.sql','65797a4e9ba31fb4ff278c9feaca3db8b12cb6f4f685d021ca2ec45fd6244412'),
  ('migrations/008_document_drafts.sql','a0541880a7790e982268100e87378f8a2912bcd12b4f2bb5f4091d1c2258c41c'),
  ('migrations/009_document_text.sql','89babe2d4e5fe73e5b3ac825d10fbab7ec9b2f8364c4743e4759d68bc0fe2333'),
  ('migrations/010_import_reviews.sql','3e3dc0ef6f75551693831c787b8019a1c4a6cf345ce29268e361f72632e5b319'),
  ('migrations/011_source_urls.sql','c8cddd9f39e8edb44a48a1782600a2e4b71313330f8461d434eb0cdeaec0316f'),
  ('migrations/012_asset_source_urls.sql','2b83f40b0002100959fe695b7de20b182cc1447259c6f843cb1914b53b75cd5f'),
  ('migrations/013_import_payload_hash.sql','f98f73fb07b848d52bc4211a47bea7145c227124b497b58c8c7df790531d8123'),
  ('migrations/014_import_review_reason.sql','d9e633532e142e0279edfb3c7288a13e805bca9eab05a87b1e5af5023bbda26c'),
  ('migrations/015_import_batch_status.sql','5296aac9a331a69c2f537223c9261e3d0467d33f3263ce7a13144596f1954150'),
  ('migrations/016_document_review_reason.sql','4fc14f58b0abe3f1fe0d8079d9b372b0deb0fab8a9c83dbc92dfcfa1c35ca210'),
  ('migrations/017_import_workflow_origin.sql','78e9c05627fa475c053976d8f333011df638c32006fc895034131dad3a0adff0'),
  ('migrations/018_ai_execution_provider.sql','f6f55c89634ada4e96128e6dc2934a03b7384f7b795c1ef10e71912708eda736'),
  ('migrations/019_ai_execution_deepseek.sql','af5ee7ed90a0617f9110d595e50ba9972ca8bee36ea4d62b1c21c2e882ca4c6b'),
  ('migrations/020_catalog_listings.sql','ab65091df85fb9deacef6b98402aed022af04d1f99151dcc842a6853563d71f7'),
  ('migrations/021_demo_inventory_images.sql','e233734928ab6effddfa656d88c07ce1a9d7c01a90454c5cd1f369b3ba00a6e1'),
  ('migrations/022_demo_gallery_secondary.sql','ebf75e882ac54e5e105ad8f7dae17f232ff1fda594778eb425fd2b50cab4a729');
DO $rls$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END
$rls$;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;