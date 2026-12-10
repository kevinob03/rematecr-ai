# RemateCR AI

El checklist de lo implementado y lo pendiente está en [Estado del proyecto](docs/estado-del-proyecto.md).

Proyecto Full Stack de FWD Costa Rica para consultar y evaluar bienes en remate y adjudicados. El catálogo, el simulador de costos y el CRM de seguimiento forman parte de la misma aplicación.

La aplicación local incluye catálogo y ficha con procedencia, inicio y cierre de sesión, comparador de costos, solicitudes de seguimiento y auditoría agregada. El catálogo de la demostración inicia vacío para recibir datos autorizados mediante importación o publicaciones revisadas.

Los accesos y decisiones que requieren intervención de Kevin se registran en [Tareas manuales](docs/tareas-manuales.md).

La descripción funcional del sitio y los límites de la demostración están en [Descripción del sitio](docs/descripcion-del-sitio.md).

## Ejecutar la demostración

Requiere Node.js 24 o superior y npm. Frontend y backend se instalan por separado. Desde la carpeta del repositorio, usá dos terminales:

Terminal para el backend:
```powershell
Set-Location backend
npm install
```

Terminal para el frontend:
```powershell
Set-Location frontend
npm install
```

En `backend/`, copiá `.env.example` a `.env` si todavía no existe. La URI de Supabase y otras claves quedan en ese archivo local.

En la terminal del backend:
```powershell
npm run dev
```

En la terminal del frontend:
```powershell
npm run dev
```
Abrí **http://127.0.0.1:5173**. Vite reenvía la API al puerto 4310. La primera ejecución prepara PostgreSQL embebido y carga las cuentas ficticias, sin bienes de catálogo. Los datos locales se conservan en `backend/.local/postgres`.

Para servir los archivos compilados desde Express, detené primero la sesión de desarrollo. Ejecutá desde las carpetas correspondientes:

```powershell
Set-Location frontend
npm run build
Set-Location ../backend
npm start
```
Abrí **http://127.0.0.1:4310**. La base local admite un servidor a la vez. Al volver a iniciar, se recupera el bloqueo si el proceso anterior ya terminó.

Antes de preparar el entorno final, ejecutá `npm run preflight:production` desde `backend/`. El comando informa qué requisitos de arranque e integraciones faltan sin mostrar claves ni conectarse a los servicios.

## Recorrido para revisar

La contraseña pública de las cuentas ficticias es `RemateCR-demo-2026!`.

En el inicio de sesión local hay botones de acceso rápido por perfil. Solo aparecen en desarrollo y cuando están activos los datos de demostración.

El panel **Integraciones** permite probar IA con contenido sintético y consultar un historial técnico de agentes, modelos, estado y fecha. No expone las consultas ni identificadores de usuario.

Para retomar el proyecto desde otra computadora, seguí [Continuar en casa](docs/continuar-en-casa.md). Las claves locales no se guardan en GitHub.

| Cuenta de demostración | Qué permite revisar |
| --- | --- |
| `comprador@example.test` | Revisar el catálogo vacío, preferencias, importaciones publicadas y solicitudes de seguimiento. |
| `comprador2@example.test` | Comprobar la separación entre solicitudes de distintos compradores. |
| `admin@example.test` | Consultar el tablero, cambiar etapas y revisar el resumen de auditoría. |
| `auditor@example.test` | Leer las cantidades agregadas por etapa. |

El comparador requiere dos bienes publicados. En una demostración nueva, primero cargá bienes autorizados o publicaciones de prueba desde la pantalla correspondiente.

En el catálogo podés filtrar por precio publicado y categoría. El comprador puede guardar una ficha en **Favoritos** y usar **Buscar con IA** cuando el proveedor esté habilitado. AG-01 interpreta la consulta y el catálogo aplica los filtros con parámetros SQL.

