-- Relaciona cada fila de importación con sus imágenes guardadas localmente.
-- Los archivos físicos viven en .local/listing-images/<image_id>.webp y se
-- publican como /api/v1/media/listings/<image_id> al aprobar la fila.
CREATE TABLE IF NOT EXISTS import_row_images (
  row_id uuid NOT NULL REFERENCES import_rows(id) ON DELETE CASCADE,
  image_id uuid NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  PRIMARY KEY (row_id, image_id)
);
CREATE INDEX IF NOT EXISTS import_row_images_row_idx ON import_row_images(row_id, sort_order);
