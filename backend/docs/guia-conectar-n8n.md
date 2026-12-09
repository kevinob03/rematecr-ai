# Conectar WF-01 y WF-02 en n8n

Esta guía conecta las dos exportaciones existentes. No crea WF-03. Ambos flujos quedan apagados hasta completar la prueba y activar cada uno.

## Antes de empezar

- Tener la instancia n8n abierta y el backend RemateCR ejecutándose en el puerto 4310.
- Configurar en `backend/.env` `N8N_WORKFLOW_TOKEN` con un secreto aleatorio de al menos 32 caracteres. El backend espera el secreto sin el prefijo `Bearer `; en n8n, la credencial sí lleva ese prefijo.
- Reiniciar el backend después de editar `.env`.
- No incluir el secreto en los JSON exportados, Git, capturas ni mensajes.

PowerShell puede generar un secreto aleatorio. Copiá el resultado directamente en `N8N_WORKFLOW_TOKEN` dentro de `backend/.env`; no lo compartas:

```powershell
$bytes = [Security.Cryptography.RandomNumberGenerator]::GetBytes(48)
$token = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
$token
```

## Importar los workflows

En n8n, usá **Import from File** y seleccioná:

- `backend/n8n/workflows/WF-01_Ingreso_CSV.json`
- `backend/n8n/workflows/WF-02_Alertas.json`

Ambos aparecen inactivos al importarse. Todavía no los actives.

## Crear credenciales HTTP Header Auth

Creá una credencial de tipo **Header Auth**:

- Nombre de encabezado: `Authorization`
- Valor: `Bearer ` seguido del valor exacto de `N8N_WORKFLOW_TOKEN` en `.env`.

Asignala a los nodos de los dos workflows que llaman al backend. WF-01 usa su credencial también para autenticar el webhook; en ese webhook, el cliente que lo invoque tendrá que enviar el mismo encabezado.

## URL del backend: la instancia importa

Los archivos apuntan a `http://127.0.0.1:4310`. Esa dirección funciona si n8n se ejecuta en la misma computadora que RemateCR. Si n8n corre en un contenedor, otra máquina o n8n Cloud, `127.0.0.1` apunta al propio entorno de n8n y no a tu PC. En ese caso, necesitás una URL de backend que n8n pueda alcanzar; no publiques el puerto local ni uses un túnel sin protegerlo y sin configurar HTTPS y origen permitido.

En los nodos HTTP de WF-01 y WF-02, revisá la URL y usá el host/HTTPS accesible desde la instancia n8n. En una instalación local de n8n y backend en la misma PC, conservá las URLs localhost del archivo.

## Probar WF-02 (alertas)

1. Guardá las credenciales y verificá el endpoint del nodo **Crear alertas internas**: `/api/v1/internal/workflows/alerts`.
2. Ejecutá **Ejecutar prueba** manualmente.
3. En n8n, confirmá que el nodo HTTP terminó correctamente. El backend solo genera alertas internas para compradores con alertas activadas y preferencias que coinciden; cero alertas creadas puede ser un resultado normal.
4. Revisá que el log no muestre `401`, `503` ni errores de conexión. Antes de activarlo, configurá la zona horaria de la instancia n8n como `America/Costa_Rica`; WF-02 se programa a las 08:00 según la zona horaria configurada en n8n.

## Probar WF-01 (CSV autorizado)

1. Confirmá que el webhook tiene método POST, ruta `rematecr-ai/wf01/imports/csv` y autenticación Header Auth.
2. En modo prueba de n8n, escuchá el webhook y enviá un POST con el encabezado `Authorization: Bearer <secreto>` y un JSON como:

```json
{
  "eventId": "prueba-wf01-001",
  "sourceName": "Fuente autorizada de prueba",
  "csv": "title,category,summary,price,sourceUrl\nBien de prueba,vehicle,Descripción de prueba suficientemente detallada,1000000,https://example.com/bien"
}
```

3. Usá solo contenido propio/de prueba o una fuente cuyo uso esté autorizado. La URL de ejemplo es un dato de prueba y no una ficha real.
4. Confirmá respuesta exitosa del nodo HTTP y revisá en RemateCR → **Importaciones** que el lote aparezca pendiente. WF-01 no publica bienes: cada fila requiere revisión y aprobación administrativa.
5. Después de validar la prueba, activá el workflow si su webhook se usará como entrada.

## Diagnóstico rápido

| Resultado | Revisar |
| --- | --- |
| `401 WORKFLOW_UNAUTHORIZED` | El valor `N8N_WORKFLOW_TOKEN` y la credencial deben coincidir; reiniciá backend tras cambiar `.env`. |
| `503 WORKFLOW_DISABLED` | Falta el token o tiene menos de 32 caracteres en el backend. |
| Error de conexión / timeout | URL, puerto, HTTPS, firewall, contenedor y accesibilidad desde la máquina donde corre n8n. |
| `422` en WF-01 | JSON, encabezados CSV, categorías o campos de fila. |
| WF-02 completa pero crea cero | Revisar alertas activas, categorías, presupuestos y cambios de precio que correspondan. |

Una vez conectados, guardá capturas de las ejecuciones exitosas y anotá la fecha en el checklist de entrega. Las credenciales deben permanecer ocultas.
