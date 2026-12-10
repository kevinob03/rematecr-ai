ALTER TABLE ai_executions
  DROP CONSTRAINT IF EXISTS ai_executions_agent_code_check;

ALTER TABLE ai_executions
  ADD CONSTRAINT ai_executions_agent_code_check
  CHECK (agent_code ~ '^AG-(0[1-9]|1[0-2])$');
