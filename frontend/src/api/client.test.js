import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest } from './client.js';

function stubFetch(response) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
}

describe('apiRequest', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns the parsed body on success', async () => {
    stubFetch({ ok: true, json: () => Promise.resolve({ status: 'ok' }) });

    await expect(apiRequest('/api/health')).resolves.toEqual({ status: 'ok' });
  });

  it('throws an ApiError with the server message on failure', async () => {
    stubFetch({
      ok: false,
      status: 404,
      json: () =>
        Promise.resolve({ error: { code: 'NOT_FOUND', message: 'Missing' } }),
    });

    await expect(apiRequest('/api/x')).rejects.toMatchObject({
      name: 'ApiError',
      status: 404,
      code: 'NOT_FOUND',
      message: 'Missing',
    });
  });

  it('falls back to a generic message when the body is not JSON', async () => {
    stubFetch({
      ok: false,
      status: 502,
      json: () => Promise.reject(new Error('not json')),
    });

    const error = await apiRequest('/api/x').catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toBe('Request failed');
  });
});
