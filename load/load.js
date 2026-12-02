import http from 'k6/http';
import { check, group, sleep } from 'k6';

const API = __ENV.API_URL || 'http://localhost:3001';
const VUS = Number(__ENV.VUS || 50);

export const options = {
  scenarios: {
    browse: {
      executor: 'ramping-vus',
      stages: [
        { duration: '15s', target: VUS },
        { duration: '45s', target: VUS },
        { duration: '10s', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
    'http_req_duration{endpoint:available}': ['p(95)<500'],
    'http_req_duration{endpoint:login}': ['p(95)<800'],
  },
};

export function setup() {
  const res = http.post(
    `${API}/auth/login`,
    JSON.stringify({ email: 'teacher@roombook.local', password: 'Password123!' }),
    { headers: { 'Content-Type': 'application/json' }, tags: { endpoint: 'login' } },
  );
  check(res, { 'login 200': (r) => r.status === 200 });
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  start.setUTCHours(8, 0, 0, 0);
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  return {
    token: res.json('accessToken'),
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
  };
}

export default function (data) {
  const params = (endpoint) => ({
    headers: { Authorization: `Bearer ${data.token}` },
    tags: { endpoint },
  });

  group('browse', () => {
    const available = http.get(
      `${API}/rooms/available?startsAt=${data.startsAt}&endsAt=${data.endsAt}&minCapacity=10`,
      params('available'),
    );
    check(available, { 'available 200': (r) => r.status === 200 });

    const rooms = http.get(`${API}/rooms`, params('rooms'));
    check(rooms, { 'rooms 200': (r) => r.status === 200 });

    const mine = http.get(`${API}/bookings/my`, params('my-bookings'));
    check(mine, { 'my bookings 200': (r) => r.status === 200 });

    const health = http.get(`${API}/health`, { tags: { endpoint: 'health' } });
    check(health, { 'health 200': (r) => r.status === 200 });
  });

  sleep(1);
}
