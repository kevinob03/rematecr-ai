-- Redacción natural y marcas de diseño para el catálogo de muestra.
UPDATE sources SET name='Catálogo de muestra · RemateCR AI' WHERE id='rematecr-proposal-demo';

WITH property_copy(slug,title,summary) AS (VALUES
  ('casa-ficticia-heredia-demo','Vivienda familiar con patio · San Rafael, Heredia','Vivienda de una planta con tres dormitorios, dos baños, sala y comedor integrados, cocina independiente y patio. Cuenta con cochera para dos vehículos, 240 m² de terreno y 135 m² de construcción. La ficha señala mantenimiento general bueno y espacios sociales ventilados.'),
  ('casa-demo-alajuela-02','Casa con cochera techada · Alajuela','Casa de una planta con dos dormitorios, un baño y cochera techada. La distribución incluye sala-comedor, cocina independiente y patio posterior. La ficha indica buen mantenimiento general y pintura exterior pendiente.'),
  ('casa-demo-heredia-03','Casa esquinera con patio lateral · Santa Rosa, Heredia','Vivienda en lote esquinero con tres habitaciones, dos baños y espacio para dos vehículos. Incluye sala, comedor, cocina y patio lateral. Cuenta con ventanas protegidas y cielo raso en las áreas sociales; se reporta una reparación menor de canoas pendiente.'),
  ('casa-demo-cartago-04','Casa familiar de cuatro habitaciones · Cartago','Casa con cuatro dormitorios, dos baños y patio posterior. Incluye cocina remodelada, ventilación cruzada y cuarto de pilas independiente. La ficha indica que una filtración antigua fue reparada; no se adjunta comprobante.'),
  ('casa-demo-san-jose-05','Casa compacta con jardín · San Miguel, San José','Casa de dos habitaciones, un baño y un espacio de estacionamiento. Presenta pisos cerámicos, área social integrada y jardín frontal. Se reporta desgaste en dos puertas interiores; no hay información sobre reparaciones eléctricas recientes.'),
  ('casa-demo-guanacaste-06','Casa con terraza y jardín · Curubandé, Guanacaste','Vivienda de tres dormitorios con terraza cubierta, jardín, cocina abierta y dos baños. Las habitaciones cuentan con ventiladores. Se recomienda dar mantenimiento preventivo al sellado de la terraza; el estado de la instalación eléctrica no está indicado.'),
  ('casa-demo-puntarenas-07','Casa de una planta con patio · Barranca, Puntarenas','Casa de una planta con tres habitaciones y dos baños. La distribución incluye sala-comedor, cocina con muebles y patio con zona de lavado. Se observa desgaste superficial en la pintura interior; la antigüedad del techo no está indicada.'),
  ('casa-demo-limon-08','Casa con jardín lateral · Valle La Estrella, Limón','Vivienda con dos dormitorios, un baño y jardín lateral. Tiene sala ventilada, acceso a nivel de calle y techo liviano en el área de lavado. Se reporta la reparación de una llave de agua; no se detalla el estado de la instalación pluvial.'),
  ('casa-demo-heredia-09','Casa con veranda y bodega · Barva, Heredia','Vivienda con tres dormitorios, dos baños, veranda frontal, comedor independiente, patio y espacio de bodega. La ficha indica mantenimiento parcial de pintura; no se detalla la impermeabilización del techo.'),
  ('casa-demo-alajuela-10','Casa con patio central · Grecia, Alajuela','Casa de dos habitaciones y un baño, con patio central, cocina conectada al comedor y zona de lavado separada. Se reporta desgaste en el piso de uno de los dormitorios; el estado del cableado no está indicado.'),
  ('casa-demo-san-jose-11','Casa de dos plantas con cochera doble · Curridabat, San José','Vivienda de dos niveles con cuatro dormitorios, tres baños, cochera doble, balcón y bodega. La distribución separa las áreas sociales de los dormitorios. Se reporta una grifería pendiente de reparación; no se especifica el mantenimiento del calentador.'),
  ('casa-demo-cartago-12','Casa con carport y cuarto de pilas · Tres Ríos, Cartago','Vivienda de tres dormitorios con carport, patio lateral, sala amplia, cocina con desayunador y cuarto de pilas ventilado. Se reporta que una ventana requiere ajuste; no hay información sobre tratamientos contra humedad.')
)
UPDATE assets a SET title=p.title, summary=p.summary, details=a.details - 'fictitious'
FROM property_copy p WHERE a.slug=p.slug;

