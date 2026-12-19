import { AppError, NotFoundError } from '../utils/errors.js';

const INTERNAL_ERROR_STATUS = 500;
const CLIENT_ERROR_MIN = 400;
const CLIENT_ERROR_MAX = 499;

/**
 * Turns any unmatched request into a 404 error.
 */
export function notFoundHandler(_req, _res, next) {
  next(new NotFoundError());
}

/**
 * Errors raised by Express middleware, such as malformed JSON or an
 * oversized body, carry a 4xx status and a safe message.
 */
function isExpressClientError(err) {
  return (
    Number.isInteger(err.status) &&
    err.status >= CLIENT_ERROR_MIN &&
    err.status <= CLIENT_ERROR_MAX
  );
}

const EXPRESS_ERROR_CODES = {
  'entity.parse.failed': 'INVALID_JSON',
  'entity.too.large': 'PAYLOAD_TOO_LARGE',
};

/**
 * Central error handler. Known errors keep their status and message.
 * Unknown errors are logged and returned as a generic 500, so internal
 * details never leak to the client.
 *
 * @param {import('pino').Logger} logger
 */
export function createErrorHandler(logger) {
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

    if (isExpressClientError(err)) {
      return res.status(err.status).json({
        error: {
          code: EXPRESS_ERROR_CODES[err.type] ?? 'BAD_REQUEST',
          message:
            err.type === 'entity.parse.failed'
              ? 'Request body is not valid JSON'
              : 'Request could not be processed',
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
