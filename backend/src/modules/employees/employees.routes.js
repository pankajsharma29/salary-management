import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { createEmployeeController } from './employees.controller.js';
import { createEmployeeRepository } from './employees.repository.js';
import {
  createEmployeeSchema,
  idParamSchema,
  listQuerySchema,
  updateEmployeeSchema,
} from './employees.schema.js';
import { createEmployeeService } from './employees.service.js';

/**
 * Wires repository, service and controller together for one database.
 *
 * @param {{ db: import('better-sqlite3').Database,
 *           onDataChanged?: () => void }} deps
 * @returns {import('express').Router}
 */
export function createEmployeesRouter({ db, onDataChanged }) {
  const repository = createEmployeeRepository(db);
  const service = createEmployeeService({ repository, onDataChanged });
  const controller = createEmployeeController(service);

  const router = Router();
  const withId = validate({ params: idParamSchema });

  router.get('/', validate({ query: listQuerySchema }), controller.list);
  // Must stay above /:id, otherwise "filter-options" is read as an id.
  router.get('/filter-options', controller.filterOptions);
  router.get('/:id', withId, controller.get);

  router.post('/', validate({ body: createEmployeeSchema }), controller.create);
  router.patch(
    '/:id',
    validate({ params: idParamSchema, body: updateEmployeeSchema }),
    controller.update,
  );
  router.post('/:id/deactivate', withId, controller.deactivate);
  router.post('/:id/reactivate', withId, controller.reactivate);

  return router;
}
