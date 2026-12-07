# Continuar RemateCR AI en casa

**Actualizado: 7 de diciembre de 2026**

**Rama:** `main`

**Avance estimado:** 84% implementado; 16% pendiente, principalmente validación del catálogo con fuentes y operación manual.

Esta guía recoge el estado de esta copia del proyecto para continuar en otro equipo. No compartas credenciales por chat ni las agregues a Git.

## Estado al momento del traspaso

- Supabase `remateCR` está activo. El esquema aplicado incluye 27 tablas públicas con RLS. Se confirmó que la conexión de backend a la base responde correctamente.
- La base remota tiene cero administradores y cero publicaciones; el inventario local de demostración no se debe tratar como inventario real.
- El backend incluye una vista previa de datos abiertos mensuales de SICOP. Es una consulta administrativa de solo lectura: no crea ni publica bienes y no descarga fotos.
- La consulta del archivo de diciembre 2026 encontró un procedimiento mixto de vehículos y microscopios. El monto es del procedimiento, no un precio individual de vehículo. No se encontró un inmueble publicable. Revisá el cartel y cada bien antes de cargar una publicación.
- La fuente es el conjunto de datos de contratación pública de SICOP. Su disponibilidad pública no confirma por sí sola permiso para republicar imágenes o información de un bien; respetá los términos de la fuente y enlazá a la ficha oficial.

## 1. Traer el proyecto

Si todavía no existe en esta computadora:

```powershell
git clone https://github.com/kevinob03/rematecr-ai.git
Set-Location rematecr-ai
```

Si ya tenés una copia:

```powershell
git switch main
git pull origin main
```

Instalá dependencias desde la raíz del repositorio:

```powershell
npm install
```

Usá Node.js 24 o una versión compatible con la configuración del proyecto.

## 2. Configurar la conexión local a Supabase

Creá `backend/.env` a partir de la plantilla si todavía no existe:

```powershell
Copy-Item backend/.env.example backend/.env
```

En el panel de Supabase abrí el proyecto `remateCR` → **Connect** y copiá la URI de **Session pooler** al valor `DATABASE_URL` en `backend/.env`. Conservá `DEMO_DATA=0` para usar la base real. El archivo `.env` está excluido de Git.

Las claves de proveedores de IA son opcionales para iniciar y revisar el catálogo. Si se necesitan, cargá las tuyas localmente en `backend/.env`; no las pegues en el repositorio, en esta guía ni en el chat.

## 3. Iniciar y comprobar la aplicación

Desde la raíz:

```powershell
npm run dev
```

- Frontend: `http://127.0.0.1:5173`
- Salud del backend: `http://127.0.0.1:4310/api/v1/health`

La comprobación esperada del backend es `status: ok` y `database: ok`. Si falla la base, revisá `DATABASE_URL`, la contraseña del pooler y que Supabase permita conexiones desde tu red.

## 4. Crear el primer usuario administrador

La base remota aún no tiene una cuenta administrativa. Una vez configurado el `.env`, ejecutá desde la raíz:

```powershell
npm run admin:create -w @rematecr/backend
```

El asistente solicita confirmación de las políticas, nombre, correo y contraseña. Escribí la contraseña directamente en la terminal; no la compartas. Después iniciá sesión en la página con esa cuenta.

## 5. Consultar candidatos de SICOP

Entrá como administrador a **Importaciones** y usá la vista previa de remates abiertos. Revisá manualmente el procedimiento y su cartel en SICOP. La vista previa no autoriza a publicar automáticamente: verificá descripción individual, precio, condición, ubicación, vigencia y derechos de uso de cada foto. Si es un lote mixto y no hay datos por unidad, no lo presentes como un vehículo individual.

Enlaces oficiales:

- Datos abiertos y descargas: <https://www.observatoriocomprapublica.go.cr/descargas-sicop/>
- Consulta de procedimientos SICOP: <https://www.sicop.go.cr/app/module/bid/public/tenders>

## Trabajo pendiente

1. Verificar cada candidato contra el cartel y determinar si existe permiso y base suficiente para publicar cada bien por separado.
2. Incorporar fichas reales solo con precio, detalles y fotografías verificables y con uso permitido; guardar el enlace a la fuente.
3. Revisar las políticas de retención, privacidad y moderación del catálogo antes de una demostración pública.
4. Completar validación integral y documentar el flujo manual de revisión y publicación.

Para el estado detallado y las tareas manuales, consultá [estado del proyecto](estado-del-proyecto.md), [tareas manuales](tareas-manuales.md) y [fuentes del catálogo](catalogo-fuentes-y-reutilizacion.md).
