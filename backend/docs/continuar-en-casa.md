# Continuar RemateCR AI en otra PC

**Actualizada: 11 de diciembre de 2026.** Esta guía deja el repositorio en el mismo estado de código y conecta la nueva computadora a los mismos servicios remotos. El código se recupera de GitHub; los secretos, el estado local de n8n y algunos archivos de imagen no se guardan en Git.

## Qué se comparte y qué no

| Elemento | Cómo aparece en la otra PC |
| --- | --- |
| Código, migraciones, Governance Pack, documentación, pruebas y exportaciones de WF-01/WF-02 | Se descargan con `git clone` o `git pull`. |
| Registros y esquema que están en el proyecto Supabase actual | Siguen en la base remota. Hay que configurar `DATABASE_URL` para conectarse a ese mismo proyecto. |
| `backend/.env` y credenciales de IA, Supabase, JWT, SMTP y n8n | No están en Git. Hay que transferir el archivo de forma privada o volver a configurarlo. |
| Credenciales, ejecuciones, usuarios y workflows guardados dentro de n8n | No se sincronizan con Git. Hay que entrar a esa instancia o importar los JSON y recrear las credenciales. |
| Archivos locales de `backend/.local/` | Git los ignora. Copiá `backend/.local/listing-images/` si querés conservar fotos servidas desde esta computadora. La base local de demostración no se necesita para conectarse a Supabase. |
| `node_modules/` y `frontend/dist/` | No se transfieren; se reinstalan o generan en la nueva PC. |

## 1. Descargar el proyecto

Instalá Git y **Node.js 24 o superior**. Abrí PowerShell en la carpeta donde quieras guardar el proyecto.

### Si esta es una instalación nueva

```powershell
Set-Location $HOME\Desktop
git clone https://github.com/kevinob03/rematecr-ai.git
Set-Location .\rematecr-ai
git switch main
git log -1 --oneline
```

### Si ya habías clonado el repositorio

Primero comprobá si tenés trabajo local:

```powershell
Set-Location C:\ruta\a\rematecr-ai
git status --short
```

Si hay cambios que querés conservar, guardalos antes de actualizar. Luego:

```powershell
git switch main
git pull --ff-only origin main
git log -1 --oneline
```

No uses `git reset --hard` para resolver cambios locales: podría borrarlos.

El commit subido más recientemente durante esta sesión fue `ddc976f` (**Integra catálogos públicos y Governance Pack**). Después de actualizar esta guía, comprobá el nuevo commit con `git log -1 --oneline`.

## 2. Instalar las dependencias

Ejecutá `npm ci` en cada aplicación. Son dos carpetas independientes y no hay un `package.json` en la raíz.

```powershell
Set-Location C:\ruta\a\rematecr-ai\backend
npm ci
```

En otra terminal:

```powershell
Set-Location C:\ruta\a\rematecr-ai\frontend
npm ci
```

## 3. Configurar el acceso a Supabase

En `backend/`, copiá la plantilla **solo si todavía no existe** el archivo `.env`:

```powershell
Set-Location C:\ruta\a\rematecr-ai
if (-not (Test-Path .\backend\.env)) {
  Copy-Item .\backend\.env.example .\backend\.env
} else {
  Write-Host 'backend/.env ya existe; no se sobrescribió.'
}
```

Abrí `backend/.env` localmente en el editor. Para que esta PC use la misma base y configuración, trasladá los valores de la PC anterior mediante un medio privado, o volvé a cargarlos desde los paneles de cada proveedor. **No los pegues en GitHub, en esta guía, en el chat ni en capturas.**

Para la conexión existente revisá, como mínimo:

- `DATABASE_URL`: la URI **Session pooler** del mismo proyecto Supabase, desde **Connect → Session pooler**. No uses una URI de otro proyecto.
- `DEMO_DATA=0`: evita iniciar con datos de demostración en vez de la base remota.
- `JWT_SECRET`: usá el mismo secreto privado de esta PC para mantener consistente la validación de sesiones entre las dos instalaciones. Si no lo tenés, generá uno nuevo de al menos 32 bytes; los usuarios tendrán que iniciar sesión otra vez con los tokens nuevos.
- `PORT=4310` y `FRONTEND_PORT=5173`, si querés conservar las direcciones usadas por esta aplicación. En desarrollo esos son los valores predeterminados.
- `CORS_ALLOWED_ORIGINS`: en desarrollo normalmente puede quedar vacío; Express ya permite los orígenes locales con esos puertos. Solo definilo si cambias el origen del frontend.
- `N8N_WORKFLOW_TOKEN`, solo si conectarás n8n. Debe ser exactamente el mismo secreto que la credencial de n8n, pero en el backend se guarda sin `Bearer `.
- `AI_API_URL`, `AI_API_KEY`, `AI_MODEL` y las variables del proveedor de respaldo, solo si vas a probar los agentes. DeepSeek requiere además `AI_DEEPSEEK_ENABLED=true` y su propia clave.
- Variables `SMTP_*` y `MAIL_FROM`, solo si vas a probar recuperación de contraseña o correos.

