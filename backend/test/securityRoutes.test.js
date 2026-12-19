import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deals-sec-'));
process.env.DATA_DIR = dataDir;
process.env.JWT_SECRET = 'test-jwt-secret-not-for-production';
process.env.NODE_ENV = 'test';
delete process.env.ADMIN_EMAIL;
delete process.env.ADMIN_PASSWORD;

const databaseUrl = pathToFileURL(path.join(process.cwd(), 'src/config/database.js')).href;
const routesUrl = pathToFileURL(path.join(process.cwd(), 'src/routes/index.js')).href;

const { initDatabase } = await import(databaseUrl);
await initDatabase();

const express = (await import('express')).default;
const routes = (await import(routesUrl)).default;

function app() {
  const server = express();
  server.use(express.json());
  server.use('/api', routes);
  server.use('/api', (req, res) => {
    res.status(404).json({ error: 'Not found' });
  });
  return server;
}

async function withServer(fn) {
  const expressApp = app();
  const server = await new Promise((resolve) => {
    const httpServer = expressApp.listen(0, '127.0.0.1', () => resolve(httpServer));
  });
  try {
    await fn(server.address().port);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('unauthenticated admin reset, user listing, and debug routes are not available', async () => {
  await withServer(async (port) => {
    const paths = [
      ['GET', '/api/auth/reset-admin'],
      ['POST', '/api/auth/reset-admin'],
      ['GET', '/api/auth/check-users'],
      ['GET', '/api/debug/db-status'],
      ['GET', '/api/debug/api-usage'],
      ['GET', '/api/debug/banggood-test'],
      ['GET', '/api/debug/banggood-search'],
      ['GET', '/api/debug/clear-cache'],
      ['GET', '/api/debug/test-ebay-search']
    ];
    for (const [method, pathname] of paths) {
      const response = await fetch(`http://127.0.0.1:${port}${pathname}`, { method });
      const body = await response.text();
      assert.equal(response.status, 404, `${method} ${pathname} -> ${response.status} ${body}`);
      assert.equal(/password|admin@|12345678/i.test(body), false, pathname);
    }

    const clearDeals = await fetch(`http://127.0.0.1:${port}/api/debug/clear-deals`);
    assert.equal(clearDeals.status, 401);

    const cjSync = await fetch(`http://127.0.0.1:${port}/api/admin/cj/sync`, { method: 'POST' });
    assert.equal(cjSync.status, 401);
  });
});

test('public read JSON does not send X-Robots-Tag noindex', async () => {
  await withServer(async (port) => {
    const paths = ['/api/public/deals', '/api/public/categories', '/api/public/deals/1'];
    for (const pathname of paths) {
      const response = await fetch(`http://127.0.0.1:${port}${pathname}`);
      const tag = response.headers.get('x-robots-tag') || '';
      assert.equal(/noindex/i.test(tag), false, `${pathname} sent ${tag}`);
      assert.match(response.headers.get('content-type') || '', /json/);
    }
  });
});

test('public deal sort seed cannot inject SQL', async () => {
  await withServer(async (port) => {
    const response = await fetch(
      `http://127.0.0.1:${port}/api/public/deals?sort=random&seed=${encodeURIComponent('1;DROP TABLE deals;--')}`
    );
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.ok(Array.isArray(body.deals));
  });
});
