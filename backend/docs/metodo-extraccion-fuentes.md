# Método de extracción de datos por fuente

Versión `bn-detail-evidence-v1`, implementada para las fichas de BN Venta de Bienes el 10 de diciembre de 2026. Este documento describe lo que hace el adaptador del repositorio y fija un patrón reutilizable para otras fuentes. No afirma que cada campo aparezca en todas las fichas.

## Principios

1. Abrir la ficha individual original del bien y guardar la URL y la fecha de consulta.
2. Extraer campos visibles y estructurados antes de interpretar la descripción. Normalizar números costarricenses conservando unidad.
3. A cada valor extraído asociar estado (`reported` o `not_reported`), cita literal corta y fuente. No deducir condición, área, kilometraje, servicios o uso a partir de fotos, título o ubicación.
4. Si una afirmación se refiere a una parte del bien, conservar ese alcance. “Construcciones en mal estado” no convierte automáticamente el terreno en mal estado.
5. Separar texto publicado, evidencias estructuradas, observaciones sobre costos e interpretación de agentes.
6. Reconsultar la fuente antes de una decisión: precios, disponibilidad, descuentos y descripciones pueden cambiar.

## Qué extrae el adaptador BN

### Propiedades

- Tipo de inmueble cuando se puede identificar en el título/etiqueta.
- Área de terreno y área de construcción desde los campos estructurados de la ficha.
- Dirección publicada, distrito, cantón y provincia.
- Valor informativo, avalúo, descuento y folio, además de la descripción completa con formato normalizado.
- Condición de las construcciones únicamente cuando la descripción lo afirma explícitamente.
- Hallazgos textuales sobre servidumbres/gravámenes, linderos/cercas, servicios, ocupación, temas ambientales y reparaciones.

### Vehículos

- Marca y modelo/estilo, año, kilometraje o condición solo si existen expresiones explícitas reconocibles en la ficha.
- Hallazgos textuales de la ficha, como kilometraje o motor no verificado, inspección vencida, daños reportados o ausencia de prueba.
- La ausencia de kilometraje/condición se conserva como no informada; no se evalúa mecánicamente el vehículo desde una foto.

### Importes escritos en la descripción

El parser puede reconocer importes explícitos que la fuente describe como aproximados, condicionados o pagaderos aparte, por ejemplo timbres, pólizas o cuotas. Se persisten como `financialNotes` con importe, moneda, etiqueta, estado y cita. Son información de la fuente; no se incorporan automáticamente al costo total calculado por AG-06 porque pueden depender del financiamiento, la oferta o las características de la persona compradora.

## Evidencia guardada en `assets.details`

`sourceEvidence` contiene la versión del esquema, URL, fecha y un registro por campo. El valor de negocio permanece en `details`; la evidencia permite entender de dónde salió y si la fuente lo publicó.

```json
{
  "propertyType": "farm",
  "propertyTypeLabel": "Finca",
  "landAreaM2": 26372,
  "sourceEvidence": {
    "schemaVersion": "bn-detail-evidence-v1",
    "sourceUrl": "https://ventadebienes.bncr.fi.cr/...",
    "extractedAt": "2026-12-10T00:00:00.000Z",
    "fields": {
      "landAreaM2": {
        "status": "reported",
        "value": 26372,
        "unit": "m²",
        "quote": "26.372,00 m² Área terreno"
      },
      "constructionAreaM2": {
        "status": "not_reported",
        "value": null,
        "unit": "m²"
      }
    },
    "financialNotes": []
  }
}
```

Las frases obtenidas del texto largo se guardan en `details.descriptionFindings` con un identificador, una etiqueta y una cita. Las observaciones financieras quedan en `details.financialNotes` y en el resumen de evidencia. Los campos no encontrados en la ficha permanecen nulos/ausentes; la evidencia de campo registra que la fuente no los publicó.

## Flujo técnico de actualización

1. La persona administradora consulta el catálogo BN desde Importaciones.
2. Al seleccionar bienes, el backend vuelve a solicitar la ficha detalle original y extrae los campos con `parseBnDetailPage` en `services/bn-venta-bienes.js`.
3. El resultado pasa al flujo de importación existente, que mantiene revisión administrativa y deduplicación; no publica por el solo hecho de extraerlo.
4. La fotografía principal se descarga solo si el host está permitido y se asocia a la fila revisable. Los contactos de BN no se copian.
5. Después de aprobar la fila, AG-09 consume los atributos y citas; AG-06 usa las partidas del simulador y muestra notas de fuente por separado.

## Aplicación actual a las dos propiedades guardadas

| Ficha original | Datos que la fuente presenta | Datos que continúan sin informarse |
| --- | --- | --- |
| [Finca Alajuela, Grecia, San Isidro (10187-1)](https://ventadebienes.bncr.fi.cr/propiedades/finca-alajuela-grecia-san-isidro-10187-1) | Tipo finca; terreno 26.372 m²; ubicación; valor informativo y avalúo; descripción con servidumbres, trabajos de linderos/cercas, importes aproximados de timbres y póliza, y cuota condicional de financiamiento. | Área construida vacía; condición general no clasificada. Los importes condicionales no son parte del total de compra de AG-06. |
| [Finca Puntarenas, Monteverde (8679-1)](https://ventadebienes.bncr.fi.cr/propiedades/terreno-con-construcci%C3%B3n-puntarenas-monteverde-8679-1) | Tipo finca; terreno 6.604,51 m²; ubicación; descripción con servidumbre, linderos por verificar, falta de conexión de servicios, ocupación, descarga ambiental y construcciones descritas en mal estado de mantenimiento. | Área construida vacía; no hay condición general del terreno. La observación de mal estado se limita a las construcciones. |

La aplicación devolvió estos dos registros desde la base conectada al ejecutar la verificación del 10 de diciembre. La ausencia de un dato es distinta de un valor cero o de una condición “buena”.

## Reutilización para CCSS u otra entidad

No se debe reutilizar selectores, nombres de campos ni reglas de BN como si fueran universales. Para integrar CCSS:

1. Identificar la página o documento oficial concreto, su propietario, términos de consulta y campos publicados.
2. Confirmar que la automatización y el uso previsto son permitidos antes de recolectar datos.
3. Crear un adaptador independiente que convierta la respuesta de esa fuente a un contrato común con valores normalizados, estados, unidades, citas, URL y fecha.
4. Conservar el documento/fuente original y no rellenar campos ausentes por inferencia.
5. Agregar pruebas con HTML/documentos anonimizados, casos incompletos y cambios de formato; nunca depender de una sola ficha real para validar el parser.
6. Incorporar los resultados mediante la cola de revisión, no directamente al catálogo público.

Los adaptadores adicionales de CCSS y Banco Popular ya están implementados de forma independiente. Sus campos, reglas de disponibilidad, límites, fotos y recorrido manual están en [Catálogos públicos para Importaciones](catalogos-publicos-importacion.md). El adaptador CCSS conserva el estado “Próximamente en venta” y lo trata como no importable. Banco Popular vuelve a consultar la ficha seleccionada y elimina identificadores vehiculares/contactos reconocibles de la descripción que guarda. BCR no se integra mientras el portal aplique el bloqueo automatizado observado.
