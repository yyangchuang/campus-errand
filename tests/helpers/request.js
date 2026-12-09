const BASE = process.env.API_BASE || 'http://localhost:8080/api';

async function request(path, opts = {}) {
  const { token, method = 'GET', body, query = {} } = opts;
  let url = BASE + path;
  const qs = new URLSearchParams(query).toString();
  if (qs) url += (path.includes('?') ? '&' : '?') + qs;
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = 'Bearer ' + token;
  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, ...json };
}

module.exports = { request, BASE };
