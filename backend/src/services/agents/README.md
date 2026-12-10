# Agentes de IA

Cada carpeta corresponde a un agente del anteproyecto. [AG-01](search/search.js), [AG-02](extract/extract.js), [AG-03](rag/rag.js), [AG-05](score/README.md), [AG-06](finance/README.md) y [AG-07](compare/compare.js) tienen servicios en el backend. Comparten transporte y validación del proveedor, con responsabilidad independiente y registro por agente. AG-02 conserva la extracción en un borrador privado para revisión administrativa. AG-03 solo recupera páginas aprobadas y valida sus citas. AG-05 devuelve «No evaluable» cuando falta evidencia para sus componentes propuestos.

| ID | Carpeta | Responsabilidad |
| --- | --- | --- |
| AG-01 | [search/](search/) | Traducir búsqueda en lenguaje natural a filtros permitidos del catálogo. |
| AG-02 | [extract/](extract/) | Extraer campos de un PDF autorizado para revisión editorial. |
| AG-03 | [rag/](rag/) | Responder sobre documentos autorizados con citas verificables. |
| AG-04 | [vision/](vision/) | Describir hallazgos visibles en imágenes autorizadas y señalar incertidumbre. |
| AG-05 | [score/](score/) | Explicar el RemateScore calculado por el servicio de negocio. |
| AG-06 | [finance/](finance/) | Explicar los importes y los supuestos calculados en la simulación. |
| AG-07 | [compare/](compare/) | Sintetizar diferencias entre bienes a partir de datos comparables. |
| AG-08 | [remy/](remy/) | Guiar la evaluación usando herramientas de lectura autorizadas. |
| AG-09 | [technical.js](technical.js) | Analizar la evidencia técnica publicada, citar hallazgos y señalar datos faltantes. |

AG-08 Remy clasifica la intención y, para el análisis de un bien, busca en el catálogo y coordina AG-06 (costos) con AG-09 (análisis técnico). Si hay varias coincidencias, pide elegir una; si uno de los análisis falla, mantiene el resultado del otro e informa que la respuesta es parcial. La respuesta incluye datos y fuente del bien.

AG-09 es un agente técnico adicional que analiza atributos estructurados y hallazgos citados de la descripción. No inspecciona fotografías ni certifica el estado mecánico/estructural. AG-04 permanece reservado hasta definir fuentes de imágenes autorizadas y los atributos visuales que se permitiría describir.
