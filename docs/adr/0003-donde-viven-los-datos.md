# ADR-0003: PostgreSQL/Supabase guarda datos de cuenta y catálogo; las IA reciben solo el contexto necesario

- Estado: Aceptado
- Fecha: 2026-12-11
- Decide: Kevin Ortiz Bolaños, responsable del proyecto

## Contexto

La aplicación maneja cuentas, preferencias, solicitudes, fichas públicas e importaciones. El proyecto Supabase remoto configurado por el responsable se encuentra en la región `us-east-2`; cada instalación debe usar la URI privada de conexión PostgreSQL en el backend. Agentes IA, Hacienda, correo y n8n son servicios externos y sus condiciones dependen de la instancia/proveedor activo.

## Decisión

La persistencia de aplicación usa PostgreSQL con acceso desde Express en el backend; secretos SQL no llegan a React. Las migraciones versionadas documentan cambios de esquema. La Data API pública no se usa para conceder acceso libre: las funciones pasan por la API con autenticación, autorización y validación backend.

Los proveedores de IA reciben el texto y los atributos necesarios para la operación solicitada; la aplicación no debe enviar correo, cédula, credenciales ni ID de sesión como contexto del agente. Hacienda recibe la identificación únicamente en la consulta de autocompletado habilitada. SMTP/n8n reciben correo y nombre solo si son necesarios para el evento o mensaje. La región, retención, subprocesadores y borrado externo deben confirmarse para cada proveedor antes de producción.

Los datos de cuenta se mantienen mientras la cuenta esté activa; el flujo de baja requiere reautenticación y elimina la cuenta al aprobarse, conservando únicamente estadísticas anónimas del CRM según la decisión vigente. Los plazos definitivos de documentos y registros pendientes deben revisarse antes del uso real.

## Alternativas descartadas

- Guardar credenciales de proveedores en React: expondría secretos a cualquier visitante y separaría los controles del backend.
- Enviar la base completa al modelo: no es necesario para explicar una ficha y aumentaría la exposición de datos.
- Permitir lectura directa pública de las tablas: el acceso público debe pasar por las reglas del backend y los endpoints documentados.

## Consecuencias

El backend centraliza acceso y minimización, pero añade responsabilidad de proteger `DATABASE_URL`, JWT y credenciales externas. Supabase y los proveedores externos pueden procesar datos fuera de Costa Rica; la ubicación y los plazos deben confirmarse con sus ajustes y términos actuales. La política pública, retenciones finales y el procedimiento de solicitudes de titulares requieren aprobación antes de producción.

## Cómo se verifica

Revisar `backend/src/config/database.js`, `backend/src/config/env.js`, las migraciones de `backend/database/migrations/` y los modelos de `backend/src/models/`. Revisar `backend/src/services/agents/provider.js` para datos enviados a IA y `backend/src/services/auth.js`/`backend/src/models/auth.js` para el cierre de cuenta.
