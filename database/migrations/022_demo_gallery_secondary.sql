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