WITH vehicle_copy(slug,title,summary,make,model,notes) AS (VALUES
  ('vehiculo-a','Noreva Senda LX · 2018','Sedán compacto con 86.000 km reportados, motor 1.6 L y transmisión manual. La ficha indica mantenimiento parcial y una vibración leve al frenar a baja velocidad. No se adjunta diagnóstico mecánico independiente ni historial de accidentes.','Noreva','Senda LX','Mantenimiento parcial según la ficha. No se adjuntó una inspección mecánica independiente.'),
  ('vehiculo-b','Vardel Trekka 4x2 · 2016','Pick-up de trabajo con 112.000 km reportados, motor diésel 2.4 L y transmisión manual. Se mencionan desgaste de pintura en la batea y un ruido ocasional de suspensión en caminos irregulares. No se informó el historial de accidentes ni se adjuntó diagnóstico independiente.','Vardel','Trekka 4x2','Uso de trabajo y mantenimiento incompleto según la publicación. No se adjuntó inspección mecánica independiente.'),
  ('crossover-ficticio-demo-2022','Auvira Nexa Touring · 2022','Crossover automático con 38.000 km reportados y motor 1.8 L. La ficha describe buen funcionamiento del motor y desgaste regular en las llantas. No se adjuntan facturas ni una revisión mecánica independiente; el historial de accidentes no fue informado.','Auvira','Nexa Touring','Los estados corresponden a lo indicado en el anuncio; no se adjuntó una inspección mecánica independiente.'),
  ('vehiculo-demo-pickup-03','Tavren Roca 4x4 · 2019','Pick-up diésel con 74.000 km reportados, motor 2.4 L y transmisión manual. La publicación indica uso mixto, mantenimiento parcial, llantas con desgaste medio y un rayón superficial en la batea. No se adjuntan facturas ni diagnóstico independiente.','Tavren','Roca 4x4','Servicio de aceite parcial según la publicación; no se adjuntaron facturas ni inspección independiente.'),
  ('vehiculo-demo-sedan-04','Noreva Senda E · 2017','Sedán a gasolina con 93.000 km reportados, motor 1.5 L y caja manual. Se describen mantenimiento irregular, vibración leve en ralentí y desgaste de tapicería. Los frenos se reportan en buen estado, sin comprobante de taller; los accidentes no fueron informados.','Noreva','Senda E','No se adjuntaron comprobantes de mantenimiento ni una revisión mecánica independiente.'),
  ('vehiculo-demo-hatchback-05','Elvara Mika · 2020','Hatchback automático con 49.000 km indicados y motor 1.6 L. Se reportan servicios periódicos con registros parciales y una marca superficial en una puerta. El motor y la transmisión se describen en buen estado, sin verificación independiente.','Elvara','Mika','Se declaran servicios periódicos con registros parciales. No se adjuntó valoración técnica independiente.'),
  ('vehiculo-demo-moto-06','Kavira Pulse 200 · 2021','Motocicleta urbana de 200 cc con 21.000 km reportados y transmisión manual. La ficha indica mantenimiento parcial y cambio reciente de cadena sin factura adjunta. Se reporta desgaste moderado en la llanta trasera; el estado interno del motor no está indicado.','Kavira','Pulse 200','Cambio de cadena declarado sin comprobante. No se adjuntó diagnóstico mecánico independiente.'),
  ('vehiculo-demo-suv-07','Veltra Montara · 2018','SUV familiar automática con motor 2.0 L y 88.000 km reportados. La publicación describe tres filas de asientos, servicios parciales y una fuga pequeña de aceite por revisar. El desgaste de frenos requiere confirmación; accidentes no informados.','Veltra','Montara','No se adjuntó diagnóstico ni medición de componentes. La condición corresponde a lo declarado en el anuncio.'),
  ('vehiculo-demo-van-08','Tavren Carga V2 · 2016','Van diésel de carga con 126.000 km reportados y transmisión manual. La ficha señala uso comercial y registros de mantenimiento incompletos. Se reportan rayones exteriores y desgaste en el asiento del conductor; no se detalla la compresión del motor ni el historial de accidentes.','Tavren','Carga V2','Uso comercial declarado; no se adjuntaron diagnósticos de motor ni registros completos de mantenimiento.'),
  ('vehiculo-demo-sedan-09','Noreva Senda Híbrido · 2021','Sedán híbrido automático con 41.000 km reportados. La ficha indica servicios parciales y buen estado aparente de carrocería. No hay un informe de batería híbrida; frenos, suspensión e historial de accidentes no fueron detallados.','Noreva','Senda Híbrido','No se adjuntó diagnóstico de batería ni una revisión mecánica independiente.'),
  ('vehiculo-demo-suv-10','Auvira Terra Compact · 2020','Crossover automático con motor 1.8 L y 57.000 km reportados. Se indica mantenimiento documentado hasta hace un año y desgaste moderado en las llantas delanteras. La ficha menciona inspección técnica vigente, sin documento adjunto; los accidentes no fueron informados.','Auvira','Terra Compact','La publicación indica inspección vigente y mantenimiento documentado; no se adjuntaron comprobantes para verificarlos.'),
  ('vehiculo-demo-pickup-11','Tavren Campo 4x4 · 2014','Pick-up diésel con 151.000 km reportados, motor 2.5 L y transmisión manual. La publicación señala uso de finca, corrosión superficial en el borde de la batea y una luz del tablero que se enciende ocasionalmente. El funcionamiento de motor, frenos y transmisión requiere valoración.','Tavren','Campo 4x4','La ficha recomienda una valoración independiente; no contiene diagnóstico ni registros completos de mantenimiento.')
)
UPDATE assets a SET title=v.title, summary=v.summary,
  details=(a.details - 'fictitious') || jsonb_build_object(
    'make',v.make,'model',v.model,
    'conditionReport',COALESCE(a.details->'conditionReport','{}'::jsonb) || jsonb_build_object('notes',v.notes)
  )
