# Modelo de datos y diccionario

Este documento acompaña las migraciones SQL. El esquema PostgreSQL versionado es la fuente de verdad; no se debe editar la base directamente sin agregar una migración correspondiente. El diagrama muestra relaciones, no sustituye las restricciones y los tipos declarados en SQL.

## Diagrama entidad-relación

```mermaid
erDiagram
  roles ||--o{ users : clasifica
  users ||--o{ sessions : autentica
  users ||--o{ account_acceptances : registra
  users ||--o{ policy_acceptances : acepta
  users ||--o{ password_resets : recupera
  users ||--o{ closure_requests : solicita
  sources ||--o{ assets : origina
  assets ||--o{ asset_costs : detalla
  assets ||--o{ asset_images : ilustra
  users ||--o{ crm_requests : crea
  assets ||--o{ crm_requests : recibe
  crm_stages ||--o{ crm_requests : clasifica
  crm_requests ||--o{ crm_stage_history : registra
  users ||--o{ crm_stage_history : actua
  users ||--o{ ai_executions : solicita
  users ||--o{ authorized_documents : carga
  users ||--o{ authorized_documents : revisa
  users ||--o{ import_batches : envia
  import_batches ||--o{ import_rows : contiene
  users ||--o{ import_rows : revisa
  users ||--o{ favorites : guarda
  assets ||--o{ favorites : recibe
  users ||--o{ buyer_preferences : configura
  users ||--o{ buyer_interests : define
  users ||--o{ buyer_alerts : recibe
  assets ||--o{ buyer_alerts : dispara
  assets ||--o{ asset_price_events : registra
  crm_stages ||--o{ archived_crm_counts : agrega
```

`archived_crm_counts` es una agregación anónima por etapa; no tiene relación con un usuario. Las relaciones exactas, nulabilidad, claves únicas, borrado en cascada y restricciones están declaradas en `database/migrations/*.sql`.

## Diccionario de entidades

| Tabla | Propósito | Identificadores y relaciones principales |
| --- | --- | --- |
| `roles` | Catálogo de roles disponibles. | PK `id`; referenciada por `users.role_id`. |
| `users` | Cuenta, correo normalizado, hash de contraseña, identificación, rol y estado. | PK `id`; FK `role_id`; identificación única cuando existe. |
| `sessions` | Sesiones con expiración y revocación. | PK `id`; FK `user_id`. |
| `account_acceptances` | Versión de condiciones aceptada al crear la cuenta. | PK/FK `user_id`. |
| `policy_acceptances` | Aceptación individual de cada política. | PK compuesta `user_id`, `policy_id`. |
| `password_resets` | Digest y vencimiento de un enlace de recuperación. | PK/FK `user_id`; `digest` único. |
| `closure_requests` | Solicitud y estado de baja, con folio. | PK `id`; `user_id` puede quedar nulo al completar la baja. |
| `archived_crm_counts` | Conteos anónimos de solicitudes y transiciones eliminadas. | Agrupada por `stage`; sin identificadores de cuenta. |
| `sources` | Procedencia, estado y URL de origen de los bienes. | PK `id`. |
| `assets` | Bienes del catálogo y su publicación. | PK `id`; FK `source_id`; `slug` único. |
| `asset_costs` | Partidas económicas de una ficha. | PK compuesta `asset_id`, `id`; FK `asset_id`. `NULL` significa pendiente; cero es un importe conocido. |
| `asset_images` | Imágenes ordenadas de una ficha. | PK compuesta según migración; FK `asset_id`. |
| `listing_submissions` | Propuestas públicas de bienes, contacto y consentimientos pendientes de moderación. | PK `id`; campos/restricciones en migración 020. |
| `crm_stages` | Catálogo de etapas del CRM. | PK `id`. |
| `crm_requests` | Solicitud de seguimiento de un comprador sobre un bien. | PK `id`; FK `user_id`, `asset_id`, `stage`. |
| `crm_stage_history` | Historial de cambios de etapa y actor. | PK `id`; FK `request_id`, `stage`, `actor_id`. |
| `ai_executions` | Bitácora técnica de agente, proveedor, modelo y resultado. | PK `id`; FK `user_id`; `agent_code` limitado por formato a AG-01…AG-12; AG-10…AG-12 están reservados. |
| `buyer_preferences` | Preferencias de categoría, presupuesto y alertas. | PK/FK `user_id`. |
| `buyer_interests` | Categorías de interés del comprador. | Relación con `user_id`; clave compuesta definida en migración 006. |
| `asset_price_events` | Historial de precios observados por bien. | PK `id`; FK `asset_id`. |
| `buyer_alerts` | Alertas generadas para una cuenta sobre un bien. | PK `id`; FK `user_id`, `asset_id`. |
| `alert_workflow_runs` | Idempotencia y resultado agregado de ejecuciones WF-02. | PK `event_key`. |
| `authorized_documents` | Documentos cargados, texto por página, borradores y revisión. | PK `id`; FK de propietario/revisor a `users`. |
| `import_batches` | Lote de importación, fuente, estado, método y autor. | PK `id`; FK al autor cuando aplica. |
| `import_rows` | Filas recibidas y estado de revisión individual. | PK `id`; FK `batch_id`, revisor; `source_details` JSONB contiene campos de origen añadidos por migración. |

