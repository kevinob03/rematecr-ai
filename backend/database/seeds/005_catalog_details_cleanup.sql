-- Normaliza atributos que se conservan de versiones anteriores del catálogo de muestra.
UPDATE assets
SET details=regexp_replace(details::text,'fictici[oa]s?','de muestra','gi')::jsonb
WHERE source_id='rematecr-proposal-demo';