FROM vehicle_copy v WHERE a.slug=v.slug;

UPDATE assets SET
  contact_name='Equipo de publicaciones RemateCR', contact_phone=NULL, contact_email=NULL
WHERE source_id='rematecr-proposal-demo';

UPDATE assets SET details=jsonb_set(details,'{folioReference}','"RC-MUESTRA-0287"'::jsonb)
WHERE slug='casa-ficticia-heredia-demo' AND details ? 'folioReference';

UPDATE asset_images SET alt=trim(regexp_replace(regexp_replace(alt,'fictici[oa]s?','de muestra','gi'),'\s+',' ','g'))
WHERE alt ~* 'fictici[oa]s?';

WITH cover_map(slug,url,alt) AS (VALUES
  ('casa-ficticia-heredia-demo','/images/demo/casa-exterior.jpg','Fachada de vivienda con patio y cochera'),
  ('casa-demo-alajuela-02','/images/demo/casa-verde.jpg','Vivienda de una planta con cochera techada'),
  ('casa-demo-heredia-03','/images/demo/casa-esquina.jpg','Vivienda esquinera con patio lateral'),
  ('casa-demo-cartago-04','/images/demo/casa-azul.jpg','Vivienda familiar en Cartago'),
  ('casa-demo-san-jose-05','/images/demo/casa-minimalista.jpg','Casa compacta con jardín frontal'),
  ('casa-demo-guanacaste-06','/images/demo/casa-veranda.jpg','Vivienda con terraza cubierta'),
  ('casa-demo-puntarenas-07','/images/demo/casa-patio.jpg','Vivienda con patio posterior'),
  ('casa-demo-limon-08','/images/demo/casa-jardin.jpg','Vivienda con jardín lateral'),
  ('casa-demo-heredia-09','/images/demo/casa-porche-1.jpg','Vivienda con veranda frontal'),
  ('casa-demo-alajuela-10','/images/demo/casa-rural.jpg','Vivienda con patio central'),
  ('casa-demo-san-jose-11','/images/demo/casa-familiar.jpg','Vivienda de dos plantas'),
  ('casa-demo-cartago-12','/images/demo/casa-carport.jpg','Vivienda con carport'),
  ('vehiculo-a','/images/demo/vehiculo-a.jpg','Sedán compacto color grafito'),
  ('vehiculo-b','/images/demo/vehiculo-b.jpg','Pick-up de trabajo color blanco'),
  ('crossover-ficticio-demo-2022','/images/demo/crossover-exterior.jpg','Crossover urbano color grafito'),
  ('vehiculo-demo-pickup-03','/images/demo/pick-up-blanca.jpg','Pick-up diésel de trabajo'),
  ('vehiculo-demo-sedan-04','/images/demo/sedan-plateado.jpg','Sedán color plateado'),
  ('vehiculo-demo-hatchback-05','/images/demo/hatchback-azul.jpg','Hatchback azul'),
  ('vehiculo-demo-moto-06','/images/demo/motocicleta-roja.jpg','Motocicleta urbana roja'),
  ('vehiculo-demo-suv-07','/images/demo/suv-gris.jpg','SUV familiar gris'),
  ('vehiculo-demo-van-08','/images/demo/van-blanca.jpg','Van de carga blanca'),
  ('vehiculo-demo-sedan-09','/images/demo/sedan-azul.jpg','Sedán híbrido azul'),
  ('vehiculo-demo-suv-10','/images/demo/suv-naranja.jpg','Crossover compacto naranja'),
  ('vehiculo-demo-pickup-11','/images/demo/pick-up-verde.jpg','Pick-up verde para trabajo rural')
)
INSERT INTO asset_images(id,asset_id,url,alt,sort_order)
SELECT gen_random_uuid(),a.id,c.url,c.alt,0 FROM cover_map c
JOIN assets a ON a.slug=c.slug AND a.status='published'
WHERE NOT EXISTS(SELECT 1 FROM asset_images i WHERE i.asset_id=a.id);

