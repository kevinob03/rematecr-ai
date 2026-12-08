ALTER TABLE public.import_rows
  ADD COLUMN source_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD CONSTRAINT import_rows_source_details_object
    CHECK (jsonb_typeof(source_details) = 'object');