Comprobá que el archivo sigue excluido de Git:

```powershell
git check-ignore backend/.env
```

Debe mostrar `backend/.env`. No ejecutes `npm run admin:create`: la base remota ya tiene administrador. Usá la cuenta existente; esta guía no guarda contraseñas.

### Migraciones

La migración `026_ai_execution_agent_09.sql` ya se ejecutó en el SQL Editor del proyecto Supabase y terminó con `Success. No rows returned`. En esta PC, si conectás el mismo proyecto, **no la vuelvas a ejecutar**. Tampoco ejecutes `supabase db push` hasta comparar el historial de migraciones de Supabase con el esquema remoto: esa migración se aplicó manualmente y puede no estar registrada igual en el historial CLI. Las filas remotas no se copian con Git y no hace falta recrearlas.

## 4. Recuperar las fotos guardadas localmente

Si la PC anterior tiene archivos en `backend/.local/listing-images/` y querés que esas imágenes sigan apareciendo, copiá esa carpeta por USB u otro medio privado a la misma ruta dentro del repositorio clonado. No subas imágenes ni datos personales al repositorio. Si no existe o está vacía, seguí con el arranque y revisá cuáles fichas dependen de esos archivos.

`backend/.local/postgres/` contiene datos locales de demostración. Para el modo Supabase no se necesita y no reemplaza una copia de seguridad de la base remota.

## 5. Iniciar el backend y el frontend

Usá dos terminales de PowerShell. Desde la primera:

```powershell
Set-Location C:\ruta\a\rematecr-ai\backend
npm run dev
```

Dejala abierta. El backend debería indicar que escucha en el puerto `4310` y que la base PostgreSQL está conectada. Comprobá en el navegador:

```text
http://127.0.0.1:4310/api/v1/health
```

La respuesta esperada incluye `status: ok` y `database: ok`. Si indica error de base, revisá `DATABASE_URL`, la contraseña de conexión y que el proyecto Supabase esté disponible; no cambies a datos demo sin querer.

Desde la segunda terminal:

```powershell
Set-Location C:\ruta\a\rematecr-ai\frontend
npm run dev
```

Abrí `http://127.0.0.1:5173`. Para detener cada proceso, volvé a su terminal y presioná `Ctrl+C`.

### Catálogos nuevos en Importaciones

En **Importaciones** aparecen las pestañas **CCSS** y **Banco Popular**, además de SICOP y BN. La consulta y selección requieren iniciar sesión como administradora. Cada ficha importada queda pendiente de aprobación; no se publica directamente.

- En CCSS, las fichas que dicen “Próximamente en venta” se muestran para consulta y no se pueden importar.
- En Banco Popular, solo se seleccionan fichas cuyo estado indique “En Venta”; al importar se consulta su detalle y se lleva la imagen disponible a revisión.
- Confirmá el enlace original y el estado vigente antes de aprobar. La autorización comunicada para BN no se extiende a CCSS ni Banco Popular; verificá los permisos de datos e imágenes antes de publicación pública.
- Si las pestañas aparecen pero la consulta devuelve `404 No encontramos este recurso`, confirmá que el backend que escucha en el puerto `4310` se inició desde el `backend/` de este clon y con el código actualizado. Después de reiniciar, revisá la terminal para confirmar que arrancó sin error y recargá la página.

### Perfiles rápidos de demostración sin tocar Supabase

Solo si necesitás probar los accesos rápidos locales, detené el backend. En una terminal nueva, desde `backend/`, ejecutá:

```powershell
Set-Location C:\ruta\a\rematecr-ai\backend
$env:DATABASE_URL = ''
$env:DEMO_DATA = '1'
npm run dev
```

Eso inicia la base local de demostración para ese proceso; no modifica Supabase. Para volver a la cuenta real, detené el proceso con `Ctrl+C`, cerrá esa terminal y arrancá el backend en una terminal nueva sin esas variables temporales. En el modo demo usá las cuentas de demostración indicadas en `backend/README.md`; no se sincronizan con los usuarios de Supabase.

## 6. n8n en la otra computadora

Si n8n está instalado globalmente en Windows, iniciá una terminal de PowerShell y ejecutá:

```powershell
n8n start
```

Dejá la terminal abierta y abrí `http://localhost:5678`. Si PowerShell bloquea el shim, probá `n8n.cmd start`. Esta instalación es independiente del repositorio.

Los JSON versionados están en `backend/n8n/workflows/`, pero Git **no** copia el usuario de n8n, sus credenciales, ejecuciones, activación ni los cambios no exportados. Iniciá sesión en la instancia que usarás. Si es una instancia nueva, importá desde archivo:

