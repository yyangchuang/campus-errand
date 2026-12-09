const { request } = require('../helpers/request');

let runnerToken;

beforeAll(async () => {
  const r = await request('/auth/dev-login', { query: { openid: 'runner1' } });
  runnerToken = r.data.token;
});

describe('[Runner] 骑手相关接口', () => {
  test('GET /api/runner/income?period=week → 返回数值', async () => {
    const r = await request('/runner/income', {
      token: runnerToken,
      query: { period: 'week' },
    });
    expect(r.code).toBe(200);
    expect(typeof r.data).toBe('number');
  });

  test('GET /api/runner/income?period=month → 同样返回数值', async () => {
    const r = await request('/runner/income', {
      token: runnerToken,
      query: { period: 'month' },
    });
    expect(r.code).toBe(200);
    expect(typeof r.data).toBe('number');
  });

  test('无 token → 401', async () => {
    const r = await request('/runner/income', { query: { period: 'week' } });
    expect(r.code).toBe(401);
  });
});
