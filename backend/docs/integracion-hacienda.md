# Integración con API de Hacienda

## Tipo de cambio USD/CRC

El backend consulta `GET https://api.hacienda.go.cr/indicadores/tc/dolar` y usa `venta.valor` como colones por dólar para estimar el equivalente de un precio CRC a USD. `venta.fecha` se muestra como fecha de la observación. La API también devuelve `compra`, pero no se usa en la conversión de referencia de compra de dólares.

La respuesta oficial consultada el 9 de diciembre de 2026 tuvo la forma `{"venta":{"fecha":"AAAA-MM-DD","valor":0},"compra":{"fecha":"AAAA-MM-DD","valor":0}}`. El servicio conserva caché por una hora, tiene timeout y no ofrece un monto en USD si la observación falla o está vencida. Hacienda publica límites y recomienda caché y manejo controlado de 429; no se debe consultar por cada render del frontend.

## Consulta de identificación y nombre

Hacienda documenta `GET https://api.hacienda.go.cr/fe/ae?identificacion={número}`. La descripción oficial indica que devuelve nombre, tipo de identificación, régimen, situación tributaria y actividades económicas de un **contribuyente**. La documentación pide identificaciones numéricas de 9–12 dígitos y avisa límites, bloqueos y la necesidad de caché.

**Esto no confirma que el padrón contenga a toda persona que quiera crear una cuenta.** Está descrito como registro de contribuyentes. Antes de convertirlo en requisito obligatorio de registro, hay que comprobar que identifica a compradores no inscritos y que la finalidad y conservación del número son aceptables para el proyecto. La consulta de Hacienda tampoco se debe presentar como verificación oficial de identidad de la persona que está usando el navegador: devuelve un registro tributario, no prueba posesión de la cédula.

### Flujo de registro implementado

- El formulario admite identificadores numéricos de 9–12 dígitos, consulta primero a Hacienda y autocompleta el nombre si recibe un resultado verificable.
- Si Hacienda no encuentra el registro o la consulta falla, el formulario ofrece ingresar el nombre manualmente. En ese caso el sitio no afirma que el nombre fue verificado.
- El backend vuelve a consultar Hacienda en el envío cuando el modo elegido es automático; no confía en el nombre que mande el navegador.
- La base conserva la identificación para evitar duplicados. El endpoint de sesión no la devuelve, no se debe añadir a logs ni enviar a proveedores de IA. La migración 025 permite que cuentas previas sigan existiendo sin número.
- La política de privacidad vigente es `privacidad-demo-v3` e informa sobre la recopilación. Este texto es de demostración y requiere revisión jurídica e institucional antes de uso real.
- Para validar el flujo, usar únicamente identificadores de prueba autorizados; no probar con identificaciones de compañeros o terceros sin permiso.

Mientras esas decisiones no estén acordadas, el formulario y el esquema de usuarios conservan el flujo actual y no solicitan cédula.

## Fuentes oficiales

- [Documentación de API de Hacienda](https://api.hacienda.go.cr/docs/)
- [Endpoint de tipo de cambio del dólar](https://api.hacienda.go.cr/indicadores/tc/dolar)
- [Endpoint de contribuyentes](https://api.hacienda.go.cr/fe/ae)
