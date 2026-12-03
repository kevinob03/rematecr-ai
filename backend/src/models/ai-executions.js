export function createAiExecutionModel(db) {
  return {
    async begin(agentCode, userId, model) {
      const result = await db.query(
        `INSERT INTO ai_executions (agent_code, user_id, model, status)
         VALUES ($1, $2, $3, 'in_progress')
         RETURNING id`,
        [agentCode, userId, model],
      );
      return result.rows[0].id;
    },
    async finish(id, status, code) {
      await db.query(
        `UPDATE ai_executions
         SET status = $2, result_code = $3, completed_at = now()
         WHERE id = $1 AND status = 'in_progress'`,
        [id, status, code],
      );
    },
    async useProvider(id, provider, model) {
      await db.query(
        `UPDATE ai_executions SET provider=$2,model=$3
         WHERE id=$1 AND status='in_progress'`,
        [id, provider, model],
      );
    },
    async listRecent({ page, limit }) {
      const { rows } = await db.query(
        `SELECT agent_code AS "agentCode",provider,model,status,result_code AS "resultCode",
                started_at AS "startedAt",completed_at AS "completedAt"
         FROM ai_executions
         ORDER BY started_at DESC,id DESC
         LIMIT $1 OFFSET $2`,
        [limit + 1, (page - 1) * limit],
      );
      return { items: rows.slice(0, limit), nextPage: rows.length > limit ? page + 1 : null };
    },
  };
}