- `backend/n8n/workflows/WF-01_Ingreso_CSV.json`
- `backend/n8n/workflows/WF-02_Alertas.json`

Luego recreá en n8n la credencial **Header Auth** usada por los nodos HTTP:

- Header name: `Authorization`
- Value: `Bearer ` seguido del valor vigente de `N8N_WORKFLOW_TOKEN` de `backend/.env`.

No incluyas el token en los JSON del workflow. Revisá las URL de los nodos: `127.0.0.1` se refiere a la computadora donde se ejecuta n8n. Si n8n y el backend no corren en el mismo equipo, el backend debe tener una dirección alcanzable desde n8n. Probá los workflows antes de activarlos y comprobá el lote WF-01 en **Importaciones**; si queda pendiente, rechazá únicamente ese lote de prueba.

Si olvidaste la contraseña de la instancia local anterior, la pantalla de recuperación no puede enviar correo mientras n8n no tenga correo configurado. Usá la recuperación oficial de acceso de esa instalación o creá una instancia nueva; importar los JSON no restaura esa contraseña.

## 7. Governance Pack

El pack está en la raíz del repositorio para cumplir la plantilla del curso; no es una pantalla nueva de RemateCR. Incluye `AGENTS.md`, tres ADRs, inventario de datos, registro de riesgos, plantilla de PR y verificador de GitHub Actions.

Desde la raíz de `rematecr-ai`, se puede generar el reporte local con:

```powershell
node .github/governance-pack/verificar-pack.mjs
```

El verificador revisa estructura y campos requeridos, no confirma que cada afirmación describa el código. Revisá los ADRs y el inventario cuando cambien proveedores, datos o procesos. El workflow **Governance Pack** se ejecuta en GitHub cuando un pull request modifica los archivos del pack (también se puede iniciar manualmente desde Actions); no reemplaza la revisión humana.

## 8. Comprobación inicial y trabajo pendiente

Desde `backend/`, las verificaciones disponibles son:

```powershell
npm test
```

Desde `frontend/`, para comprobar la compilación:

```powershell
npm run build
```

La última verificación registrada antes de esta guía fue: **47 pruebas de backend aprobadas**, compilación de frontend correcta y endpoint de salud conectado a PostgreSQL. No son una nueva ejecución en la otra PC; volvé a ejecutarlas después de instalar las dependencias.

Continuá en este orden:

1. Iniciá sesión con la cuenta existente y revisá las fichas de las propiedades BN de Alajuela y Monteverde.
2. Como comprador, revisá el análisis técnico AG-09, RemateScore y Remy (AG-08) con sus fuentes. Área construida y condición general deben permanecer como no disponibles cuando la ficha no las informa; en Monteverde, la observación de mal mantenimiento aplica a las construcciones descritas.
3. Comprobá que WF-01 envía el lote de prueba a **Importaciones** y rechazalo al terminar. Validá WF-02 con las credenciales y URL correctas de la instancia n8n que vayas a usar.
4. Conservá capturas sin secretos para la evidencia del profesor. El estado, checklist y pendientes están en [estado-del-proyecto.md](estado-del-proyecto.md) y [tareas-manuales.md](tareas-manuales.md).
5. Revisá CCSS y Banco Popular como se describe arriba. En esta computadora, después de reiniciar el backend actualizado, consultá ambos, verificá las fichas originales e importá una sola ficha de Banco Popular marcada “En Venta”; comprobá que llegue a **Filas pendientes** y rechazala para limpiar la prueba.
6. Para el Governance Pack, ejecutá el verificador local y revisá la verdad de cada documento contra el código. Abrí un pull request si necesitás que GitHub ejecute el check automático.

## 9. Subir cambios hechos desde la otra PC

Después de revisar los cambios:

```powershell
Set-Location C:\ruta\a\rematecr-ai
git status --short
git add backend frontend
git commit -m "Describe el cambio"
git push origin main
```

Antes de `git add`, asegurate de que `backend/.env`, `backend/.local/` y cualquier archivo con credenciales no aparezcan como archivos para subir. Para cambios solo de documentación, podés agregar la ruta concreta del documento en vez de las carpetas completas.

## Documentación útil

- [Estado y checklist del proyecto](estado-del-proyecto.md)
- [Tareas manuales](tareas-manuales.md)
- [Guía para conectar n8n](guia-conectar-n8n.md)
- [Método de extracción por fuente](metodo-extraccion-fuentes.md)
- [Catálogos públicos en Importaciones](catalogos-publicos-importacion.md)
- [Governance Pack: decisiones de arquitectura](../../docs/adr/README.md)
- [Inventario de datos](../../docs/gobernanza/inventario-de-datos.md)
- [Registro de riesgos](../../docs/gobernanza/registro-de-riesgos.md)
- [Modelo de datos y DER](modelo-de-datos.md)
- [Plan e informe de pruebas](pruebas/README.md)