En la ficha y en el comparador, **Ver referencia en USD** consulta el tipo de cambio de venta USD/CRC publicado por la API oficial del Ministerio de Hacienda. La conversión muestra fecha, tasa y fuente. El backend reutiliza la observación durante una hora y suspende la conversión tras un fallo de actualización o si la observación alcanza siete días. La integración usa `https://api.hacienda.go.cr/indicadores/tc/dolar`; Hacienda recomienda caché, espaciar solicitudes y controlar respuestas 429. Ver [documentación de la API](https://api.hacienda.go.cr/docs/).

## Configuración y pruebas

La integración de IA admite una cadena de proveedores OpenAI-compatible. Cada proveedor configurado se intenta como máximo una vez; ante errores HTTP (incluido 400), red, timeout o JSON inválido, se continúa con el siguiente. La ejecución registra el último proveedor y modelo intentados. DeepSeek puede generar cargos. Las claves son independientes y se guardan solo en el backend.

- [Base de datos](database/README.md). Para usar un servidor PostgreSQL, configurá `DATABASE_URL` en `.env`. Con un servidor externo, el sembrado ficticio requiere `DEMO_DATA=1` en un entorno local. La aplicación rechaza la base sembrada al arrancar en modo producción.
- [Agente AG-06](src/services/agents/finance/README.md). Se habilita con `AI_API_URL`, `AI_API_KEY` y `AI_MODEL`. Cuando está habilitado, el usuario decide si envía las partidas conocidas al proveedor para pedir una explicación. La aplicación calcula los importes siempre en Express.
- El comprador puede usar **Explicar la comparación** para contrastar dos escenarios con AG-07. Se requiere la misma configuración de IA que AG-06. React muestra los campos comparables, los límites y enlaces a las dos fichas. Express calcula la diferencia y verifica las partidas compartidas.
- AG-05 expone RemateScore calculado por el servidor. Con evidencia parcial, presenta afinidad provisional y excluye los factores faltantes. Los pesos siguen siendo una propuesta no validada.
- Análisis técnico (AG-09) lee características y citas extraídas de la descripción de la ficha; separa riesgos de datos ausentes y conserva el alcance explícito de cada observación. No inspecciona las fotos ni reemplaza una valoración profesional.
- Remy (AG-08) busca el bien y coordina AG-06 y AG-09 cuando se pide analizar una ficha concreta. Si hay varias coincidencias, pide escoger una. La explicación de costos y los hallazgos técnicos se muestran juntos con la fuente original.
- El rol administrador dispone de **Documentos** para enviar PDFs autorizados de hasta 8 MB y 100 páginas. AG-02 extrae texto seleccionable, conserva campos inciertos y citas de página en un borrador privado. Una persona administradora aprueba o rechaza cada borrador; los rechazos requieren un motivo y quedan en el historial con revisor y fecha. La extracción requiere un proveedor de IA configurado.
- El rol administrador puede seleccionar o pegar un CSV de hasta 500.000 bytes con título, categoría, resumen, precio y URL HTTPS de origen. Las filas quedan en revisión. Solo aprobar una fila crea una ficha publicada; un posible duplicado detiene la aprobación. Los reintentos solo se aceptan si conservan el mismo contenido. La pantalla conserva el estado de cada lote y las decisiones por fila con revisor, fecha y motivo obligatorio al rechazar.
- WF-01 cuenta con un endpoint interno autenticado y una exportación n8n que acepta lotes CSV en revisión. La conexión con una fuente concreta sigue pendiente; el lote de prueba debe confirmarse en Importaciones y retirarse después.
- El perfil administrador tiene **Integraciones**, una vista de preparación que informa qué variables están presentes y qué conexiones requieren comprobación. No muestra claves ni marca una integración como conectada solo por tener valores configurados.
- El comprador o administrador puede abrir **Consulta documental**. AG-03 busca fragmentos en páginas aprobadas, pide una respuesta estructurada y valida cada cita contra el texto recuperado. Los documentos pendientes o rechazados no participan.
- `npm test` desde `backend/` ejecuta pruebas unitarias y un recorrido HTTP con PostgreSQL embebido. Las pruebas de AG-01, AG-06 y AG-07 usan respuestas simuladas. Para validar un proveedor real, se necesita configurarlo y ejecutar una consulta.
- La matriz, límites y reportes de ejecución están en [Pruebas](docs/pruebas/README.md).

Desde **Iniciar sesión** se puede crear una cuenta de comprador con aceptación explícita o solicitar recuperación. Desde el nombre de usuario se abre **Mi cuenta**, donde se puede rectificar el nombre y solicitar una baja. La baja requiere la contraseña actual y confirmación, genera un folio pendiente y suspende la cuenta en la misma transacción que revoca las sesiones y los enlaces de recuperación. El administrador revisa los folios en Mi cuenta. Al aprobar, el sistema elimina la identidad y los registros individuales del comprador y acumula únicamente cantidades de solicitudes y transiciones por etapa final. El folio queda desvinculado del usuario y permite consultar el estado desde Iniciar sesión. Con SMTP configurado, la aprobación también intenta enviar un aviso al correo de la cuenta. El folio sigue disponible si falla el correo.

Para habilitar recuperación por correo, configurá `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM` y, si corresponde, `SMTP_USER` y `SMTP_PASSWORD` en el entorno del backend. El primer origen de `CORS_ALLOWED_ORIGINS` debe ser la dirección web de React que recibirá el enlace. En desarrollo el valor predeterminado es `http://127.0.0.1:5173`. Usá un buzón SMTP de pruebas para los datos ficticios. Con credenciales o en producción se exige TLS. El enlace vence a los 20 minutos, cada solicitud invalida el enlace anterior y el cambio de contraseña cierra las sesiones existentes. Las pruebas automatizadas usan un buzón en memoria.

Quedan pendientes confirmar visualmente el lote de prueba WF-01 en RemateCR, conectar WF-01 a una fuente autorizada, AG-04, probar SMTP/IA en el entorno final y preparar el despliegue público. Según la indicación del profesor comunicada por Kevin, WF-01 y WF-02 bastan para la entrega; WF-03 no se considera requisito. Los flujos se importaron y ejecutaron según las capturas compartidas; la integración de WF-01 recibe CSV en revisión y no contiene un adaptador para un portal concreto. Pasos: [guía para conectar n8n](docs/guia-conectar-n8n.md).

## Organización

Las capas permanecen dentro de `src/` y el backend no importa código del frontend:

```text
models → services → controllers → routes → app.js → server.js
```

Ese es el sentido de dependencia entre módulos. Una solicitud HTTP recorre el orden inverso hasta la base de datos; `app.js` compone rutas y middlewares.

| Carpeta | Contenido |
| --- | --- |
| [Frontend](../frontend/) | React: páginas, rutas, componentes y recursos visuales en `design/`. |
| `src/` | API Express separada por capas. |
| `database/` | Migraciones SQL y datos de demostración. |
| `supabase/` | Configuración y migraciones de Supabase. |
| `n8n/` | Workflows exportados. |
| `docs/` | Arquitectura, gobernanza, manuales y entregables. |

La [arquitectura por capas](docs/arquitectura.md) explica la organización del backend. El [inventario de agentes](src/services/agents/README.md) describe sus responsabilidades. Las variables locales están documentadas en [`.env.example`](.env.example).

La integración del tipo de cambio oficial y las condiciones previas para una consulta de identificación de Hacienda se documentan en [Integración con Hacienda](docs/integracion-hacienda.md). El diagrama ER y el índice del diccionario de entidades están en [Modelo de datos](docs/modelo-de-datos.md); la normalización a 3FN aún requiere revisión formal.
