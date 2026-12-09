# Estado y checklist de RemateCR AI

## Actualizacion de revision del checklist docente — 9 de diciembre de 2026

Esta seccion reemplaza las notas de estado anteriores donde haya diferencias. Se basa en las fotos del checklist, el repositorio y evidencia compartida de n8n. El avance global estimado es **88% (queda 12%)**; no es una nota oficial. La ultima ejecucion registrada de `npm test` tuvo **29 pruebas aprobadas y 0 fallidas**.

### Parcial/No que ya avanzaron

- [x] **WF-02 Alertas:** importado y publicado en n8n; el historial compartido muestra tres ejecuciones exitosas. Tiene ejecucion diaria a las 8:00 en `America/Costa_Rica`.
- [x] **WF-01 Ingreso CSV:** importado y ejecutado; la captura compartida mostro ambos nodos exitosos. Falta comprobar que el lote de prueba aparezca en RemateCR y rechazarlo/retirarlo para limpiar la cola.
- [x] **APIs externas (53–57):** Hacienda esta integrada desde servicios del backend para tipo de cambio y consulta de identificacion/nombre, con timeout, manejo de errores y alternativa manual; no se exponen credenciales al frontend. Falta guardar evidencia de la prueba real y la aceptacion docente.
- [x] **DER y diccionario (35–37):** `modelo-de-datos.md` contiene diagrama, PK/FK, tipos y revision de 3FN. Falta cotejarlo con el esquema remoto completo y obtener visto bueno del profesor.
- [x] **Pruebas (68–72):** 29 aprobadas y 0 fallidas en la ultima ejecucion. Esto no demuestra por si solo toda la cobertura exigida: falta documentar casos y cobertura de middleware, controladores, servicios/agentes y comando unico.
- [x] **Terminos y privacidad (66, 78–79):** registro tiene lectura ampliada y aceptacion explicita. Falta aprobacion del contenido final, datos reales del responsable, canales de contacto, plazos de conservacion y proveedores.

### Aun Parcial

- [ ] **BD y modelado (34, 38–41):** PostgreSQL/Supabase y entidades de usuarios, roles, auditoria, consentimientos y bajas existen. Falta revisar integralmente relaciones/cardinalidades, normalizacion, diccionario, migraciones y seed contra el checklist; la base remota no tiene fichas de muestra.
- [ ] **Bcrypt/login (42):** bcrypt y autenticacion estan implementados, pero falta evidencia de pruebas especificas de hash/login y validacion docente.
- [ ] **Agentes (48–51):** no esta demostrado que los ocho cumplan contratos independientes, acceso por rol, registro de uso en BD y documentacion completa. AG-04 sigue pendiente de definir/implementar.
- [ ] **Rutas por rol (64):** existen guards frontend y autorizacion backend; falta demostrar el recorrido y bloqueo de cada rol con evidencia.
- [ ] **Tests (69–72):** la suite pasa, pero la cobertura concreta de middlewares, controladores principales y servicios/agentes con respuestas externas simuladas debe cotejarse contra la rubrica.
- [ ] **Baja de cuenta (80–83):** existe el flujo y la decision de conservar estadisticas anonimas. Falta probar correo SMTP, notificacion final, registro persistido y recorrido completo con evidencia.

### Aun No / pendiente operativo

- [ ] **Fuente real para WF-01:** el flujo recibe CSV autenticado, pero no consulta automaticamente un portal/API de bienes. Elegir la fuente y confirmar permiso de recoleccion/publicacion requiere una decision humana.
- [ ] **Administrador remoto:** Supabase esta conectado, pero falta ejecutar `npm run admin:create` para crear la cuenta admin.
- [ ] **Cierre de produccion:** SMTP, dominio/HTTPS, respaldos y restauracion, revision de seguridad, almacenamiento persistente de fotos y despliegue siguen pendientes.
- [x] **WF-03 fuera de alcance:** el profesor confirmo que WF-01 y WF-02 bastan.

**Manual inmediato:** confirmar el lote WF-01 en Importaciones y rechazarlo; crear la cuenta admin de Supabase; decidir fuente permitida para datos reales. WF-02 esta publicado, por lo que su programacion diaria esta activa.

Revisado el 7 de diciembre de 2026. Las casillas marcadas describen funciones que ya están en el repositorio y en la demostración local. No implican que se hayan aceptado para producción ni que se hayan validado con servicios externos.

