import { createApiClient } from '../services/apiClient';

describe('apiClient baseUrl configuration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('prepends normalized baseUrl when provided and keeps relative /api paths otherwise', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() =>
        Promise.resolve(
          new Response(JSON.stringify([]), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        )
      );

    const relativeClient = createApiClient({ getToken: () => 'tok' });
    await relativeClient.listUpcomingEvents();
    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      '/api/events',
      expect.any(Object)
    );

    const hostedClient = createApiClient({
      getToken: () => 'tok',
      baseUrl: 'https://eventroute-api.vercel.app/',
    });
    await hostedClient.listUpcomingEvents();
    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      'https://eventroute-api.vercel.app/api/events',
      expect.any(Object)
    );
  });
});
