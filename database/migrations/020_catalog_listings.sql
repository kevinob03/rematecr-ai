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
