# Estado y checklist de RemateCR AI

**Actualizado: 11 de diciembre de 2026.** Este documento refleja el código del repositorio, las comprobaciones ejecutadas en esta sesión y las confirmaciones manuales compartidas por Kevin. El avance no es una nota del profesor.

## Verificación de esta sesión

- [x] Nuevos adaptadores de importación para CCSS y Banco Popular conectados al flujo existente de revisión administrativa; no añaden migraciones ni publican fichas directamente.
- [x] node --check sobre los módulos/rutas de backend modificados y npm run build del frontend completados en esta sesión.
- [ ] Falta el recorrido manual de CCSS y Banco Popular, incluida la importación y rechazo de una sola ficha del Banco Popular.
- [x] Backend: `npm test` — **47 aprobadas, 0 fallidas, 0 omitidas**; incluye pruebas con PostgreSQL embebido y respuestas externas simuladas.
- [x] Frontend: `npm run build` completó correctamente con Vite.
- [x] Frontend: compilación de producción repetida tras añadir preferencias de accesibilidad visual.
- [x] Backend en ejecución: `GET /api/v1/health` devolvió `status: ok`, `database: ok`.
- [x] El usuario confirmó que ejecutó la migración `026_ai_execution_agent_09.sql` en el SQL Editor de Supabase y recibió `Success. No rows returned`.
- [x] La misma modificación está versionada para Supabase en `supabase/migrations/20261210120000_ai_execution_agent_09.sql`; el SQL Editor remoto se modificó manualmente.
- [x] La ficha de la aplicación conectada a la base remota devolvió las dos propiedades del catálogo con `sourceEvidence` versión `bn-detail-evidence-v1` y `financialNotes` cuando corresponden.
- [x] Los cambios nuevos tienen pruebas automatizadas para extracción BN, AG-06, AG-08 y AG-09.
- [ ] Falta el recorrido manual como comprador en la interfaz para revisar visualmente Análisis técnico, RemateScore y la respuesta combinada de Remy.

## Trabajo realizado

### Extracción de fichas BN

- [x] El adaptador consulta la ficha individual original y conserva URL y fecha de extracción.
- [x] Extrae tipo de inmueble, área de terreno y construida, ubicación y los valores informativo y de avalúo; para vehículos extrae marca, modelo, año, kilometraje o condición solo cuando la ficha los expresa.
- [x] Guarda evidencia de campos publicados y no publicados, con estado, unidad y cita breve. Un campo vacío no se completa por inferencia.
- [x] Identifica frases de la descripción sobre servidumbres/gravámenes, linderos, servicios, ocupación, ambiente, reparaciones y observaciones de vehículos.
- [x] Guarda por separado importes aproximados o condicionales descritos en la fuente. AG-06 los muestra como notas; no los suma automáticamente al costo de adquisición.
- [x] Se actualizaron los dos registros existentes de propiedades en Supabase con los detalles extraídos, sin crear duplicados ni traer contactos.
- [x] El método y los límites de extracción están documentados en [Método de extracción por fuente](metodo-extraccion-fuentes.md); CCSS y Banco Popular ya usan adaptadores independientes descritos en [Catálogos públicos para Importaciones](catalogos-publicos-importacion.md).

### Catálogos de importación adicionales

- [x] **CCSS:** adaptador para los catálogos IVM y Activos / SEM. Las fichas que muestran “Próximamente en venta” o no confirman venta actual no se pueden importar. En la consulta de esta sesión se detectaron 62 fichas en ese estado.
- [x] **Banco Popular:** inmuebles y vehículos por categoría; solo permite seleccionar registros que la fuente marque “En Venta”. La ficha detallada se consulta al importar; descripción, foto y procedencia pasan a revisión por fila.
- [x] La integración excluye URLs arbitrarias, requiere rol administrador y limita selección/descargas. No necesitó cambios de base de datos.
- [ ] BCR no está integrado: la consulta automatizada revisada fue bloqueada por protección anti-bot. No se intenta evadirla.
- [ ] Confirmar condiciones de reutilización de datos e imágenes de CCSS y Banco Popular antes de publicar sus fichas a visitantes.
- [ ] Completar el recorrido manual descrito en [Catálogos públicos para Importaciones](catalogos-publicos-importacion.md).

### Agentes

