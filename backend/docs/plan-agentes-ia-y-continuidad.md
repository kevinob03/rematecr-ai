# Plan de agentes de IA y continuidad de RemateCR

Este plan se elaboró a partir de la conversación del profesor del 7 de diciembre de 2026. La transcripción completa está en [transcripcion-audio-profesor.md](transcripcion-audio-profesor.md). La conversación contiene propuestas de diseño, no requisitos definitivos ni políticas verificadas de entidades bancarias.

## Idea central

RemateCR debe coordinar varios agentes especializados desde un orquestador. El comprador recibe una explicación unificada con datos comprobables, ventajas, riesgos, requisitos y datos faltantes, pero conserva la decisión final.

## Agentes propuestos

| Agente | Responsabilidad | Estado en el proyecto |
| --- | --- | --- |
| Financiero | Presupuesto, costo total, riesgos económicos y viabilidad preliminar. | AG-06 existe; falta ampliar el uso de preferencias del comprador. |
| Técnico | Ventajas, riesgos, condición, ubicación, kilometraje, características y datos faltantes. | AG-09 implementado con reglas, evidencia de la ficha y citas textuales acotadas. |
| Requisitos y políticas | Requisitos de bancos o entidades, documentos, restricciones, fechas y pasos de compra. | Pendiente; debe usar fuentes autorizadas y citas. |
| Orquestador | Clasificar la solicitud, seleccionar agentes, reunir resultados y presentar una respuesta. | AG-08 Remy busca bienes y coordina AG-06 con AG-09 para un bien elegido; presenta una respuesta combinada y maneja fallos parciales. |
| Extractor de PDF | Extraer información de carteles y documentos para revisión administrativa. | AG-02 implementado. |
| Consulta documental | Responder sobre documentos aprobados con citas verificables. | AG-03 implementado. |

## Orden de implementación

### 1. Consolidar contratos de agentes

- Definir una entrada común: usuario, bienes seleccionados, favoritos, preferencias y objetivo.
- Definir una salida común: conclusión, hechos, ventajas, riesgos, datos faltantes y fuentes.
- Mantener registro de cada ejecución, proveedor, modelo, estado y resultado.
- No permitir que un agente invente precios, requisitos, fallas o condiciones.

### 2. Completar el agente financiero

- Usar el presupuesto privado del comprador.
- Comparar presupuesto contra precio y costo total estimado.
- Separar costos conocidos, desconocidos y supuestos.
- Mostrar una recomendación preliminar, nunca una promesa de capacidad de pago.

### 3. Ampliar el agente técnico

- Añadir análisis de ubicación y servicios solo cuando exista evidencia.
- Separar hechos publicados de inferencias.
- Incorporar reportes de condición de vehículos.
- Permitir que el agente marque un bien como insuficientemente documentado.
- Agregar fuentes externas únicamente después de confirmar autorización, vigencia y forma de citación.

### 4. Crear el agente de requisitos y políticas

- Registrar entidad, documento, versión, fecha de consulta y URL oficial.
- Resumir requisitos de compra y documentos necesarios.
- Identificar restricciones como ser cliente de una entidad, depósitos, garantías o fechas.
- Marcar como pendiente cualquier requisito que no esté confirmado por una fuente oficial.

### 5. Convertir Remy en orquestador

Remy debe:

1. Entender la intención del comprador.
2. Identificar el bien o los favoritos involucrados.
3. Ejecutar el agente financiero, técnico o de requisitos necesario.
4. Combinar resultados sin mezclar hechos con opiniones.
5. Mostrar fuentes, incertidumbres y acciones siguientes.

El orquestador no debe tener acceso ilimitado a la información del usuario. Debe recibir solo los favoritos y preferencias necesarios para la solicitud.

### 6. Roles y privacidad

- Visitante: catálogo público y fuentes.
- Comprador: favoritos, preferencias, costos y agentes de evaluación.
- Administrador: importaciones, PDFs, revisión y configuración.
- Auditor: ejecuciones y métricas agregadas, sin exponer datos privados innecesarios.

### 7. Validación antes de producción

- Probar propiedades y vehículos con datos completos e incompletos.
- Verificar respuestas cuando falta presupuesto, ubicación o condición.
- Probar fuentes caídas o desactualizadas.
- Confirmar permisos por rol.
- Revisar que cada recomendación cite su fuente o indique que es una inferencia.

## Próximo entregable

Validar manualmente la respuesta combinada de Remy con las dos propiedades guardadas, comprobar los datos/citas contra las fichas originales y guardar capturas para la exposición. Después, definir el alcance y una fuente oficial para el agente de requisitos y políticas; no presentar requisitos bancarios sin fuente y fecha verificables.

## Decisiones pendientes

- Confirmar el nombre definitivo del orquestador: Remy o una nueva denominación.
- Definir qué fuentes externas pueden consultarse y almacenarse.
- Obtener autorización escrita cuando una fuente lo requiera.
- Definir los campos de preferencias de uso y ubicación del comprador.
- Confirmar los requisitos reales de cada entidad antes de publicarlos como guía.
