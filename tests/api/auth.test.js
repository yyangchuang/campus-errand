const { request } = require('../helpers/request');

describe('[Auth] 认证接口', () => {
  describe('dev-login 开发登录', () => {
    test('openid=user_xxx → role=user', async () => {
      const r = await request('/auth/dev-login', { query: { openid: 'user_' + Date.now() } });
      expect(r.code).toBe(200);
      expect(r.data).toHaveProperty('token');
      expect(r.data.userInfo.role).toBe('user');
      expect(typeof r.data.token).toBe('string');
      expect(r.data.token.length).toBeGreaterThan(20);
    });

    test('openid=runner_xxx → role=runner', async () => {
      const r = await request('/auth/dev-login', { query: { openid: 'runner_' + Date.now() } });
      expect(r.code).toBe(200);
      expect(r.data.userInfo.role).toBe('runner');
    });

    test('openid=admin_xxx → role=admin', async () => {
      const r = await request('/auth/dev-login', { query: { openid: 'admin_' + Date.now() } });
      expect(r.code).toBe(200);
      expect(r.data.userInfo.role).toBe('admin');
    });

    test('缺少 openid 参数 → 4xx/5xx', async () => {
      const r = await request('/auth/dev-login');
      expect(r.code).not.toBe(200);
    });

    test('同一 openid 重复登录 → 返回同一用户', async () => {
      const openid = 'user_dup_test_' + Date.now();
      const r1 = await request('/auth/dev-login', { query: { openid } });
      const r2 = await request('/auth/dev-login', { query: { openid } });
      expect(r1.data.userInfo.id).toBe(r2.data.userInfo.id);
    });
  });

  describe('JWT Token 鉴权', () => {
    test('无 token 访问 /orders/pending → 401 未登录', async () => {
      const r = await request('/orders/pending');
      expect(r.code).toBe(401);
    });

    test('带有效 token → 200', async () => {
      const login = await request('/auth/dev-login', { query: { openid: 'runner_auth_test' } });
      const r = await request('/orders/pending', { token: login.data.token });
      expect(r.code).toBe(200);
    });

    test('伪造 token → 401', async () => {
      const r = await request('/orders/pending', { token: 'invalid.fake.token' });
      expect(r.code).toBe(401);
    });
  });
});
