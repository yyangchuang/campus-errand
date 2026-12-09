const { request } = require('../helpers/request');

let userToken, runnerToken, createdOrderId;

beforeAll(async () => {
  const u = await request('/auth/dev-login', { query: { openid: 'ut1' } });
  const r = await request('/auth/dev-login', { query: { openid: 'runner1' } });
  userToken = u.data.token;
  runnerToken = r.data.token;
});

describe('[Order] 订单完整生命周期', () => {
  describe('POST /api/orders — 发单', () => {
    test('正常发单 → 200 + 返回订单 id', async () => {
      const r = await request('/orders', {
        method: 'POST',
        token: userToken,
        body: {
          stationId: 'S001',
          address: '3号宿舍楼 512',
          packages: [{ ptype: 'mid', code: 'SF-8888', tail: '8888', express: '顺丰速运' }],
          eta: 'immediate',
          note: '测试订单',
        },
      });
      expect(r.code).toBe(200);
      expect(r.data).toHaveProperty('id');
      expect(r.data).toHaveProperty('status');
      createdOrderId = r.data.id;
    });

    test('缺少必要字段 → 4xx/5xx', async () => {
      const r = await request('/orders', {
        method: 'POST',
        token: userToken,
        body: { stationId: 'S001' },
      });
      expect(r.code).not.toBe(200);
    });
  });

  describe('GET /api/orders/mine — 我的订单', () => {
    test('发单用户能看到刚创建的订单', async () => {
      const r = await request('/orders/mine', { token: userToken });
      expect(r.code).toBe(200);
      expect(Array.isArray(r.data)).toBe(true);
      const found = r.data.find(o => o.id === createdOrderId);
      expect(found).toBeDefined();
    });
  });

  describe('GET /api/orders/pending — 骑手待抢单', () => {
    test('骑手能看到待接单列表', async () => {
      const r = await request('/orders/pending', { token: runnerToken });
      expect(r.code).toBe(200);
      expect(Array.isArray(r.data)).toBe(true);
    });
  });

  describe('GET /api/orders/{id} — 订单详情', () => {
    test('能查到刚才创建的订单详情', async () => {
      const r = await request('/orders/' + createdOrderId, { token: userToken });
      expect(r.code).toBe(200);
      expect(r.data.id).toBe(createdOrderId);
      expect(r.data.address).toBe('3号宿舍楼 512');
    });

    test('不存在的订单 → 404', async () => {
      const r = await request('/orders/notexist999', { token: userToken });
      expect([404, 400, 500]).toContain(r.code);
    });
  });

  describe('POST /api/orders/{id}/accept — 骑手接单', () => {
    test('骑手接受订单 → 状态变更', async () => {
      const r = await request('/orders/' + createdOrderId + '/accept', {
        method: 'POST',
        token: runnerToken,
      });
      expect(r.code).toBe(200);
    });

    test('重复接单 → 错误', async () => {
      const r = await request('/orders/' + createdOrderId + '/accept', {
        method: 'POST',
        token: runnerToken,
      });
      expect(r.code).not.toBe(200);
    });
  });

  describe('POST /api/orders/{id}/pickup → deliver → confirm', () => {
    test('完整配送流程 → 最终状态 completed', async () => {
      const p1 = await request('/orders/' + createdOrderId + '/pickup', {
        method: 'POST', token: runnerToken,
      });
      expect(p1.code).toBe(200);

      const p2 = await request('/orders/' + createdOrderId + '/deliver', {
        method: 'POST', token: runnerToken,
      });
      expect(p2.code).toBe(200);

      const p3 = await request('/orders/' + createdOrderId + '/confirm', {
        method: 'POST', token: userToken,
      });
      expect(p3.code).toBe(200);

      const detail = await request('/orders/' + createdOrderId, { token: userToken });
      expect(detail.data.status).toBe('completed');
    });
  });

  describe('POST /api/orders/{id}/cancel — 取消订单', () => {
    test('已完成的订单不能取消', async () => {
      const r = await request('/orders/' + createdOrderId + '/cancel', {
        method: 'POST', token: userToken,
      });
      expect(r.code).not.toBe(200);
    });
  });
});
