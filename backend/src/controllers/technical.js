export function createTechnicalController(technical) {
  return async (req, res) => res.json(await technical({
    actorId: req.user.id,
    assetId: req.validated.params.id,
  }));
}
