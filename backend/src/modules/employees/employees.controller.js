const FALLBACK_ACTOR = 'system';

/**
 * Translates HTTP requests into service calls. No business rules here.
 * Request data has already been validated and placed on req.valid.
 *
 * @param {ReturnType<
 *   typeof import('./employees.service.js').createEmployeeService>} service
 */
export function createEmployeeController(service) {
  // Set by the authentication middleware once it is added.
  const actorOf = (req) => req.user?.email ?? FALLBACK_ACTOR;

  return {
    list(req, res) {
      res.json(service.list(req.valid.query));
    },

    filterOptions(_req, res) {
      res.json({ data: service.getFilterOptions() });
    },

    get(req, res) {
      res.json({ data: service.getById(req.valid.params.id) });
    },

    create(req, res) {
      const employee = service.create(req.valid.body, actorOf(req));
      res.status(201).json({ data: employee });
    },

    update(req, res) {
      const { id } = req.valid.params;
      res.json({ data: service.update(id, req.valid.body) });
    },

    deactivate(req, res) {
      res.json({ data: service.deactivate(req.valid.params.id) });
    },

    reactivate(req, res) {
      res.json({ data: service.reactivate(req.valid.params.id) });
    },
  };
}
