-- Allow the technical review agent (AG-09) and future reserved agent IDs.
-- Safe to apply after the same change was already run manually in SQL Editor.
ALTER TABLE ai_executions
  DROP CONSTRAINT IF EXISTS ai_executions_agent_code_check;

ALTER TABLE ai_executions
  ADD CONSTRAINT ai_executions_agent_code_check
  CHECK (agent_code ~ '^AG-(0[1-9]|1[0-2])$');