## Avance estimado

**Aproximadamente 84% completado; queda 16%.** Es una estimación por hitos ponderados, no un conteo de archivos o tareas. Considera anteproyecto y diseño (20%), aplicación principal (45%), gobernanza y seguridad (15%), integraciones y datos (10%), y validación y despliegue (10%). La conexión del backend al proyecto remoto y el uso de fuentes autorizadas siguen pendientes.

| Hito | Peso | Avance estimado | Aporte al total |
| --- | ---: | ---: | ---: |
| Anteproyecto y diseño | 20% | 100% | 20% |
| Aplicación full stack | 45% | 94% | 42.3% |
| Gobernanza y seguridad | 15% | 75% | 11.25% |
| Integraciones, automatizaciones y datos | 10% | 70% | 7% |
| Validación y despliegue | 10% | 30% | 3% |
| **Total aproximado** | **100%** |  | **83.55%** |

Los porcentajes se redondean al reportarlos. Subirán cuando se completen o validen hitos; configurar proveedores, autorizar fuentes y decidir políticas sigue pendiente aunque el código local esté implementado.

## Implementaciones acordadas

- [x] **1. Producto local y preparación:** funcionalidades locales, revisión administrativa con trazabilidad, controles de seguridad documentados y preflight de producción incorporados. La aceptación automatizada y el despliegue se reservan para el cierre.
- [ ] **2. Integraciones y fuentes:** IA, correo, WF-01 y WF-02 en n8n, y AG-04. Requiere configurar cuentas y definir fuentes permitidas. El profesor indicó que WF-01 y WF-02 bastan para la entrega; WF-03 queda fuera de alcance.
- [ ] **3. Cierre:** ejecutar validación integral, resolver hallazgos, preparar infraestructura y desplegar con secretos y dominio finales.

## Implementado en la demostración local

- [x] Cadena Gemini → Groq → DeepSeek: cada proveedor se intenta una vez y se continúa ante errores HTTP, de red, timeout o JSON inválido; las ejecuciones registran proveedor y modelo. El panel incluye prueba sintética e historial paginado, protegido para administración y sin contenido de usuario.
- [x] Gemini → Groq validado con consulta sintética. DeepSeek está habilitado con autorización del titular; su conexión directa y AG-06 se comprobaron con datos de demostración. Falta validar AG-07 con perfil comprador.
- [x] Accesos rápidos locales para comprador, comprador 2, administrador y auditor; solo se muestran en desarrollo con datos de demostración activos.