- [x] AG-09 Análisis técnico devuelve ventajas, riesgos citados, campos faltantes y completitud sin convertir una condición de construcciones en condición del terreno.
- [x] AG-06 separa explicación de costos calculados de notas económicas publicadas en la descripción.
- [x] AG-08 Remy ahora clasifica la intención; al solicitar análisis busca el bien, pide selección si hay varias coincidencias y coordina AG-06 y AG-09 para una ficha concreta. Si uno falla, conserva el resultado disponible y señala el estado parcial.
- [x] Remy devuelve descripción, ubicación y enlace de procedencia del bien. La interpretación se limita a la ficha y a los importes registrados.
- [x] Se implementó cobertura automatizada de estos comportamientos.
- [ ] AG-04 Visión permanece reservado hasta definir imágenes autorizadas y los atributos visuales que debe detectar.
- [ ] La validación académica de pesos de RemateScore y la matriz completa de permisos/documentación para cada agente todavía requieren revisión.

### Accesibilidad visual e interacción

- [x] El encabezado ofrece un panel de accesibilidad operable por teclado con cierre mediante Escape y retorno del foco al botón que lo abrió.
- [x] Se puede ampliar el texto al 125% o 150%, activar contraste alto y reducir movimiento; las preferencias se conservan en el navegador.
- [x] La preferencia de movimiento reducido respeta la configuración del sistema por defecto, detiene la rotación automática de la portada y mantiene un control para avanzar imágenes manualmente.
- [x] La rotación automática de imágenes ahora incluye pausa/reanudación, y los botones de perfil y accesibilidad tienen nombres accesibles.
- [x] La identidad y el cierre de sesión del encabezado se agruparon en un desplegable compacto con acceso a perfil; cierra al hacer clic fuera o con Escape.
- [x] El catálogo usa el ancho disponible: resumen en dos paneles y resultados en dos columnas en pantallas amplias, con una columna en móvil para conservar legibilidad.
- [x] El modo de alto contraste refuerza texto, bordes, enlaces y foco, tanto en tema claro como oscuro.
- [ ] Esto no equivale a una certificación WCAG: faltan recorridos manuales con teclado y lector de pantalla y revisión de contraste en todas las vistas/estados.

## Checklist docente: requisitos que estaban Parciales o No

| Requisito de la rúbrica | Estado actual verificable | Pendiente para cerrarlo |
| --- | --- | --- |
| 34. Conexión a SQL relacional | Implementado y conectado; salud de la API y lecturas desde PostgreSQL/Supabase responden correctamente. | Adjuntar evidencia de conexión en la entrega y cotejar la instancia limpia. |
| 35–37. DER, diccionario y 3FN | Diagrama, campos, tipos, PK/FK y revisión técnica están en [Modelo de datos](modelo-de-datos.md). | Cotejar todo con el esquema remoto y obtener aceptación del profesor. JSONB guarda detalles variables de fuentes y no se presenta como normalizado campo por campo. |
| 38–41. Seguridad de datos, auditoría, gobernanza, scripts y seed | Hay usuarios/roles, bitácora de agentes, aceptación de políticas, flujo de baja y migraciones versionadas; las pruebas usan PostgreSQL embebido. | Hacer revisión final de todas las relaciones, seeds y migraciones en una instancia limpia y conservar evidencia. |
| 42–47. Contraseñas, JWT y autorización | bcrypt, JWT con expiración y claims mínimos, cierre de sesión y middleware backend por rol están implementados. | Ejecutar y guardar recorrido manual por rol, incluyendo rechazo de acceso en endpoints protegidos. |
| 48–51. Agentes | AG-01, AG-02, AG-03, AG-05, AG-06, AG-07, AG-08 y AG-09 cuentan con servicios separados; AG-04 está pendiente. Las ejecuciones disponibles se registran. | Verificar matriz de rol y trazabilidad agente por agente; completar documentación uniforme. AG-08 ahora coordina AG-06 y AG-09. |
| 53–57. API externa | El backend integra Hacienda para tipo de cambio e identificación, con validación/timeout y alternativa manual en registro; no expone credenciales al frontend. | Guardar evidencia de una respuesta real vigente y documentar las APIs y sus límites en la entrega. |
| 59–61. n8n | WF-01 y WF-02 están en la carpeta de workflows; el historial/capturas compartidos muestran ejecución de ambos flujos. El profesor indicó que WF-01 y WF-02 bastan y WF-03 no se exige. | Confirmar que el lote de prueba de WF-01 llegó a Importaciones y retirarlo; adjuntar exportaciones y evidencia de ejecución/documentación. |
| 62–67. Frontend React y autenticación | Registro, inicio/cierre de sesión, aceptación de políticas, rutas protegidas, estados visuales y controles básicos de accesibilidad están implementados. | Completar recorrido responsive, teclado/lector de pantalla y matriz de roles con capturas; validar contraste en todas las vistas. |
| 68–72. Pruebas | `npm test` pasa con 47 casos; incluye flujos HTTP, servicios, agentes, entrada BN y fallos simulados. | Agregar/cotejar matriz de cobertura exhaustiva si la rúbrica requiere prueba de todos los controladores y middlewares. Los tests no sustituyen la aceptación manual. |
| 78–83. Gobernanza (Ley 8968) | Existen páginas de privacidad/términos, aceptación registrada, rectificación y solicitud de baja; una baja aprobada conserva estadísticas anónimas. | Confirmar responsable y canal reales, plazos y proveedores; validar los textos con el profesor y probar notificación SMTP/recorrido completo. |

