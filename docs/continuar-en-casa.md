# Continuar RemateCR AI en casa

Revisado el 2 de diciembre de 2026. Esta guía permite retomar el trabajo desde el estado guardado en GitHub sin exponer claves.

## Estado guardado

- Repositorio: `https://github.com/kevinob03/rematecr-ai`
- Rama: `main`
- Usá la punta más reciente de `main`; esta guía se guarda junto con el avance actual.
- Avance estimado: **75% completado; queda 25%**. Ver [estado del proyecto](estado-del-proyecto.md).
- El árbol de trabajo estaba limpio al guardar esta guía.

## Arrancar la aplicación

Desde la carpeta raíz del repositorio:

```powershell
npm install
npm run dev
```

Abrí `http://127.0.0.1:5173`. La API responde en `http://127.0.0.1:4310/api/v1/health`.
Se requiere Node.js 24 o superior. Si ya había una instancia abierta, detenela con `Ctrl+C` antes de iniciar otra.

## Entorno y claves

- `backend/.env` está excluido de Git. Nunca subas ese archivo ni pegues sus valores en el chat.
- Si seguís en la misma computadora, conservá el archivo local existente.
- Si retomás desde otra computadora, copiá `backend/.env.example` a `backend/.env` y recuperá las claves directamente desde las cuentas o el gestor de contraseñas autorizado. `.env` no se descarga desde GitHub.
- Gemini está configurado como principal, Groq como respaldo y DeepSeek como último respaldo. DeepSeek puede generar cargos; el titular autorizó su uso.
- No uses información personal en las pruebas. La validación de conectividad envía una consulta sintética.

## Próxima sesión: orden de trabajo

1. Ingresá con el botón **Entrar como Administrador** en el acceso rápido local.
2. Abrí **Integraciones** y usá **Probar conexión de IA**. El panel debe indicar qué proveedor respondió.
3. Cerrá sesión y entrá como **Comprador**. Abrí **Comparar** y ejecutá **Explicar la comparación** para validar AG-07.
4. Anotá cualquier error en `docs/tareas-manuales.md`, sin incluir claves, tokens ni datos personales.

## Pendientes que necesitan decisiones o cuentas

- SMTP: elegir un servicio y buzón de pruebas; validar recuperación y aviso de cierre.
- n8n/WF-02: importar en la instancia que se vaya a usar y guardar el token como credencial, nunca dentro del workflow.
- WF-01: elegir y autorizar una fuente de bienes antes de conectarla.
- WF-03: elegir repositorio documental y frecuencia de sincronización.
- AG-04: definir imágenes autorizadas y atributos visibles que se analizarán.
- Staging/producción: elegir proveedor, dominio, PostgreSQL, HTTPS y gestión de secretos; después ejecutar la revisión final de seguridad y aceptación.

## Archivos para orientarse

- [`docs/estado-del-proyecto.md`](estado-del-proyecto.md): avance, seguridad implementada y pendientes.
- [`docs/tareas-manuales.md`](tareas-manuales.md): lista breve de gestiones que requieren tu intervención.
- [`docs/guia-manual-por-fases.md`](guia-manual-por-fases.md): recorrido detallado por fases.
- [`docs/descripcion-del-sitio.md`](descripcion-del-sitio.md): funciones actuales y límites de la demostración.

