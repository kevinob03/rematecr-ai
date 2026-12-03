# Fuentes de datos del catálogo

Revisado el 3 de diciembre de 2026. Este documento separa el catálogo de demostración de cualquier inventario real y define qué fuentes pueden evaluarse para RemateCR AI.

## Estado actual

- El catálogo de la aplicación contiene bienes ficticios de demostración.
- La importación CSV y la revisión administrativa ya funcionan; una importación no publica bienes hasta que una persona administradora la aprueba.
- No se han cargado registros reales del Banco Nacional ni del Poder Judicial.
- Kevin informa que un encargado del BN autorizó verbalmente el uso de sus datos. Los términos publicados de BN Venta de Bienes requieren autorización expresa y por escrito para otros usos; por eso no se implementará ni activará extracción o republicación de sus fichas y fotos con base solo en esa conversación.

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

El sitio oficial del Boletín Judicial redirige la consulta del día y las búsquedas anteriores a Nexus.PJ. La página de Nexus consultada carga una aplicación cliente y no ofrece una API pública documentada en la información pública revisada. Un intento de acceso directo a la ruta `/api/search` respondió 404 desde este entorno; no se tomará una ruta interna no documentada como una integración estable.

Por tanto, no se marca una conexión automática como completada. La importación existente permite cargar datos autorizados por CSV y mantenerlos en revisión. Un adaptador desde el Boletín se implementará cuando se valide una descarga pública repetible o un mecanismo oficial de consulta que no requiera credenciales ni evada controles de acceso.

## Fuentes consultadas

- [Boletín Judicial del Poder Judicial](https://boletinjudicial.poder-judicial.go.cr/)
- [Nexus.PJ](https://nexuspj.poder-judicial.go.cr/)
- [Ley 6683, artículo 75 (WIPO Lex)](https://www.wipo.int/wipolex/es/legislation/details/11316)
- [Manual del Poder Judicial sobre remates: datos del edicto y minimización de datos](https://secretariacorte.poder-judicial.go.cr/index.php/informacion-general/documentos-interes?download=53806%3Amanual-de-procedimientos-relacionado-con-el-tramite-de-remates&start=30#page=8)
- [Portal Nacional de Datos Abiertos: uso y reúso](https://datosabiertos.gob.go.cr/about)
- [Términos de BN Venta de Bienes](https://s3.amazonaws.com/bnbienes-prod-bucket/bienes_web_downloadable_contents/reglamento_subasta/000/000/001/original/Terminos_generalidades_de_la__venta_y_condiciones_del_sitio_Web_y_App.pdf?1712677024=)