- [x] Proyecto full stack con frontend React, API Express por capas, base SQL, migraciones y datos ficticios.
- [x] Catálogo de bienes, filtros, fichas con procedencia y estado vacío para categorías sin datos autorizados.
- [x] Fichas de propiedad y vehículo con características, descripción, ubicación general, contacto y galería accesible de fotos.
- [x] Formulario público de envío de publicaciones con campos obligatorios por categoría, 2–8 fotos WebP, autorización para imágenes y aviso de exposición del contacto. Las solicitudes quedan pendientes de revisión.
- [x] Cola administrativa para aprobar o rechazar publicaciones; solo al aprobar se crea una ficha visible. Rechazar requiere motivo y elimina las fotos almacenadas de esa solicitud.
- [x] Catálogo de muestra con 12 propiedades y 12 vehículos ficticios, descripciones detalladas, atributos específicos por categoría e informes declarativos de condición para vehículos. Los datos y fotos no representan bienes reales ni inspecciones verificadas.
- [x] Galerías de al menos dos imágenes para cada una de las 24 fichas, servidas desde `frontend/public/images/demo/`. Hay 36 archivos ilustrativos: las portadas son únicas por ficha y algunas vistas interiores secundarias se reutilizan entre anuncios similares; sus textos alternativos indican que son generadas y de demostración.
- [x] No se copiaron bienes ni fotos de BN.
- [x] Proyecto remoto Supabase `remateCR` (`hyhskwbqwmapyeeottzg`) creado y activo en `us-east-2`; esquema PostgreSQL desplegado, 27 tablas con RLS, Data API sin permisos de tabla para `anon`/`authenticated` y cero anuncios remotos de muestra.
- [x] Migraciones remotas registradas: baseline con las 22 migraciones existentes y ajuste de `search_path` de la función de precios. Security Advisor ya no reporta funciones con `search_path` mutable; quedan 27 avisos informativos de RLS sin políticas, deliberados porque el acceso es únicamente por Express/Postgres.
- [x] Primera fuente pública implementada como consulta de solo lectura a los archivos mensuales SICOP: la vista administrativa muestra remates abiertos y sus referencias oficiales; no crea publicaciones ni descarga fotos. En el archivo de diciembre solo apareció un lote mixto de vehículos y microscopios, sin fichas individuales listas para publicar.
- [ ] La base remota todavía no tiene cuenta administradora. Se agregó un comando de bootstrap de un solo uso que crea la primera cuenta solo si no existe otra; hay que ejecutarlo desde una terminal interactiva.
- [x] Backend conectado al Supabase remoto desde `.env`; arranca con `SQL: postgresql`, `DEMO_DATA=0` y la comprobación `/api/v1/health` devuelve `status: ok`, `database: ok`. La URI y la contraseña permanecen locales.
- [x] Autenticación, roles, aceptación de políticas, recuperación de cuenta y gestión de sesiones.
- [x] Simulador y comparación de costos; favoritos y preferencias del comprador.
- [x] CRM de seguimiento con etapas y auditoría agregada. La baja aprobada elimina datos individuales y conserva únicamente estadísticas anónimas.
- [x] Importación CSV para el administrador: validación, revisión fila por fila, bloqueo por posible duplicado e historial con estado de lote, revisor, fecha y motivo obligatorio de rechazo.
- [x] Revisión de PDFs autorizados y consultas sobre páginas aprobadas, sujetas a proveedor de IA. Los rechazos requieren motivo y quedan en el historial administrativo.
- [x] AG-01, AG-02, AG-03 y AG-05–AG-08 integrados en la aplicación. AG-05 mantiene sus pesos como propuesta y responde «No evaluable» cuando no hay evidencia suficiente.
- [x] Exportación del workflow WF-02 en `n8n/workflows/WF-02_Alertas.json`.
- [x] Anteproyecto, documentos técnicos, manual de tareas y material visual en `frontend/design/`.

## Seguridad implementada en el código

Estas medidas están implementadas en la demostración local. Su presencia en el código no equivale a una auditoría independiente ni confirma la configuración de producción.

- [x] Contraseñas almacenadas con bcrypt; respuesta de inicio de sesión genérica y hash ficticio para reducir diferencias cuando el correo no existe.
- [x] Sesiones firmadas con JWT limitado por algoritmo, emisor y audiencia, y respaldadas por sesiones revocables en la base de datos.
- [x] Cookie de sesión `HttpOnly` y `SameSite=Strict`; en producción se marca `Secure`.
- [x] Middleware de autorización por rol en las rutas protegidas del backend.
- [x] Validación estricta de entradas con esquemas; límites de tamaño para JSON, CSV y PDFs, límite de filas, páginas y registro CSV.
- [x] Protección de origen para solicitudes que modifican datos, cabeceras Helmet y política CSP.
- [x] Límites de intentos para autenticación y consultas de IA; identificador de solicitud y `Cache-Control: no-store`.
- [x] Restablecimiento de contraseña con token aleatorio de un solo uso almacenado como digest y vencimiento; revocación de sesiones después del cambio.
- [x] Endpoint interno de n8n deshabilitado si falta el token; comparación de credenciales en tiempo constante.
- [x] PDFs almacenados fuera del frontend, dentro de `.local/`, con permisos restrictivos; nombre sanitizado, tamaño y tipo verificados, y citas de IA comprobadas contra el texto original.
- [x] Las fotos de publicaciones nuevas se reducen en el navegador, se validan como WebP y tienen límites de peso y cantidad; solo las asociadas a bienes aprobados se sirven públicamente. El endpoint de envío tiene límite de solicitudes.
- [x] La configuración rechaza arranque de producción sin PostgreSQL, secreto JWT de al menos 32 bytes, datos demo desactivados y orígenes HTTPS explícitos.
- [x] `.gitignore` excluye archivos `.env`, la base local y dependencias; solo se publica `.env.example` sin secretos.
- [x] Comando `npm run preflight:production` que revisa la configuración requerida y avisa sobre integraciones faltantes sin imprimir secretos ni conectarse a servicios.
- [x] Panel de **Integraciones** para el administrador: diferencia configuración presente de conexión comprobada y no muestra valores secretos.

