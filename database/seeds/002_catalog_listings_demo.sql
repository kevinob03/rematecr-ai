-- Fotografías ilustrativas generadas para la presentación; no describen bienes reales.
INSERT INTO assets
  (id,slug,title,category,summary,price,source_id,status,details,contact_name,contact_phone,contact_method,contact_email)
VALUES
  ('8bc03336-95d8-4a7c-a441-33e59c34c5a3','casa-ficticia-heredia-demo','Casa ficticia de una planta · Heredia','property',
   'Vivienda ficticia de una planta con sala y comedor integrados, tres dormitorios y patio. La descripción, las medidas, el avalúo y las fotografías se crearon únicamente para la demostración de RemateCR AI.',
   48500000,'rematecr-proposal-demo','published',
   '{"location":{"province":"Heredia","canton":"San Rafael","district":"Los Ángeles"},"propertyType":"house","bedrooms":3,"bathrooms":2,"parking":2,"landAreaM2":240,"constructionAreaM2":135,"condition":"good","features":["Sala y comedor integrados","Patio","Cochera para dos vehículos","Cocina independiente"],"appraisedValue":56000000,"discountPercent":13.4,"folioReference":"FOLIO-DEMO-PROP-01","fictitious":true}'::jsonb,
   'Contacto de demostración','0000-0000','call','demo@rematecr.invalid'),
  ('8bc03336-95d8-4a7c-a441-33e59c34c5a4','crossover-ficticio-demo-2022','Crossover urbano ficticio · 2022','vehicle',
   'Vehículo ficticio tipo crossover para mostrar los detalles de una publicación: motor a gasolina, transmisión automática, 38.000 km y equipamiento básico. No corresponde a una unidad real ni a una marca comercial.',
   8900000,'rematecr-proposal-demo','published',
   '{"location":{"province":"San José","canton":"Montes de Oca","district":"San Pedro"},"make":"Marca ficticia","model":"Crossover urbano demo","year":2022,"mileageKm":38000,"fuel":"gasoline","transmission":"automatic","bodyType":"suv","color":"Grafito","condition":"good","engineCc":1800,"features":["Aire acondicionado","Cámara de reversa ilustrativa","Vidrios eléctricos"],"fictitious":true}'::jsonb,
   'Contacto de demostración','0000-0000','whatsapp','demo@rematecr.invalid')
ON CONFLICT (id) DO NOTHING;

INSERT INTO asset_images(id,asset_id,url,alt,sort_order) VALUES
  ('b7a1b2dd-3c01-4b31-9c0d-5b002d0b1101','8bc03336-95d8-4a7c-a441-33e59c34c5a3','/images/demo/casa-exterior.jpg','Fotografía ficticia del exterior de una casa de demostración',0),
  ('b7a1b2dd-3c01-4b31-9c0d-5b002d0b1102','8bc03336-95d8-4a7c-a441-33e59c34c5a3','/images/demo/casa-interior.jpg','Fotografía ficticia de la sala y comedor de una casa de demostración',1),
  ('b7a1b2dd-3c01-4b31-9c0d-5b002d0b1103','8bc03336-95d8-4a7c-a441-33e59c34c5a4','/images/demo/crossover-exterior.jpg','Fotografía generada de un vehículo ficticio de demostración',0),
  ('b7a1b2dd-3c01-4b31-9c0d-5b002d0b1104','8bc03336-95d8-4a7c-a441-33e59c34c5a4','/images/demo/crossover-interior.jpg','Fotografía generada del interior de un vehículo ficticio de demostración',1)
ON CONFLICT (id) DO NOTHING;
