# ADR-0001: Los agentes de RemateCR usan proveedores configurables desde el backend

- Estado: Aceptado
- Fecha: 2026-12-11
- Decide: Kevin Ortiz Bolaños, responsable del proyecto

## Contexto

RemateCR ofrece explicaciones de comparación, análisis técnico, consultas y tareas documentales basadas en fichas del catálogo. Se requiere español, respuestas estructuradas y posibilidad de continuidad cuando un proveedor no responde. El uso de DeepSeek puede tener cargos y los proveedores externos tienen sus propias condiciones de tratamiento.

## Decisión

Los agentes llaman a proveedores compatibles con API de chat estructurado desde `backend/src/services/agents/provider.js`. El proveedor primario y el de respaldo se configuran mediante variables de entorno del backend; DeepSeek se añade cuando `AI_DEEPSEEK_ENABLED=true`. Las llaves no se incluyen en el frontend ni en los workflows versionados. Los fallos se registran con metadatos técnicos de agente/proveedor/modelo/estado, no con el prompt completo.

## Alternativas descartadas

- Llamar directamente al proveedor desde React: expondría credenciales privadas y dificultaría centralizar los controles.
- Depender de un solo proveedor: impediría el respaldo configurado cuando un servicio falla.
- Fijar un modelo o precio como permanente: los modelos y tarifas dependen de cada cuenta y pueden cambiar.

## Consecuencias

La aplicación puede intentar varios proveedores y registrar cuál atendió la solicitud. Los costos varían por proveedor, modelo, uso y cuenta; no se fija un costo mensual garantizado. El respaldo mejora disponibilidad, pero puede cambiar tratamiento, ubicación o costo. Antes de producción hay que revisar políticas/retención del proveedor que esté activo.

## Cómo se verifica

Revisar `backend/src/services/agents/provider.js`, el cargador de variables de entorno y `backend/src/models/ai-executions.js`. La página de Integraciones muestra el estado de configuración y la actividad técnica.