## Seguridad pendiente antes de producción

- [ ] Configurar y proteger los secretos de producción: `JWT_SECRET`, `N8N_WORKFLOW_TOKEN`, proveedor de IA y credenciales SMTP. No reutilizar claves de demostración.
- [ ] Configurar HTTPS en el host o proxy final y fijar `TRUST_PROXY_HOPS` solo al número real de proxies confiables.
- [ ] Confirmar `CORS_ALLOWED_ORIGINS` con orígenes exactos y probar sesiones/cookies desde el dominio final.
- [ ] Usar credenciales de base con privilegios mínimos; habilitar cifrado, copias de seguridad y comprobar una restauración en el proveedor elegido.
- [ ] Acordar retención y eliminación de documentos subidos y registros operativos, además de los datos del CRM.
- [ ] Revisar dependencias y realizar una revisión de seguridad y privacidad antes de publicar. No se marca como realizada en esta revisión.
- [ ] Validar rate limits, recuperación de cuenta, permisos y manejo de archivos en el entorno de staging.

## Pendiente de implementación en el repositorio

El análisis de fuentes está en [Fuentes de datos del catálogo](catalogo-fuentes-y-reutilizacion.md). A 3 de diciembre de 2026, no hay inventario real conectado: los bienes visibles siguen siendo demostrativos. BN autorizó verbalmente el uso según informó Kevin, pero los términos publicados piden autorización escrita para reutilizar contenido; no se ha hecho scraping ni se han copiado fichas/fotos. El Boletín Judicial es candidato para remates judiciales, pero Nexus.PJ no expone una API pública documentada que haya podido validar desde este entorno; no se marca una conexión automática como completada.

El catálogo ya admite envíos de vendedores y revisión administrativa, pero no hay publicaciones reales recibidas. Las fichas de ejemplo y sus fotos son ficticias. Las fotos cargadas se almacenan localmente en `.local/listing-images`; antes de producción falta un almacenamiento de objetos persistente, textos finales de consentimiento/privacidad y una política de conservación y eliminación.

- [ ] **WF-01: ingesta automática desde una fuente autorizada.** Endpoint y workflow n8n genérico implementados para recibir CSV autenticados y enviarlos a revisión; falta importar/configurar n8n, conectar el origen elegido y autorizar su uso y publicación.
- [ ] **WF-01/WF-02 en n8n:** importar, configurar credenciales y URL alcanzable, ejecutar pruebas y guardar evidencia. El profesor confirmó que estos dos flujos bastan para la entrega; WF-03 no es requisito.
- [ ] **AG-04: visión por computadora.** Falta definir imágenes autorizadas y qué atributos visibles debe describir; por eso no se inventa aún su alcance.
- [ ] Completar la integración de los puntos anteriores con permisos, manejo de errores y documentación de operación.

## Pendiente de configuración o decisión manual

- [ ] Crear clave Groq en plan Free, dejar facturación desactivada y comprobar el fallback con datos ficticios; nunca pegar la clave en Git o en el chat.

- [ ] Configurar un proveedor de IA y validar los agentes con una cuenta de prueba. Ver variables en [`.env.example`](../.env.example).
- [ ] Configurar SMTP y comprobar recuperación de contraseña y correo de cierre con un buzón de prueba.
- [ ] Importar y configurar WF-02 en la instancia final de n8n; crear la credencial secreta y confirmar que la URL del backend sea alcanzable.
- [ ] Elegir y autorizar la fuente de datos de WF-01 y aportar un CSV de prueba o acceso API permitido.
- [ ] Autorizar ejemplos de imágenes y definir los campos de AG-04.
- [ ] Confirmar el contenido final de privacidad: canal para ejercer derechos, retención y proveedores autorizados.
- [ ] Preparar el despliegue: proveedor, dominio, variables de entorno y base PostgreSQL administrada.
- [ ] Ejecutar la suite automatizada y el recorrido de aceptación antes de considerar la entrega lista. No se marca como realizada en esta revisión.

## Guía para continuar

Las acciones que requieren cuentas, accesos o decisiones están detalladas en [Tareas manuales](tareas-manuales.md) y organizadas paso a paso en la [Guía manual por fases](guia-manual-por-fases.md). La explicación de lo que hoy puede hacer el sitio está en [Descripción del sitio](descripcion-del-sitio.md).
