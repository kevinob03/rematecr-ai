export function createSicopOpenDataController(source) {
  return {
    async preview(_req, res) {
      res.json(await source.preview());
    },
  };
}
