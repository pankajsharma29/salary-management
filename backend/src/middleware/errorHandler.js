import { AppError, NotFoundError } from '../utils/errors.js';

const INTERNAL_ERROR_STATUS = 500;

/**
 * Turns any unmatched request into a 404 error.
 */
export function notFoundHandler(_req, _res, next) {
  next(new NotFoundError());
}

/**
 * Central error handler. Known errors keep their status and message.
 * Unknown errors are logged and returned as a generic 500, so internal
 * details never leak to the client.
 *
 * @param {import('pino').Logger} logger
 */
export function createErrorHandler(logger) {
  // Express identifies error handlers by their four arguments.
  return function errorHandler(err, req, res, _next) {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
        },
      });
    }

    logger.error({ err, path: req.path }, 'Unhandled error');

    return res.status(INTERNAL_ERROR_STATUS).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Something went wrong',
      },
    });
  };
}