## Diccionario de columnas

La lista indica `columna: tipo` según las migraciones actuales. `?` señala que la columna admite `NULL`; `[]` indica una clave compuesta. Los valores predeterminados, checks, índices y reglas de borrado se definen en la migración indicada por la tabla y deben consultarse allí para el detalle exacto.

| Tabla | Columnas |
| --- | --- |
| `roles` | `id: text` PK; `label: text` |
| `users` | `id: uuid` PK; `name: text`; `email: text` UNIQUE; `password_hash: text`; `role_id: text` FK→roles; `status: text`; `created_at: timestamptz`; `national_id: text?` UNIQUE parcial si no es NULL |
| `sessions` | `id: uuid` PK; `user_id: uuid` FK→users; `expires_at: timestamptz`; `revoked_at: timestamptz?`; `created_at: timestamptz` |
| `account_acceptances` | `user_id: uuid` PK/FK→users; `version: text`; `accepted_at: timestamptz` |
| `policy_acceptances` | `user_id: uuid` FK→users; `policy_id: text`; `accepted_at: timestamptz`; PK=`[user_id, policy_id]` |
| `password_resets` | `user_id: uuid` PK/FK→users; `digest: text` UNIQUE; `expires_at: timestamptz` |
| `closure_requests` | `id: uuid` PK; `user_id: uuid?` FK→users; `status: text`; `requested_at: timestamptz`; `completed_at: timestamptz?` |
| `archived_crm_counts` | `stage: text` PK/FK→crm_stages; `requests: bigint`; `transitions: bigint` |
| `sources` | `id: text` PK; `name: text`; `status: text`; `is_demo: boolean` generada; `source_url: text?` |
| `assets` | `id: uuid` PK; `slug: text` UNIQUE; `title: text`; `category: text`; `summary: text`; `price: integer`; `source_id: text` FK→sources; `status: text`; `source_url: text?`; `details: jsonb`; `contact_name/phone/method/email: text?` |
| `asset_costs` | `id: text`; `asset_id: uuid` FK→assets; `label: text`; `amount: integer?`; `sort_order: integer`; PK=`[asset_id, id]`; UNIQUE=`[asset_id, sort_order]` |
| `asset_images` | `id: uuid` PK; `asset_id: uuid` FK→assets; `url: text`; `alt: text`; `sort_order: integer`; `created_at: timestamptz`; UNIQUE=`[asset_id, sort_order]`, `[asset_id, url]` |
| `crm_stages` | `id: text` PK; `label: text` |
| `crm_requests` | `id: uuid` PK; `asset_id/user_id: uuid` FK; `subject/comment: text`; `stage: text` FK→crm_stages; `consented_at/created_at/updated_at: timestamptz` |
| `crm_stage_history` | `id: bigint` PK; `request_id: uuid` FK→crm_requests; `stage: text` FK→crm_stages; `actor_id: uuid?` FK→users; `created_at: timestamptz` |
| `ai_executions` | `id: uuid` PK; `agent_code/model/status/provider: text`; `user_id: uuid` FK→users; `result_code: text?`; `started_at: timestamptz`; `completed_at: timestamptz?` |
| `favorites` | `user_id: uuid` FK→users; `asset_id: uuid` FK→assets; PK=`[user_id, asset_id]` |
| `buyer_preferences` | `user_id: uuid` PK/FK→users; `budget: integer?`; `alerts_enabled: boolean`; `changed_at: timestamptz` |
| `buyer_interests` | `user_id: uuid` FK→buyer_preferences; `category: text`; PK=`[user_id, category]` |
| `asset_price_events` | `id: bigint` PK; `asset_id: uuid` FK→assets; `price: integer`; `source_id: text` FK→sources; `observed_at: timestamptz` |
| `buyer_alerts` | `user_id: uuid` FK→users; `event_id: bigint` FK→asset_price_events; `created_at: timestamptz`; PK=`[user_id, event_id]` |
| `alert_workflow_runs` | `event_key: text` PK; `created_count: integer`; `executed_at: timestamptz` |
| `authorized_documents` | `id: uuid` PK; `owner_id: uuid` FK→users; `original_name: text`; `sha256: text`; `page_count: integer`; `extracted_fields/page_text: jsonb`; `status: text`; `created_at: timestamptz`; `reviewed_by: uuid?` FK→users; `reviewed_at: timestamptz?`; `review_note: text?` |
| `import_batches` | `id: uuid` PK; `event_id: text` UNIQUE; `source_name: text`; `created_by: uuid` FK→users; `status/submission_method: text`; `created_at: timestamptz`; `payload_hash: text` |
| `import_rows` | `id: uuid` PK; `batch_id: uuid` FK→import_batches; `row_number: integer`; `title/category/summary: text`; `price: integer`; `source_url: text`; `status: text`; `asset_id: uuid?` FK→assets; `reviewed_by: uuid?` FK→users; `reviewed_at: timestamptz?`; `review_note: text?`; `source_details: jsonb`; UNIQUE=`[batch_id, row_number]` |
| `listing_submissions` | `id: uuid` PK; `title/category/summary: text`; `price: integer`; `province/canton/district: text`; `details/image_ids: jsonb`; `contact_name/phone/method/email: text`; `photo_rights_confirmed/public_contact_confirmed: boolean`; `consent_version: text`; `consented_at/created_at: timestamptz`; `status: text`; `reviewed_by: uuid?` FK→users; `reviewed_at: timestamptz?`; `review_note: text?`; `asset_id: uuid?` FK→assets |

