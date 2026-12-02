import { ApiError, api, request, tokenStore } from '@/lib/api';

const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

const respond = (status: number, body?: unknown) =>
  mockFetch.mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    json: () => (body === undefined ? Promise.reject(new Error('no body')) : Promise.resolve(body)),
  });

beforeEach(() => {
  mockFetch.mockReset();
  window.localStorage.clear();
});

describe('request', () => {
  it('TC-WEB-API-01: adds bearer token and skips empty query params', async () => {
    tokenStore.set('abc');
    respond(200, []);
    await request('/rooms/available', {
      query: { startsAt: 'x', minCapacity: undefined, hasProjector: true },
    });
    const [url, init] = mockFetch.mock.calls[0];
    expect(String(url)).toBe('http://localhost:3001/rooms/available?startsAt=x&hasProjector=true');
    expect(init.headers).toEqual({ Authorization: 'Bearer abc' });
  });

  it('TC-WEB-API-02: sends JSON body with content type', async () => {
    respond(201, { id: 1 });
    await api.rooms.create({ number: '1', building: '5', capacity: 10, hasProjector: false });
    const [, init] = mockFetch.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toMatchObject({ number: '1' });
  });

  it('TC-WEB-API-03: maps 422 response to ApiError with violations', async () => {
    respond(422, {
      message: 'Порушено правила бронювання',
      violations: [{ code: 'IN_THE_PAST', message: 'минуле' }],
    });
    const err = (await request('/bookings', { method: 'POST', body: {} }).catch(
      (e) => e,
    )) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(422);
    expect(err.violations[0].code).toBe('IN_THE_PAST');
  });

  it('TC-WEB-API-04: joins validation message arrays', async () => {
    respond(400, { message: ['email must be an email', 'password too short'] });
    await expect(request('/auth/register')).rejects.toThrow(
      'email must be an email; password too short',
    );
  });

  it('TC-WEB-API-05: clears stored token on 401', async () => {
    tokenStore.set('expired');
    respond(401, { message: 'Unauthorized' });
    await expect(request('/users/me')).rejects.toBeInstanceOf(ApiError);
    expect(tokenStore.get()).toBeNull();
  });

  it('TC-WEB-API-06: network failure becomes ApiError with status 0', async () => {
    mockFetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(request('/health')).rejects.toMatchObject({ status: 0 });
  });

  it('TC-WEB-API-07: 204 resolves to undefined; non-JSON error falls back to status text', async () => {
    respond(204);
    await expect(api.rooms.remove(1)).resolves.toBeUndefined();
    respond(500);
    await expect(request('/x')).rejects.toThrow('Помилка 500');
  });
});
