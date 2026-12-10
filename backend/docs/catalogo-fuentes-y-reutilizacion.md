# Fuentes de datos del catálogo

Revisado el 7 de diciembre de 2026. Este documento separa el catálogo de demostración de cualquier inventario real y define qué fuentes pueden evaluarse para RemateCR AI.

## Estado actual

- El catálogo local de demostración inicia vacío; los bienes deben provenir de una fuente autorizada o de publicaciones revisadas.
- La importación CSV y la revisión administrativa ya funcionan; una importación no publica bienes hasta que una persona administradora la aprueba.
- El formulario de vendedor recibe propiedades y vehículos completos con 2–8 fotos, registra la autorización y deja el envío en revisión. El administrador puede aprobarlo o rechazarlo con motivo; solo las aprobaciones aparecen en el catálogo.
- Las fotos de ejemplo son imágenes generadas para RemateCR AI y se identifican como ficticias. Las fotos cargadas se optimizan a WebP y se guardan en `.local/listing-images`, fuera del frontend.
- No se han recibido publicaciones reales de vendedores ni se han cargado registros reales del Banco Nacional o del Poder Judicial. El almacenamiento de fotos aún es local, no apto para producción con disco efímero.
- No se han publicado anuncios reales en el catálogo.
- Kevin informa que un encargado del BN autorizó verbalmente el uso de sus datos. Los términos publicados de BN Venta de Bienes requieren autorización expresa y por escrito para otros usos. Para el trabajo académico, sin publicación pública, se implementó una integración acotada: lee los listados de propiedades y vehículos y guarda localmente solo la foto principal de cada bien seleccionado, sin datos de contacto; todo queda pendiente de revisión administrativa antes de entrar al catálogo. No debe usarse para republicar el catálogo del BN fuera de ese alcance.

## Opciones ordenadas

1. **Envío de bienes por quien los ofrece.** Propietarios, agencias o entidades aportan el anuncio y las imágenes, y aceptan términos claros que permitan publicarlos en RemateCR. Conservamos el registro de consentimiento y el origen.
2. **Edictos judiciales oficiales de remate.** El Boletín Judicial es la publicación oficial para consulta pública y contiene edictos y remates. Se pueden estructurar datos del acto oficial con referencia a la publicación. Antes de automatizar la extracción hay que validar una ruta de acceso estable y las condiciones aplicables; se aplicará minimización de datos personales. No se reutilizarán fotos de terceros sin una licencia o autorización que las cubra.
3. **Conjuntos del Portal Nacional de Datos Abiertos.** Reutilizar solo conjuntos cuya ficha indique licencia de uso y reúso compatible; comprobar que contengan anuncios vigentes de vehículos o propiedades. El portal nacional no equivale a una API de inventario inmobiliario.
4. **Catálogos bancarios.** Usar solo un feed/API o licencia que permita expresamente la extracción, almacenamiento, presentación pública y uso de imágenes.

## Controles necesarios por ficha

- Fuente y referencia original; fecha/hora de consulta y última verificación.
- Estado: borrador, pendiente de revisión, publicado, vencido o retirado.
- Campos faltantes se mantienen vacíos; IA no infiere precio, condición, ubicación, gravámenes ni vigencia.
- Las fichas derivadas de avisos judiciales se etiquetan como informativas, no como certificación registral ni asesoría legal.
- No exponer nombres, identificaciones u otros datos personales del edicto que no sean necesarios para identificar y verificar el remate.
- Imágenes propias, enviadas por el anunciante con permiso, o con licencia que permita republicación. Sin imágenes autorizadas se muestra un marcador neutro.
- Revisión administrativa antes de publicar y mecanismo para corregir o retirar anuncios.

## Viabilidad técnica observada

El Observatorio de Compra Pública ofrece archivos mensuales ZIP con CSV de SICOP y los actualiza diariamente. Se implementó en **Importaciones** una consulta administrativa de solo lectura que filtra remates abiertos, muestra el número de procedimiento, estado, apertura y líneas publicadas, y enlaza a la búsqueda oficial en SICOP. Mantiene los resultados en memoria por 30 minutos; no crea anuncios ni descarga fotos.

La comprobación del archivo de diciembre de 2026 encontró un remate abierto de un lote mixto de vehículos y microscopios. No encontró una ficha de propiedad apta para el catálogo. El monto del cartel corresponde al procedimiento y no se toma como precio individual del vehículo. Por eso el resultado aparece como referencia pendiente de revisión, no como anuncio. Los carteles deben confirmar el bien individual, precio, condición, vigencia e imágenes antes de preparar publicaciones.

El servicio `bn-venta-bienes` consulta los listados públicos de BN Venta de Bienes (propiedades y vehículos), normaliza título, código, categoría, precio entero en colones, ubicación, descuento y enlace a la ficha, y los deja seleccionables desde Importaciones. Al importar genera el mismo CSV de staging que el flujo existente, con caché de 10 minutos, deduplicación por URL y revisión humana por fila. Además descarga la foto principal de cada bien desde los hosts permitidos, la convierte a WebP con `sharp` (máx. ~1280 px y 1,2 MB) y la guarda localmente; la foto solo se publica en el catálogo cuando el administrador aprueba la fila y se elimina si la rechaza. No visita las fichas de detalle ni copia nombres, correos o teléfonos.

El sitio oficial del Boletín Judicial redirige sus consultas a Nexus.PJ; no se integró una API no documentada. Para bienes de instituciones, el archivo abierto de SICOP permite encontrar candidatos, pero la herramienta no replica los detalles ni las imágenes del cartel. La importación CSV existente sigue disponible para datos autorizados y revisión humana.

## Fuentes consultadas

- [Boletín Judicial del Poder Judicial](https://boletinjudicial.poder-judicial.go.cr/)
- [Nexus.PJ](https://nexuspj.poder-judicial.go.cr/)
- [Descargas SICOP del Observatorio de Compra Pública](https://www.observatoriocomprapublica.go.cr/descargas-sicop/)
- [Consulta pública de procedimientos SICOP](https://www.sicop.go.cr/app/module/bid/public/tenders)
- [Ley 6683, artículo 75 (WIPO Lex)](https://www.wipo.int/wipolex/es/legislation/details/11316)
- [Manual del Poder Judicial sobre remates: datos del edicto y minimización de datos](https://secretariacorte.poder-judicial.go.cr/index.php/informacion-general/documentos-interes?download=53806%3Amanual-de-procedimientos-relacionado-con-el-tramite-de-remates&start=30#page=8)
- [Portal Nacional de Datos Abiertos: uso y reúso](https://datosabiertos.gob.go.cr/about)
- [Términos de BN Venta de Bienes](https://s3.amazonaws.com/bnbienes-prod-bucket/bienes_web_downloadable_contents/reglamento_subasta/000/000/001/original/Terminos_generalidades_de_la__venta_y_condiciones_del_sitio_Web_y_App.pdf?1712677024=)
