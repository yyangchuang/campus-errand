const { request } = require('../helpers/request');

describe('[Station] 驿站接口', () => {
  test('GET /api/stations → 返回 200 + 驿站数组', async () => {
    const r = await request('/stations');
    expect(r.code).toBe(200);
    expect(Array.isArray(r.data)).toBe(true);
    expect(r.data.length).toBeGreaterThan(0);
  });

  test('每个驿站都有 id/name/addr 三个字段', async () => {
    const r = await request('/stations');
    for (const s of r.data) {
      expect(s).toHaveProperty('id');
      expect(s).toHaveProperty('name');
      expect(s).toHaveProperty('addr');
      expect(typeof s.name).toBe('string');
      expect(s.name.length).toBeGreaterThan(0);
    }
  });

  test('驿站 id 唯一性', async () => {
    const r = await request('/stations');
    const ids = r.data.map(s => s.id);
    const unique = new Set(ids);
    expect(unique.size).toBe(ids.length);
  });
});
