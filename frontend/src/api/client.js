/**
 * Error thrown for any non-2xx API response.
 */
export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {number} status
   * @param {string} [code]
   */
  constructor(message, status, code) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Thin wrapper around fetch for the JSON API.
 *
 * @param {string} path path starting with /api
 * @param {RequestInit} [options]
 * @returns {Promise<any>} parsed JSON body
 */
export async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const message = body?.error?.message ?? 'Request failed';
    throw new ApiError(message, response.status, body?.error?.code);
  }

  return body;
}
