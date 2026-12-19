const FALLBACK_ACTOR = 'system';

/**
 * @param {ReturnType<
 *   typeof import('./salary.service.js').createSalaryService>} service
 */
export function createSalaryController(service) {
  // Set by the authentication middleware once it is added.
  const actorOf = (req) => req.user?.email ?? FALLBACK_ACTOR;

  return {
    changeSalary(req, res) {
      const { id } = req.valid.params;
      const result = service.changeSalary(id, req.valid.body, actorOf(req));

      res.status(201).json({ data: result });
    },

    getHistory(req, res) {
      res.json({ data: service.getHistory(req.valid.params.id) });
    },
  };
}
