# Continuar RemateCR AI en casa

**Actualizado: 8 de diciembre de 2026**

**Rama de trabajo: `main`**

El proyecto está dividido en dos aplicaciones independientes: `backend/` (Express, SQL, Supabase y n8n) y `frontend/` (React/Vite y recursos de diseño). Instalá y ejecutá cada una desde su propia carpeta.

## 1. Obtener el proyecto

En PowerShell:

```powershell
git clone https://github.com/kevinob03/rematecr-ai.git
Set-Location rematecr-ai
```

Si ya tenés una copia, actualizala desde la carpeta `rematecr-ai`:

```powershell
git pull origin main
```

## 2. Instalar dependencias

Abrí dos terminales de PowerShell en la carpeta del repositorio.

Terminal 1, backend:

```powershell
Set-Location backend
npm ci
Copy-Item .env.example .env
```

Terminal 2, frontend:

```powershell
Set-Location frontend
npm ci
```

## 3. Configurar Supabase

Completá `backend/.env` con los valores privados de tu proyecto Supabase y de los proveedores que vayas a usar. En `DATABASE_URL` usá la cadena de conexión de **Session pooler** que aparece en Supabase → **Connect**. Para conectar la base remota, configurá `DEMO_DATA=0`.

El archivo `backend/.env` está ignorado por Git. No lo subas ni compartas capturas que muestren sus valores. Las migraciones SQL del proyecto están versionadas en `backend/supabase/migrations/`; las migraciones aplicadas en el proyecto Supabase remoto no se copian junto con el código.

La cuenta administradora de Supabase ya fue creada durante la configuración en la universidad. Usá esa misma cuenta y la contraseña que guardaste de forma privada. No vuelvas a ejecutar `npm run admin:create` para recrearla. Ese comando sirve únicamente para crear el primer administrador cuando todavía no existe uno.

## 4. Iniciar la aplicación conectada a Supabase

En la terminal 1, desde `backend/`:

```powershell
npm run dev
```

En la terminal 2, desde `frontend/`:

```powershell
npm run dev
```

Abrí <http://127.0.0.1:5173>. El backend debe responder en <http://127.0.0.1:4310/api/v1/health>. El frontend de Vite reenvía las solicitudes de API al backend local.

## 5. Modo de demostración local, opcional

Para usar datos locales de demostración sin escribir en Supabase, detené el backend con `Ctrl+C`. En la terminal del backend ejecutá:

```powershell
$env:DATABASE_URL=""
$env:DEMO_DATA="1"
npm run dev
```

Estas variables solo duran en esa terminal. **No uses `DEMO_DATA=1` mientras `DATABASE_URL` apunte a Supabase**, porque el modo demo puede insertar datos de demostración en la base configurada.

Los botones de acceso rápido están disponibles para las cuentas demo de desarrollo cuando se inicia este modo. No son accesos rápidos a las cuentas reales de Supabase.

## 6. Imágenes guardadas localmente

Las imágenes descargadas al importar bienes se guardan en `backend/.local/listing-images/`. Esa carpeta está excluida de Git y no viaja con el repositorio. Si necesitás conservar las mismas imágenes en otra computadora, transferí la carpeta por un medio privado y colocala en la misma ruta. Si no la transferís, las imágenes locales importadas no estarán disponibles en casa; los registros de la base Supabase sí seguirán en la base remota.

## 7. Estado funcional a continuar

- La revisión de importaciones tiene tabla, filtros, selección por casillas y acciones para aprobar o desaprobar filas.
- La importación de BN Venta de Bienes obtiene descripción y valores informativos/de avalúo para revisión antes de publicar.
- Los registros y estados de importación viven en la base configurada; las imágenes guardadas localmente requieren la transferencia indicada arriba.
- Para el trabajo restante, consultá [tareas manuales](tareas-manuales.md) y [estado del proyecto](estado-del-proyecto.md).
