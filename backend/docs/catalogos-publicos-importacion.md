# Catálogos públicos para Importaciones

Actualizado: 11 de diciembre de 2026.

## Flujo compartido

Las fuentes se consultan desde **Importaciones**. Cada adaptador prepara una vista previa; la selección se envía al mismo lote de revisión que el CSV y BN. Ninguna fuente publica bienes directamente. La publicación ocurre después de la aprobación administrativa por fila y del control de duplicados ya existente.

No se inventan valores para campos ausentes. Se conservan el enlace de la fuente, la fecha de extracción y evidencia de los campos publicados. La consulta omite datos de contacto. Las fotografías se convierten a WebP y se asocian a la importación pendiente; si se rechaza una fila, se eliminan con el flujo actual.

No se añadieron tablas, migraciones ni variables de entorno para estas integraciones.

## CCSS

Fuente: [Catálogo oficial de propiedades de la CCSS](https://www.ccss.sa.cr/index.php/assets/propiedades).

- El adaptador consulta los catálogos IVM y Activos / SEM que aparecen en esa página.
- La vista previa lee tipo, ubicación, precio base, texto de la tarjeta, estado e imagen publicada.
- El portal no entrega un enlace individual de ficha en la tarjeta que se esté usando. Por eso el origen se conserva como el catálogo oficial y el identificador de registro/catálogo queda en la evidencia técnica.
- Se importan únicamente fichas que tengan un indicador visible de venta actual y precio válido. “Próximamente en venta” y estados no confirmados quedan deshabilitados.
- En la consulta realizada el 11 de diciembre de 2026 aparecieron 62 fichas; todas mostraban “Próximamente en venta”. Esas 62 se pueden consultar, pero ninguna se debe presentar como disponible ni importar mientras la fuente siga indicando ese estado.
- Las imágenes se obtienen bajo demanda desde el host oficial, se validan, se redimensionan y se guardan solo en el flujo de importación/revisión.

## Banco Popular

Fuente: [Bienes adjudicados del Banco Popular](https://srv.bancopopular.fi.cr/Wb_BA_SharepointU/).

- Se consultan categorías publicadas por el catálogo: finca, casa, local comercial, lote, vehículo, bodega, apartamento y parqueo.
- La vista previa recorre como máximo dos páginas por categoría. El resultado informa qué categorías/páginas no respondieron para no ocultar una consulta incompleta.
- Solo se pueden importar filas que la propia ficha marque “En Venta” y que publiquen un precio de venta positivo.
- Después de seleccionar, el backend vuelve a consultar la ficha individual y conserva su descripción y URL de origen. “Precio Real” se registra como nota con esa etiqueta; no se afirma que sea un valor de avalúo.
- La descripción elimina números de VIN/chasis/serie, identificadores de motor reconocibles y posibles datos de contacto. La fuente original queda enlazada para que la persona administradora pueda revisarla.
- Si la tarjeta publica una imagen incrustada, se extrae como imagen, se convierte y pasa por la revisión existente. No se consulta información privada del sitio.
- La fuente puede cambiar su estructura o disponibilidad. Los errores parciales se muestran como advertencias y se pueden volver a consultar.

Referencia de condiciones de venta: [Condiciones y requisitos para bienes adjudicados](https://www.bancopopular.fi.cr/wp-content/uploads/2026/10/Condiciones-de-Venta-Bienes-Adjudicados-version-Octubre-2026.pdf).

## Fuentes que no se habilitaron

- **BCR:** el portal oficial entrega páginas con contenido dinámico y respondió con protección anti-bot a las consultas automatizadas revisadas. No se intenta evadir esa protección. Para integrarlo se necesita un mecanismo oficial permitido, un feed/API o un formato de descarga autorizado.
- **SICOP:** ya existe una consulta independiente de procedimientos abiertos. SICOP sirve como referencia del procedimiento y no se convierte automáticamente en un anuncio de vehículo o propiedad.

## Seguridad y uso

- Los destinos de red están fijados en los adaptadores; la selección del navegador envía identificadores del registro, nunca URLs arbitrarias para que el servidor las consulte.
- Los endpoints requieren rol administrador, aplican límites de tamaño/selección y tiempo de espera, y conservan la aprobación manual.
- Las vistas previas se cachean temporalmente; la disponibilidad/precio debe confirmarse en la publicación original antes de aprobar.
- Las fotos quedan en .local/listing-images en desarrollo. El disco local actual no constituye almacenamiento duradero de producción.
- La autorización comunicada para BN no se extiende automáticamente a CCSS o Banco Popular. Antes de publicar datos o imágenes a público general, confirmar las condiciones de reutilización y el alcance permitido para cada fuente. Este proyecto mantiene los registros en revisión interna.

## Recorrido manual pendiente

1. Reiniciar el backend para cargar las nuevas rutas.
2. Entrar como administrador y abrir **Importaciones → CCSS**. Confirmar la cantidad que devuelve la fuente y que los estados “Próximamente en venta” no permitan seleccionar ni importar.
3. Abrir **Importaciones → Banco Popular**. Confirmar que las categorías, estados, importabilidad e imágenes coincidan con las fichas originales.
4. Seleccionar un solo bien que diga “En Venta”, importarlo y revisar en **Filas pendientes** la descripción, el precio, la imagen y el enlace original. Rechazarlo al terminar la verificación.
5. Revisar las condiciones de reutilización de la fuente antes de aprobar públicamente cualquier bien.
