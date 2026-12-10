-- Limpia catálogos ficticios de versiones anteriores de la demostración local.
-- No se ejecuta contra Supabase porque DEMO_DATA=0 allí.
DELETE FROM buyer_alerts
WHERE event_id IN (
  SELECT id FROM asset_price_events
  WHERE asset_id IN (SELECT id FROM assets WHERE source_id = 'rematecr-proposal-demo')
);

DELETE FROM asset_price_events
WHERE asset_id IN (SELECT id FROM assets WHERE source_id = 'rematecr-proposal-demo');

DELETE FROM crm_requests
WHERE asset_id IN (SELECT id FROM assets WHERE source_id = 'rematecr-proposal-demo');

DELETE FROM assets WHERE source_id = 'rematecr-proposal-demo';
DELETE FROM sources WHERE id = 'rematecr-proposal-demo';
