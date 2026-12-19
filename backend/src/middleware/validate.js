import { ValidationError } from '../utils/errors.js';

const REQUEST_PARTS = ['params', 'query', 'body'];

// For unknown keys zod reports the keys, not a path, so name them here.
function fieldNameOf(issue) {
  if (issue.code === 'unrecognized_keys') {
    return issue.keys.join(', ');
  }
  return issue.path.join('.');
}

function toFieldErrors(location, issues) {
  return issues.map((issue) => ({
    location,
    field: fieldNameOf(issue),
    message: issue.message,
  }));
}

/**
 * Validates parts of the request against zod schemas.
 * Parsed (and coerced) values are placed on req.valid, because Express 5
 * does not allow replacing req.query.
 *
 * @param {{ params?: import('zod').ZodType,
 *           query?: import('zod').ZodType,
 *           body?: import('zod').ZodType }} schemas
 * @returns {import('express').RequestHandler}
 */
export function validate(schemas) {
  return function validateRequest(req, _res, next) {
    const valid = {};
    const problems = [];

    for (const part of REQUEST_PARTS) {
      if (!schemas[part]) {
        continue;
      }
      const result = schemas[part].safeParse(req[part]);

      if (result.success) {
        valid[part] = result.data;
      } else {
        problems.push(...toFieldErrors(part, result.error.issues));
      }
    }

    if (problems.length > 0) {
      return next(new ValidationError('Invalid request', problems));
    }

    req.valid = valid;
    return next();
  };
}