`details`, `extracted_fields`, `page_text`, `image_ids` y `source_details` son JSONB. En el modelo actual guardan atributos variables o estructuras/documentos de origen; las columnas que identifican entidades y sus relaciones siguen siendo columnas SQL con claves y restricciones.

## Revisión de normalización (3FN)

La revisión estática de las migraciones indica: (1) las columnas son atómicas en las entidades relacionales salvo campos JSONB intencionales; (2) las tablas puente `favorites`, `buyer_interests`, `buyer_alerts` y `policy_acceptances` usan claves compuestas o restricciones para evitar duplicados; (3) atributos de catálogos se guardan en `roles`, `crm_stages` y `sources` y se referencian mediante claves; (4) costos, imágenes, historial de CRM y eventos de precio son filas separadas ligadas al bien o solicitud, evitando grupos repetidos; (5) preferencias dependientes de usuario se separan en `buyer_preferences` y sus categorías en `buyer_interests`.

**Conclusión técnica provisional:** el esquema relacional está estructurado de forma compatible con 3FN para sus columnas relacionales. Los JSONB se reservan para datos variables de origen, resultados documentales y atributos flexibles de bienes; por eso esos subdocumentos no están normalizados campo por campo ni deben usarse para atributos estables que necesiten joins, índices de dominio o restricciones. La rúbrica puede marcar 3FN como implementada con esta salvedad, sujeta a aceptación del profesor. No es una certificación académica independiente: la validación final corresponde al docente.

## Mapa de migraciones

Las tablas iniciales y sus campos se crean en las migraciones 001–020; las migraciones posteriores ajustan imágenes, inventario demo y campos de detalle. Para conocer el tipo, nulabilidad, valor predeterminado, PK, FK y `CHECK` de cualquier columna, consultar el `CREATE TABLE`/`ALTER TABLE` correspondiente. Esta tabla es un índice de lectura, no duplica esos detalles para evitar que el diccionario quede desincronizado.

**Estado:** diagrama, entidades, columnas y revisión estática de normalización documentados. Confirmar con el profesor si acepta JSONB para atributos flexibles y la conclusión técnica provisional de 3FN.