WITH secondary_map(slug,url,alt) AS (VALUES
  ('casa-ficticia-heredia-demo','/images/demo/casa-sala-demo.jpg','Sala y comedor de vivienda de muestra'),
  ('casa-demo-alajuela-02','/images/demo/casa-cocina-demo.jpg','Cocina de vivienda de muestra'),
  ('casa-demo-heredia-03','/images/demo/casa-sala-demo.jpg','Sala de vivienda de muestra'),
  ('casa-demo-cartago-04','/images/demo/casa-dormitorio-demo.jpg','Dormitorio de vivienda de muestra'),
  ('casa-demo-san-jose-05','/images/demo/casa-patio-demo.jpg','Patio de vivienda de muestra'),
  ('casa-demo-guanacaste-06','/images/demo/casa-sala-demo.jpg','Sala de vivienda de muestra'),
  ('casa-demo-puntarenas-07','/images/demo/casa-cocina-demo.jpg','Cocina de vivienda de muestra'),
  ('casa-demo-limon-08','/images/demo/casa-patio-demo.jpg','Patio de vivienda de muestra'),
  ('casa-demo-heredia-09','/images/demo/casa-dormitorio-demo.jpg','Dormitorio de vivienda de muestra'),
  ('casa-demo-alajuela-10','/images/demo/casa-sala-demo.jpg','Sala de vivienda de muestra'),
  ('casa-demo-san-jose-11','/images/demo/casa-cocina-demo.jpg','Cocina de vivienda de muestra'),
  ('casa-demo-cartago-12','/images/demo/casa-patio-demo.jpg','Patio de vivienda de muestra'),
  ('vehiculo-a','/images/demo/auto-sedan-interior-demo.jpg','Interior de sedán de muestra'),
  ('vehiculo-b','/images/demo/auto-pickup-batea-demo.jpg','Batea de pick-up de muestra'),
  ('crossover-ficticio-demo-2022','/images/demo/auto-suv-interior-demo.jpg','Interior de vehículo de muestra'),
  ('vehiculo-demo-pickup-03','/images/demo/auto-pickup-batea-demo.jpg','Batea de pick-up de muestra'),
  ('vehiculo-demo-sedan-04','/images/demo/auto-sedan-interior-demo.jpg','Interior de sedán de muestra'),
  ('vehiculo-demo-hatchback-05','/images/demo/auto-sedan-interior-demo.jpg','Interior de vehículo compacto de muestra'),
  ('vehiculo-demo-moto-06','/images/demo/auto-moto-panel-demo.jpg','Tablero de motocicleta de muestra'),
  ('vehiculo-demo-suv-07','/images/demo/auto-suv-interior-demo.jpg','Interior de SUV de muestra'),
  ('vehiculo-demo-van-08','/images/demo/auto-van-carga-demo.jpg','Área de carga de van de muestra'),
  ('vehiculo-demo-sedan-09','/images/demo/auto-sedan-interior-demo.jpg','Interior de sedán de muestra'),
  ('vehiculo-demo-suv-10','/images/demo/auto-suv-interior-demo.jpg','Interior de crossover de muestra'),
  ('vehiculo-demo-pickup-11','/images/demo/auto-pickup-batea-demo.jpg','Batea de pick-up de muestra')
)
INSERT INTO asset_images(id,asset_id,url,alt,sort_order)
SELECT gen_random_uuid(),a.id,s.url,s.alt,
       (SELECT count(*)::integer FROM asset_images i WHERE i.asset_id=a.id)
FROM secondary_map s JOIN assets a ON a.slug=s.slug AND a.status='published'
WHERE (SELECT count(*) FROM asset_images i WHERE i.asset_id=a.id)<2;
