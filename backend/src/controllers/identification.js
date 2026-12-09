export function createIdentificationController(lookup) {
  return async (req, res) => {
    const result = await lookup(req.validated.query.identification);
    res.set('Cache-Control', 'no-store');
    res.json({ name: result.name, identificationType: result.identificationType });
  };
}
