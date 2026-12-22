import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deals-newsletter-'));
process.env.DATA_DIR = dataDir;
process.env.JWT_SECRET = 'test-jwt-secret-not-for-production';
process.env.NODE_ENV = 'test';

const databaseUrl = pathToFileURL(path.join(process.cwd(), 'src/config/database.js')).href;
const routesUrl = pathToFileURL(path.join(process.cwd(), 'src/routes/index.js')).href;
const newsletterUrl = pathToFileURL(path.join(process.cwd(), 'src/services/newsletterService.js')).href;

const { initDatabase, prepare } = await import(databaseUrl);
await initDatabase();
const { resetNewsletterRateLimit } = await import(newsletterUrl);

const express = (await import('express')).default;
const routes = (await import(routesUrl)).default;

function app() {
  const server = express();
  server.use(express.json());
  server.use('/api', routes);
  return server;
}

async function withServer(fn) {
  resetNewsletterRateLimit();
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

test('newsletter subscribe, duplicate, invalid email, honeypot, and unsubscribe stay private', async () => {
  await withServer(async (port) => {
    const invalid = await fetch(`http://127.0.0.1:${port}/api/newsletter/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email' })
    });
    assert.equal(invalid.status, 400);
    const invalidBody = await invalid.json();
    assert.equal(invalidBody.error, 'Valid email is required');
    assert.equal(JSON.stringify(invalidBody).includes('@'), false);

    const created = await fetch(`http://127.0.0.1:${port}/api/newsletter/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'Reader@Example.com', source: 'home' })
    });
    assert.equal(created.status, 200);
    const createdBody = await created.json();
    assert.equal(createdBody.success, true);
    assert.equal(JSON.stringify(createdBody).includes('reader@example.com'), false);
    assert.equal(JSON.stringify(createdBody).includes('Reader@Example.com'), false);

    const duplicate = await fetch(`http://127.0.0.1:${port}/api/newsletter/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'reader@example.com' })
    });
    const duplicateBody = await duplicate.json();
    assert.equal(duplicate.status, 200);
    assert.equal(duplicateBody.alreadySubscribed, true);
    assert.equal(duplicateBody.message, "You're already subscribed");

    const beforeBot = prepare('SELECT COUNT(*) as count FROM subscribers').get().count;
    const bot = await fetch(`http://127.0.0.1:${port}/api/newsletter/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bot@example.com', website: 'https://spam.example' })
    });
    assert.equal(bot.status, 200);
    assert.equal(prepare('SELECT COUNT(*) as count FROM subscribers').get().count, beforeBot);
    assert.equal(prepare('SELECT email FROM subscribers WHERE email = ?').get('bot@example.com'), null);

    const row = prepare('SELECT unsubscribe_token, email FROM subscribers WHERE email = ?').get('reader@example.com');
    assert.ok(row.unsubscribe_token);
    assert.equal(row.email, 'reader@example.com');

    const unsub = await fetch(`http://127.0.0.1:${port}/api/newsletter/unsubscribe?token=${row.unsubscribe_token}`, {
      headers: { Accept: 'application/json' }
    });
    assert.equal(unsub.status, 200);
    const unsubBody = await unsub.json();
    assert.equal(unsubBody.success, true);
    assert.equal(JSON.stringify(unsubBody).includes('reader@example.com'), false);
    assert.equal(prepare('SELECT is_active FROM subscribers WHERE email = ?').get('reader@example.com').is_active, 0);

    const html = await fetch(`http://127.0.0.1:${port}/api/newsletter/unsubscribe?token=missing-token`);
    assert.equal(html.status, 404);
    assert.match(await html.text(), /invalid/i);

    const publicList = await fetch(`http://127.0.0.1:${port}/api/newsletter/subscribers`);
    assert.equal(publicList.status, 404);
  });
});

test('newsletter subscribe is rate limited', async () => {
  await withServer(async (port) => {
    let lastStatus = 0;
    for (let i = 0; i < 9; i += 1) {
      const response = await fetch(`http://127.0.0.1:${port}/api/newsletter/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.9' },
        body: JSON.stringify({ email: `rate${i}@example.com` })
      });
      lastStatus = response.status;
    }
    assert.equal(lastStatus, 429);
  });
});
