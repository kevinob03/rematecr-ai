# Guia detallada para continuar RemateCR AI en otra PC

Actualizada el 9 de diciembre de 2026. El proyecto vive en un repositorio Git con dos aplicaciones independientes: `backend/` y `frontend/`.

## Antes de salir de esta PC

1. Confirma que los cambios se hayan subido con `git status` limpio.
2. Conserva en un lugar privado el `.env` del backend; **no se sube a Git**. En la otra PC necesitaras volver a crearlo y pegar las credenciales desde tu gestor/portal, nunca desde este documento.
3. Las fotos descargadas localmente de importaciones pueden estar en `backend/.local/listing-images/`; Git las ignora. Si quieres exactamente las mismas fotos, copia esa carpeta por un medio privado. Los datos de Supabase permanecen remotos.
4. n8n se ejecuta por separado del repositorio. El workflow WF-02 esta publicado y activo; WF-01 ya fue probado. Exportaciones JSON versionadas estan en `backend/n8n/workflows/`.

## 1. Obtener el codigo

Abre PowerShell en la carpeta donde guardaras el proyecto:

```powershell
git clone https://github.com/kevinob03/rematecr-ai.git
Set-Location .\rematecr-ai
git switch main
```

Si ya habias clonado el repositorio:

```powershell
Set-Location C:\ruta\a\rematecr-ai
git switch main
git pull --ff-only origin main
```

## 2. Requisitos e instalacion

Instala Node.js LTS y Git. Comprueba que PowerShell los encuentre:

```powershell
node --version
npm --version
git --version
```

Instala cada aplicacion desde su carpeta. Puedes usar dos terminales:

Terminal backend:

```powershell
Set-Location C:\ruta\a\rematecr-ai\backend
npm ci
```

Terminal frontend:

```powershell
Set-Location C:\ruta\a\rematecr-ai\frontend
npm ci
```

## 3. Configurar el backend

Desde la raiz del repositorio:

```powershell
Copy-Item .\backend\.env.example .\backend\.env
```

Abre `backend/.env` en el editor y configura las variables necesarias. Para trabajar contra la base remota Supabase, como minimo confirma:

- `DATABASE_URL`: cadena **Session pooler** del proyecto Supabase correcto.
- `DEMO_DATA=0`.
- `JWT_SECRET`: secreto local fuerte, no reutilices uno publicado o de demostracion.
- `N8N_WORKFLOW_TOKEN`: mismo valor que la credencial Header Auth configurada en n8n, si vas a probar workflows.
- Claves de IA solo si vas a usar esas funciones; SMTP solo si vas a probar correos.

No pegues `.env`, contrasenas, tokens ni claves en GitHub, chat o capturas. Revisa tambien que `backend/.env` siga ignorado (`git check-ignore backend/.env`). La ruta correcta de migraciones es `backend/database/migrations/`.

El proyecto remoto ya tuvo una cuenta administradora y el intento de crear otra indico que ya existia. **No ejecutes** `npm run admin:create` en Supabase salvo que hayas confirmado que la cuenta no existe; el comando es para el bootstrap inicial. Inicia sesion con la cuenta ya creada.

## 4. Arrancar y comprobar la pagina

En terminal backend:

```powershell
Set-Location C:\ruta\a\rematecr-ai\backend
npm run dev
```

Dejala abierta. Debe indicar que escucha en el puerto 4310. En terminal frontend:

```powershell
Set-Location C:\ruta\a\rematecr-ai\frontend
npm run dev
```

Abre `http://127.0.0.1:5173`. El chequeo del backend es `http://127.0.0.1:4310/api/v1/health`; con Supabase configurado debe indicar PostgreSQL saludable. Si la pagina no carga, primero revisa que ambas terminales sigan ejecutandose y que el backend no reporte error de conexion.

## 5. Modo local de demostracion (opcional)

Para probar perfiles rapidos y datos de demostracion sin usar Supabase, detene el backend con `Ctrl+C`. En la terminal backend ejecuta:

```powershell
$env:DATABASE_URL=""
$env:DEMO_DATA="1"
npm run dev
```

Estas variables solo afectan esa terminal. No uses este modo si quieres probar los registros remotos de Supabase. Reiniciar otra terminal elimina esos cambios temporales.

## 6. Estado de n8n y pruebas manuales pendientes

- WF-02 esta publicado; su horario diario es 8:00, zona `America/Costa_Rica`. Al mover el backend a otra PC, revisa el nodo HTTP Request: `127.0.0.1` apunta a la computadora donde corre n8n y puede requerir cambio si n8n/backend estan en equipos distintos.
- WF-01 fue ejecutado con exito en n8n. En RemateCR, confirma que el lote de prueba aparezca en **Importaciones** y rechazalo para limpiar la cola.
- No se requiere WF-03 para esta entrega, segun la confirmacion del profesor.
- Todavia no hay un origen automatico autorizado para cargar bienes reales. No conectes scraping ni republicacion de fichas/fotos hasta confirmar permisos.
- El proyecto tiene integraciones de Hacienda para tipo de cambio y consulta de identificacion; si fallan en casa, confirma conexion a internet y revisa el registro del backend. El formulario conserva alternativa manual.

## 7. Pendientes de la cuenta y operacion

1. Inicia sesion como el administrador remoto ya creado.
2. Verifica el lote de prueba WF-01 y dejalo rechazado/retirado.
3. Si vas a probar correo, configura SMTP en `backend/.env` y valida recuperacion/cierre con un buzon propio.
4. Consulta `tareas-manuales.md` para decisiones y pasos que requieren acceso personal: fuente de datos autorizada, textos finales de privacidad, correo y despliegue.
5. Consulta `estado-del-proyecto.md` para el avance, las brechas de la rubrica y evidencia disponible.

## Documentos de referencia

- [Estado del proyecto y checklist docente](estado-del-proyecto.md)
- [Tareas manuales pendientes](tareas-manuales.md)
- [Guia para conectar n8n](guia-conectar-n8n.md)
- [Modelo de datos, DER y diccionario](modelo-de-datos.md)
- [Integracion de Hacienda](integracion-hacienda.md)
