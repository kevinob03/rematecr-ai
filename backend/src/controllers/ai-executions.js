export function createAiExecutionsController(executions) {
  return async (req, res) => {
    res.json(await executions.listRecent(req.validated.query));
  };
}
