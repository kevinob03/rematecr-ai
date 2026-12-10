# AG-05 - RemateScore

RemateScore calcula una afinidad parcial en Express sin depender del proveedor de IA. Usa el precio publicado frente al presupuesto, la categoría de interés guardada, los atributos estructurados de la ficha y la presencia de descripción, ubicación, fuente y fotografías.

Si hay factores sin evidencia, conserva los disponibles, devuelve `status: partial` y excluye los pesos faltantes del cálculo. `not_evaluable` queda reservado para cuando no hay evidencia puntuable. La respuesta incluye el peso utilizado y evidencia breve por factor. El puntaje no recomienda comprar ni sustituye una evaluación profesional.

`propuesta-0.2-parcial` y sus ponderaciones son una propuesta académica no validada. Los datos de ubicación sirven para describir la ficha; como el perfil aún no guarda una ubicación deseada, RemateScore no afirma que la ubicación coincida con la preferencia del comprador.
