# Tareas manuales de Kevin

## Trabajo manual prioritario — 10 de diciembre de 2026

- [x] Aplicar `database/migrations/026_ai_execution_agent_09.sql` en Supabase SQL Editor. Kevin confirmó que terminó con `Success. No rows returned`.
- [ ] Antes del próximo `supabase db push`, comparar `supabase migration list` con el esquema remoto: la migración se aplicó desde SQL Editor, así que podría no figurar en el historial CLI. Reconciliar el historial antes de enviar migraciones para evitar divergencia.
- [x] El backend activo confirma conexión a PostgreSQL: responde `status: ok`, `database: ok`.
- [x] La aplicación devuelve dos fichas BN existentes con `sourceEvidence` guardada en `assets.details`.
- [ ] Como comprador, abrir las fichas de Alajuela y Monteverde. Confirmar que AG-09 deja área construida y condición general como datos faltantes cuando la ficha no los informa; en Monteverde, el mal estado debe atribuirse solo a las construcciones.
- [ ] En Remy, buscar una de esas propiedades, elegir **Analizar este bien** y comprobar que reúna la explicación económica de AG-06 y el análisis técnico AG-09 con enlace a la fuente.
- [ ] Revisar RemateScore en la ficha con el perfil actual y guardar una captura. El puntaje es afinidad preliminar y sus ponderaciones todavía son una propuesta académica.
- [ ] Confirmar que el lote de prueba de WF-01 llegó a **Importaciones** y rechazarlo si está pendiente.
- [ ] Guardar capturas/resultados para la exposición y cotejar con el profesor las tareas que requieren aceptación.

## n8n — verificación reportada el 9 de diciembre de 2026

- [x] **WF-02:** importado y publicado; se observaron tres ejecuciones exitosas. La programacion diaria a las 8:00 `America/Costa_Rica` esta activa.
- [x] **WF-01:** importado y ejecutado con ambos nodos exitosos.
- [ ] **WF-01:** comprobar que el lote de prueba llego a **Importaciones** en RemateCR y rechazarlo/retirarlo para limpiar la cola.
- [ ] **WF-01:** conectar una fuente real solo despues de elegirla y confirmar que se permite recolectar y publicar esos datos.
- [ ] No crear WF-03 para esta entrega: el profesor confirmo que WF-01 y WF-02 bastan.

El token de n8n se roto durante la configuracion. No copiar valores de tokens desde capturas o conversaciones; el valor vigente debe coincidir entre `backend/.env` y la credencial HTTP Header Auth de n8n.

Usá los pasos siguientes para operaciones que requieren tu cuenta o decisión. Las casillas se actualizan con la evidencia compartida; no contienen claves.

## Prioridad de hoy: Supabase y primer origen de datos

- [x] Elegir un proyecto Supabase dedicado `remateCR` (`hyhskwbqwmapyeeottzg`), activo en `us-east-2`.
- [x] Aplicar el esquema SQL: 27 tablas con RLS, Data API sin permisos de tabla para roles públicos. Actualmente hay dos propiedades BN en `assets`, actualizadas con campos y evidencia; no son fichas de demostración inventadas.
- [x] Configurar `DATABASE_URL` en `.env` con **Connect → Session pooler** del dashboard de `remateCR`. No pegues la URI ni la contraseña en el chat, capturas o Git.
- [x] Establecer `DEMO_DATA=0` en `.env`; se conservaron las demás claves locales.
- [x] Arrancar el backend y revisar salud: inicio muestra PostgreSQL y demostración desactivada; `/api/v1/health` responde `status: ok`, `database: ok`.
- [ ] Mantener el plan Free si no querés pagar; Supabase puede pausar proyectos Free sin actividad durante siete días.
- [ ] Antes de una publicación pública, documentar con el BN el alcance permitido para automatizar la consulta, almacenar/mostrar campos y reutilizar fotografías, así como frecuencia y vigencia. Kevin informó autorización verbal para el uso académico; todavía no se ha registrado por escrito el alcance de cada uso.
- [ ] Si el BN no responde hoy, escoger una alternativa: ingresar manualmente edictos públicos del Poder Judicial con enlace de origen y minimización de datos personales, o usar el formulario de publicaciones de RemateCR con permiso directo del propietario.
- [x] Implementar consulta administrativa de archivos abiertos mensuales SICOP para localizar remates vigentes; la consulta es de solo lectura y no publica.
- [x] El comando `npm run admin:create` informó que ya existe una cuenta administradora y no creó otra.
- [ ] Iniciar sesión con esa cuenta administradora y conservar evidencia de las rutas autorizadas. Si no recordás la contraseña, usar la recuperación solo después de configurar SMTP; no crear otra cuenta ni enviar la contraseña por chat.
- [ ] Iniciar sesión con esa cuenta, abrir **Importaciones**, escanear SICOP y abrir el número de procedimiento en el portal oficial. Revisar el cartel para confirmar que el bien sea individual, cuál es su precio y estado, las fechas y si sus fotos pueden reutilizarse. No aprobar el lote mixto detectado como una ficha individual.

