import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { publicApiRobotsGuard } from '../src/middleware/publicRobots.js';

async function listen(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
  });
}

test('public GET drops a noindex robots tag and leaves other routes alone', async () => {
  const app = express();
  app.get('/api/public/deals', publicApiRobotsGuard, (_req, res) => {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    res.json({ deals: [{ id: 1 }] });
  });
  app.post('/api/public/contact', publicApiRobotsGuard, (_req, res) => {
    res.set('X-Robots-Tag', 'noindex');
    res.json({ ok: true });
  });
  app.get('/api/admin/settings', (_req, res) => {
    res.set('X-Robots-Tag', 'noindex');
    res.json({ ok: true });
  });

  const server = await listen(app);
  try {
    const port = server.address().port;
    const deals = await fetch(`http://127.0.0.1:${port}/api/public/deals`);
    assert.equal(deals.status, 200);
    assert.equal(deals.headers.get('x-robots-tag'), null);
    const body = await deals.json();
    assert.equal(body.deals[0].id, 1);

    const contact = await fetch(`http://127.0.0.1:${port}/api/public/contact`, { method: 'POST' });
    assert.equal(contact.headers.get('x-robots-tag'), 'noindex');

    const admin = await fetch(`http://127.0.0.1:${port}/api/admin/settings`);
    assert.equal(admin.headers.get('x-robots-tag'), 'noindex');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
