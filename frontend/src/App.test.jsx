import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';
import { renderWithProviders } from './test/renderWithProviders.jsx';

function mockHealthResponse() {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ status: 'ok' }),
    }),
  );
}

describe('App', () => {
  beforeEach(mockHealthResponse);
  afterEach(() => vi.unstubAllGlobals());

  it('shows the employees page by default', async () => {
    renderWithProviders(<App />);

    expect(
      await screen.findByRole('heading', { name: 'Employees' }),
    ).toBeInTheDocument();
  });

  it('navigates to the insights page', async () => {
    renderWithProviders(<App />);

    await userEvent.click(
      await screen.findByRole('link', { name: 'Insights' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Insights' }),
    ).toBeInTheDocument();
  });

  it('shows that the API is online', async () => {
    renderWithProviders(<App />);

    expect(await screen.findByText('API online')).toBeInTheDocument();
  });
});
