const { test } = require('node:test');
const assert = require('node:assert');
process.env.JWT_SECRET = 'test-secret-at-least-32-characters-long';
const { generateAccessToken, generateRefreshToken } = require('../src/utils/token');
const jwt = require('jsonwebtoken');
test('access token carries id and role', () => {
  const t = generateAccessToken({ _id: 'abc', role: 'customer' });
  const d = jwt.verify(t, process.env.JWT_SECRET);
  assert.equal(d.id, 'abc'); assert.equal(d.role, 'customer');
});
test('refresh tokens are unique and long', () => {
  assert.notEqual(generateRefreshToken(), generateRefreshToken());
  assert.ok(generateRefreshToken().length >= 64);
});
test('app factory builds and 404s unknown api routes', async () => {
  const createApp = require('../src/app');
  const app = createApp(null);
  const server = app.listen(0);
  try {
    const port = server.address().port;
    const ok = await fetch(`http://127.0.0.1:${port}/api/status`);
    assert.equal(ok.status, 200);
    const nf = await fetch(`http://127.0.0.1:${port}/api/nope`);
    assert.equal(nf.status, 404);
    assert.equal(ok.headers.get('x-powered-by'), null);
  } finally { server.close(); }
});
test('admin endpoints require authentication', async () => {
  const createApp = require('../src/app');
  const app = createApp(null);
  const server = app.listen(0);
  try {
    const port = server.address().port;
    for (const path of ['/api/admin/stats', '/api/admin/users']) {
      const res = await fetch(`http://127.0.0.1:${port}${path}`);
      assert.ok([401, 403].includes(res.status), `${path} -> ${res.status}`);
    }
  } finally { server.close(); }
});
