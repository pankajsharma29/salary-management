import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { idParamSchema } from '../employees/employees.schema.js';
import { createEmployeeRepository } from '../employees/employees.repository.js';
import { createSalaryController } from './salary.controller.js';
import { createSalaryRepository } from './salary.repository.js';
import { salaryChangeSchema } from './salary.schema.js';
import { createSalaryService } from './salary.service.js';

/**
 * Salary routes live under /api/employees/:id because they belong to one
 * employee. Mount this router next to the employees router.
 *
 * @param {{ db: import('better-sqlite3').Database,
 *           clock?: () => Date,
 *           onDataChanged?: () => void }} deps
 * @returns {import('express').Router}
 */
export function createSalaryRouter({ db, clock, onDataChanged }) {
  const service = createSalaryService({
    salaryRepository: createSalaryRepository(db),
    employeeRepository: createEmployeeRepository(db),
    clock,
    onDataChanged,
  });
  const controller = createSalaryController(service);

  const router = Router();

  router.post(
    '/:id/salary-changes',
    validate({ params: idParamSchema, body: salaryChangeSchema }),
    controller.changeSalary,
  );
  router.get(
    '/:id/salary-history',
    validate({ params: idParamSchema }),
    controller.getHistory,
  );

  return router;
}