### Estado de preparación técnica

- [x] Revisar el esquema e historial remotos antes de aplicar cambios.
- [x] Desplegar migraciones versionadas sin cargar los 24 registros de muestra.
- [x] Activar RLS en las 27 tablas y quitar acceso de tabla a `anon`/`authenticated`; el backend Express accede con la conexión Postgres privada.
- [x] Conectar el backend con la URI privada del pooler de sesión y `DEMO_DATA=0`; el endpoint de salud confirmó conexión PostgreSQL.
- [ ] Ingresar fichas reales solo cuando exista permiso compatible; guardar URL de origen, fecha de consulta y estado de revisión, y dejar cada registro pendiente de aprobación.

El portal de Datos Abiertos de Costa Rica permite reutilizar conjuntos publicados con su licencia, pero la búsqueda comprobada hoy no encontró conjuntos para `remate`, `vehículos`, `propiedades` o `bienes inmuebles`. BN Venta de Bienes sí muestra propiedades y vehículos activos; sus términos dicen que el contenido, incluidas fotos e imágenes, está protegido. Referencias: [migraciones de Supabase](https://supabase.com/docs/guides/deployment/database-migrations), [BN Venta de Bienes](https://ventadebienes.bncr.fi.cr/), [términos de BN](https://s3.amazonaws.com/bnbienes-prod-bucket/bienes_web_downloadable_contents/reglamento_subasta/000/000/001/original/Terminos_generalidades_de_la__venta_y_condiciones_del_sitio_Web_y_App.pdf?1712677024=), [Portal de Datos Abiertos](https://datosabiertos.gob.go.cr/about), [pausa de proyectos Free](https://supabase.com/docs/guides/platform/free-project-pausing).

## Acceso a los servicios

El recorrido detallado para completar todo está en [Guía manual por fases](guia-manual-por-fases.md). Empezaremos con inventario y servicios de prueba, seguiremos con workflows y fuentes autorizadas, y cerraremos con staging y aceptación.

- [x] Groq está configurado como respaldo de Gemini en `.env`; la prueba sintética Gemini → Groq respondió correctamente.
- [x] DeepSeek está habilitado como último respaldo con autorización del titular. Probado directamente y desde AG-06 con datos de demostración; no se enviaron datos personales. Puede generar cargos por consumo.

- [ ] **Revisar la configuración antes de producción.** Ejecutá `npm run preflight:production` desde `backend/`. El comando no se conecta a los servicios y no muestra valores secretos; resolvé los requisitos marcados como faltantes y verificá las integraciones que vayas a activar.
- [ ] **Consultar Integraciones** como administrador y ejecutar **Probar conexión de IA**. La comprobación usa datos sintéticos e informa qué proveedor respondió.

- [ ] **Validar AG-07.** Ingresar con el perfil Comprador usando el acceso rápido local, abrir **Comparar** y ejecutar **Explicar la comparación**.
- [ ] **Habilitar el correo de prueba.** Elegí un remitente autorizado y un buzón al que tengas acceso. Configurá `SMTP_HOST`, `SMTP_PORT` y `MAIL_FROM`. Si el servidor pide autenticación, agregá `SMTP_USER` y `SMTP_PASSWORD`. Para recibir enlaces válidos, el primer origen de `CORS_ALLOWED_ORIGINS` debe apuntar al frontend de la prueba.
- [ ] **Confirmar recepción en el buzón.** Después de configurar SMTP y reiniciar el backend, usaremos una cuenta descartable registrada con tu buzón de prueba. Primero comprobá la llegada del enlace de recuperación y que te permita fijar otra contraseña. Al final de la prueba de baja, comprobá la llegada del aviso de cierre con el mismo folio que mostró la aplicación.

## Activar WF-02

- [ ] **Importar el workflow** `n8n/workflows/WF-02_Alertas.json` en tu instancia de n8n.
- [ ] **Crear la credencial de encabezado HTTP** para `Authorization` con el valor `Bearer <N8N_WORKFLOW_TOKEN>`. Definí ese token en `.env`. No guardés el token dentro del archivo JSON del workflow.
- [ ] **Revisar la URL del backend** en el nodo «Crear alertas internas». El archivo apunta al backend local en `http://127.0.0.1:4310`. Si n8n corre en otra computadora o servicio, reemplazala por una dirección que alcance al backend.
- [ ] **Probar manualmente y luego publicar** el workflow solo cuando la URL y la credencial funcionen. Registrar la ejecución en la entrega de FWD.

## Preparar WF-01 para una fuente autorizada

La revisión de fuentes está en [Fuentes de datos del catálogo](catalogo-fuentes-y-reutilizacion.md). Kevin informó que un encargado del BN dio autorización verbal para usar sus datos. No copies ni automatices fichas/fotos del BN hasta tener un correo de confirmación que cubra extracción automatizada, almacenamiento, republicación y fotos. El Boletín Judicial queda como fuente candidata; todavía no hay una descarga/API oficial estable integrada.

- [ ] Importar `n8n/workflows/WF-01_Ingreso_CSV.json` en la misma instancia de n8n.
- [ ] Crear la credencial HTTP Header Auth `RemateCR WF-01` con `Authorization: Bearer <N8N_WORKFLOW_TOKEN>`. El mismo secreto protege la entrada webhook y la llamada al backend; no lo guardés en el JSON.
- [ ] Cambiar la URL del backend si n8n no alcanza `http://127.0.0.1:4310`. Configurar el origen autorizado para hacer POST al webhook protegido de n8n.
- [ ] Enviar JSON con `eventId`, `sourceName` y `csv`. El CSV debe usar el formato documentado abajo. El lote llegará a **Importaciones** como recibido por n8n y necesitará aprobación humana.
- [ ] Seleccionar el portal/API que alimentará el webhook y confirmar permiso de recolección y publicación. El workflow entrega el CSV al backend; no incluye un adaptador específico de portal.

## Publicaciones enviadas por vendedores

El formulario y la revisión están implementados para demostración. Los campos necesarios son obligatorios; las propiedades y vehículos requieren entre 2 y 8 fotos. El vendedor autoriza la publicación de las fotos y de su contacto. Ningún envío aparece en el catálogo hasta que un administrador lo aprueba.

- [ ] Antes de invitar vendedores reales, revisar y aprobar los textos de términos, privacidad, autorización de imágenes y publicación del teléfono/correo.
- [ ] Definir cuánto tiempo se conservarán envíos rechazados y datos de contacto; implementar la eliminación que corresponda antes de recibir datos reales.
- [ ] Elegir almacenamiento persistente de objetos para fotos en producción. Ahora se guardan en `.local/listing-images`; no se deben desplegar con almacenamiento efímero ni tratar esa carpeta como respaldo.
- [ ] Confirmar el proceso para atender solicitudes de corrección o retiro de una ficha aprobada.
- [ ] Mantener las fichas y contactos de demostración ficticios. No poner números, correos o fotografías de personas reales en los ejemplos.

## Preparar una importación de bienes

- [ ] Reunir un CSV únicamente de fuentes cuyo uso y publicación estén autorizados. Cada fila debe incluir título, categoría `vehicle` o `property`, resumen, precio entero en colones y URL HTTPS de la fuente original.
- [ ] Guardarlo en UTF-8 con encabezados exactos `title,category,summary,price,sourceUrl`. El archivo puede tener hasta 500.000 bytes y 500 filas. No incluyás columnas adicionales.
- [ ] Con el perfil administrador, abrir **Importaciones**, indicar el nombre de la fuente, seleccionar el CSV (o pegar su contenido) y enviar a revisión.
- [ ] Revisar cada fila y su fuente original. Aprobar solo información autorizada y correcta. Una coincidencia de título, categoría y precio requiere revisión adicional.

## Definir las fuentes para automatizaciones pendientes

- [ ] **WF-01:** indicar qué entidad o portal se puede consultar, confirmar que permite recolectar y republicar los datos, y facilitar una cuenta/API autorizada o un formato de exportación. La importación CSV ya funciona; la conexión automática depende de esta decisión.
- [ ] **AG-04:** autorizar ejemplos de imágenes y especificar qué atributos visibles se quieren describir. No enviar fotografías personales o documentos de identidad para esta función.
- [ ] Conectar y validar WF-01 y WF-02 siguiendo [Guía para conectar n8n](guia-conectar-n8n.md). El profesor indicó que estos dos bastan para la entrega; WF-03 queda fuera de alcance.

## Verificar AG-02 con un documento

- [ ] Preparar un PDF autorizado con texto seleccionable y no más de 100 páginas ni 8 MB.
- [ ] Después de habilitar el proveedor de IA, iniciar sesión con el perfil administrador, abrir **Documentos**, cargar el PDF y revisar cada fragmento citado contra su página original.
- [ ] Aprobar únicamente los campos respaldados por el documento. La extracción permanece como borrador y no publica bienes.

Las variables disponibles figuran en el [ejemplo de entorno](../.env.example). Guardá los secretos solo en el entorno correspondiente. Para cerrar un punto basta anotar fecha y resultado en esta lista. Los enlaces de recuperación, contraseñas y claves de proveedor son privados.

## Verificar los nuevos catálogos de Importaciones

La guía está en [Catálogos públicos para Importaciones](catalogos-publicos-importacion.md). El backend que ya estaba abierto antes de integrar estas fuentes todavía necesita reiniciarse para cargar las nuevas rutas.

- [ ] En la terminal del backend, presionar `Ctrl+C` y volver a iniciarlo desde `backend/` con `npm run dev`. No hace falta cerrar el frontend.
- [ ] Recargar RemateCR, entrar como administrador y abrir **Importaciones → CCSS**. Confirmar que los bienes con estado “Próximamente en venta” aparezcan solo para consulta y no puedan importarse.
- [ ] Abrir **Importaciones → Banco Popular** y comparar una muestra de cada categoría con su ficha oficial: estado “En Venta”, precio, descripción, foto y ubicación.
- [ ] Importar una sola ficha que la fuente marque “En Venta”; revisar que llegue a **Filas pendientes** con su fuente, descripción, precio e imagen. Luego rechazarla para limpiar la prueba.
- [ ] Confirmar las condiciones de reutilización de datos e imágenes de CCSS y Banco Popular antes de aprobar públicamente una ficha.
- [ ] Si el portal cambia o devuelve errores, conservar el mensaje y la URL oficial; no intentar evadir protecciones del sitio.

## Decisiones pendientes para publicar

- [ ] **Confirmar la política de privacidad que se publicará.** Cuando esté listo el borrador, confirmá el canal real para ejercer derechos, los plazos de conservación y los proveedores autorizados. La decisión sobre el CRM ya quedó incorporada: al aprobar la baja se conservan únicamente estadísticas anónimas. La revisión termina cuando el contenido y el canal que verá el usuario tienen tu aprobación.
