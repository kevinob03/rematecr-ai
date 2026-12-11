# Fuentes de datos del catálogo

Revisado el 10 de diciembre de 2026. Este documento separa el catálogo local de demostración del inventario obtenido desde fuentes, y define controles para evaluarlas en RemateCR AI.

## Estado actual

- El catálogo local de demostración inicia vacío; los bienes deben provenir de una fuente autorizada o de publicaciones revisadas.
- La importación CSV y la revisión administrativa ya funcionan; una importación no publica bienes hasta que una persona administradora la aprueba.
- El formulario de vendedor recibe propiedades y vehículos completos con 2–8 fotos, registra la autorización y deja el envío en revisión. El administrador puede aprobarlo o rechazarlo con motivo; solo las aprobaciones aparecen en el catálogo.
- Las fotos de ejemplo son imágenes generadas para RemateCR AI y se identifican como ficticias. Las fotos cargadas se optimizan a WebP y se guardan en `.local/listing-images`, fuera del frontend.
- Hay dos fichas de propiedades del BN guardadas en Supabase para la demostración académica; se consultaron sus fichas de detalle y se guardaron atributos, descripción, citas de origen y campos no informados. No se importaron datos de contacto.
- El catálogo local de demostración continúa sin bienes ficticios. El almacenamiento local de las fotos importadas no es apto para producción con disco efímero.
- Kevin informa que un encargado del BN autorizó verbalmente el uso de sus datos. Los términos publicados de BN Venta de Bienes requieren autorización expresa y por escrito para otros usos. El adaptador está limitado al flujo académico con revisión administrativa; antes de publicar el servicio o reutilizar imágenes fuera del alcance confirmado se debe documentar el permiso y su alcance.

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

El servicio `bn-venta-bienes` consulta los listados públicos del BN, normaliza título, código, categoría, precio, ubicación, descuento y enlace, y deja los bienes seleccionables desde Importaciones. Para cada selección, consulta la ficha individual y extrae descripción, valores informativo/avalúo, folio, áreas y otros atributos solo cuando aparecen; guarda evidencia con cita, URL y fecha, además de observaciones explícitas sobre riesgos e importes condicionados. Al importar genera staging con deduplicación y revisión humana por fila. Si la imagen principal viene de un host permitido, la convierte a WebP y la guarda localmente; se publica solo al aprobar la fila y se elimina al rechazarla. No copia nombres, correos ni teléfonos. El parser y los límites están documentados en [Método de extracción por fuente](metodo-extraccion-fuentes.md).

El sitio oficial del Boletín Judicial redirige sus consultas a Nexus.PJ; no se integró una API no documentada. Para bienes de instituciones, el archivo abierto de SICOP permite encontrar candidatos, pero la herramienta no replica los detalles ni las imágenes del cartel. La importación CSV existente sigue disponible para datos autorizados y revisión humana.

Desde el 11 de diciembre de 2026, **CCSS** y **Banco Popular** también cuentan con adaptadores separados en Importaciones y usan la misma cola de revisión. La implementación, los estados que bloquean importación, los datos conservados y las acciones manuales están descritos en [Catálogos públicos para Importaciones](catalogos-publicos-importacion.md). BCR no se habilitó porque el sitio consultado bloqueó la automatización con protección anti-bot; no se intentó evadirla.

## Fuentes consultadas

- [Boletín Judicial del Poder Judicial](https://boletinjudicial.poder-judicial.go.cr/)
- [Nexus.PJ](https://nexuspj.poder-judicial.go.cr/)
- [Descargas SICOP del Observatorio de Compra Pública](https://www.observatoriocomprapublica.go.cr/descargas-sicop/)
- [Consulta pública de procedimientos SICOP](https://www.sicop.go.cr/app/module/bid/public/tenders)
- [Ley 6683, artículo 75 (WIPO Lex)](https://www.wipo.int/wipolex/es/legislation/details/11316)
- [Manual del Poder Judicial sobre remates: datos del edicto y minimización de datos](https://secretariacorte.poder-judicial.go.cr/index.php/informacion-general/documentos-interes?download=53806%3Amanual-de-procedimientos-relacionado-con-el-tramite-de-remates&start=30#page=8)
- [Portal Nacional de Datos Abiertos: uso y reúso](https://datosabiertos.gob.go.cr/about)
- [Términos de BN Venta de Bienes](https://s3.amazonaws.com/bnbienes-prod-bucket/bienes_web_downloadable_contents/reglamento_subasta/000/000/001/original/Terminos_generalidades_de_la__venta_y_condiciones_del_sitio_Web_y_App.pdf?1712677024=)
