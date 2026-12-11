# ADR-0002: La IA analiza evidencia, pero las decisiones de publicación y cuenta son humanas

- Estado: Aceptado
- Fecha: 2026-12-11
- Decide: Kevin Ortiz Bolaños, responsable del proyecto

## Contexto

RemateCR usa IA para explicar comparaciones, generar resúmenes técnicos y responder consultas sobre bienes o documentos autorizados. Los datos de catálogo pueden estar incompletos, variar con la fuente o describir propiedades/vehículos con impacto económico. Una salida del modelo puede equivocarse y no constituye peritaje ni confirmación jurídica.

## Decisión

- La IA puede resumir o explicar los campos recibidos y debe conservar los límites y la procedencia disponibles.
- Un dato no informado debe seguir marcado como ausente; el modelo no puede convertirlo en un hecho.
- La IA no aprueba/rechaza importaciones, no publica o retira bienes, no adjudica compras, no determina crédito ni ejecuta una baja de cuenta.
- Una persona administradora aprueba importaciones y publicaciones; los usuarios deciden qué consulta realizar y cómo usar el resultado.
- El análisis no reemplaza inspección profesional ni asesoría legal/financiera.

## Alternativas descartadas

- Permitir que la IA apruebe o publique un bien automáticamente: una inferencia incorrecta podría hacer pública una ficha no autorizada o engañosa.
- Usar el resultado como evaluación técnica definitiva: las fichas no siempre contienen evidencia suficiente y el sistema no inspecciona los bienes.

## Consecuencias

Se conserva una revisión humana antes de que una importación pase al catálogo público. Esto reduce la automatización, pero permite corregir errores y verificar las fuentes. La persona usuaria sigue siendo responsable de verificar información material con la entidad de origen y profesionales competentes.

## Cómo se verifica

Revisar los endpoints de importación y aprobación en `backend/src/routes/api.js`, `backend/src/controllers/imports.js` y `backend/src/services/imports.js`; los endpoints se protegen por rol y la importación queda en estado pendiente. Revisar los contratos de salida de los agentes en `backend/src/services/agents/` y la evidencia de fuente guardada en los adaptadores de catálogo.