## Seguridad implementada en el código

- [x] Contraseñas con bcrypt, mensajes de autenticación genéricos, JWT limitado y sesiones revocables.
- [x] Autorización backend por rol, validación de entradas, límites de solicitudes y tamaño, protección de origen, Helmet/CSP y cabeceras de no-cache para respuestas sensibles.
- [x] Secretos leídos desde el entorno del backend y `.env` excluido de Git; `.env.example` no contiene credenciales reales.
- [x] Endpoint interno de n8n requiere token y compara la credencial en tiempo constante.
- [x] Documentos/fotos se validan y quedan fuera del frontend; las citas documentales se contrastan con el texto extraído.
- [ ] Antes de producción faltan revisión independiente, TLS y dominios finales, mínimo privilegio, respaldos con restauración probada, configuración CORS final y almacenamiento persistente de objetos.

## Acciones que requieren a Kevin

1. **Probar la interfaz actual:** iniciar sesión como comprador, abrir las dos propiedades y revisar Análisis técnico; luego abrir Remy y seleccionar un bien para verificar respuesta combinada y enlace de fuente. Guardar capturas sin exponer datos privados.
2. **Validar accesibilidad visual e interacción:** en tema claro y oscuro, probar texto grande/muy grande, contraste alto, reducción de movimiento, pausa/avance de la portada y menú de cuenta (teclado, Escape y clic fuera); revisar que el foco se vea, que el catálogo en dos columnas siga legible y que no quede contenido oculto en móvil.
3. **Limpiar WF-01:** abrir Importaciones, comprobar el lote de prueba ejecutado en n8n y rechazarlo si llegó. No retirar otros lotes.
4. **Cerrar evidencia del profesor:** enseñar el DER, diccionario, revisión de 3FN, el resultado de `npm test`, salud de Supabase y las ejecuciones de WF-01/WF-02. Preguntar si acepta el alcance de 2 workflows y el método de prueba de 3FN.
5. **Confirmar uso BN antes de publicación pública:** conservar la autorización comunicada por Kevin y confirmar por escrito el alcance permitido para consulta automatizada, almacenamiento, exhibición y fotografías. La demo actual es académica y mantiene revisión administrativa.
6. **Elegir integraciones finales:** habilitar SMTP si se quiere probar recuperación/baja por correo; confirmar proveedor y política de IA antes de producción.
7. **Cierre de producción:** seleccionar hosting, dominio HTTPS, almacenamiento de imágenes, respaldos y rotación de secretos.

## Avance aproximado

**Aproximadamente 88% completado; queda cerca de 12%.** Es una estimación de hitos y no una calificación. Se calcula con el esquema previo de 20% anteproyecto/diseño, 45% aplicación, 15% gobernanza/seguridad, 10% integraciones y 10% validación/despliegue. La mayor parte restante depende de recorridos con cuentas y servicios reales, evidencia y aceptación del profesor, permisos de fuentes y preparación de producción.

## Referencias de continuidad

- [Tareas manuales](tareas-manuales.md)
- [Método de extracción por fuente](metodo-extraccion-fuentes.md)
- [Catálogos públicos para Importaciones](catalogos-publicos-importacion.md)
- [Modelo de datos](modelo-de-datos.md)
- [Plan de pruebas](pruebas/README.md)
- [Informe de pruebas](pruebas/informe-2026-12-10.md)
- [Guía n8n](guia-conectar-n8n.md)
