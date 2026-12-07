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
