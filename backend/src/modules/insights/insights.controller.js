/**
 * @param {ReturnType<
 *   typeof import('./insights.service.js').createInsightsService>} service
 */
export function createInsightsController(service) {
  return {
    summary(_req, res) {
      res.json({ data: service.getSummary() });
    },

    salaryStats(req, res) {
      res.json(service.getSalaryStats(req.valid.query));
    },

    outliers(req, res) {
      res.json(service.getOutliers(req.valid.query));
    },
  };
}
