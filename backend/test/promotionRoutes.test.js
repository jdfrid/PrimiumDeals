import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deals-promo-'));
process.env.DATA_DIR = dataDir;
process.env.JWT_SECRET = 'test-jwt-secret-not-for-production';
process.env.NODE_ENV = 'test';
delete process.env.ADMIN_EMAIL;
delete process.env.ADMIN_PASSWORD;
delete process.env.INDEXNOW_KEY;
delete process.env.INDEXNOW_DISABLED;

const databaseUrl = pathToFileURL(path.join(process.cwd(), 'src/config/database.js')).href;
const routesUrl = pathToFileURL(path.join(process.cwd(), 'src/routes/index.js')).href;
const seoUrl = pathToFileURL(path.join(process.cwd(), 'src/services/storefrontSeo.js')).href;
const indexNowUrl = pathToFileURL(path.join(process.cwd(), 'src/services/indexNow.js')).href;

const { initDatabase, prepare } = await import(databaseUrl);
await initDatabase();

const express = (await import('express')).default;
const routes = (await import(routesUrl)).default;
const { sendRss, sendCategoryRss, sendSitemap } = await import(seoUrl);
const { sendIndexNowKey, DEFAULT_INDEXNOW_KEY } = await import(indexNowUrl);

function seedDeal() {
  prepare(`INSERT INTO categories (name, name_he, ebay_category_id, icon) VALUES (?, ?, ?, ?)`).run('Watches', 'שעונים', '31387', '⌚');
  const category = prepare('SELECT id FROM categories WHERE name = ?').get('Watches');
  prepare(`
    INSERT INTO deals (ebay_item_id, source_item_id, source, title, image_url, original_price, current_price, discount_percent, currency, ebay_url, category_id, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `).run(
    'watch-1',
    'watch-1',
    'ebay',
    'OLEVS Quartz Watch',
    'https://ae01.alicdn.com/kf/olevs.jpg',
    60,
    42,
    30,
    'USD',
    'https://www.ebay.com/itm/1',
    category.id
  );
}

seedDeal();

function app() {
  const server = express();
  server.use(express.json());
  server.get('/rss.xml', (req, res) => sendRss(req, res, prepare));
  server.get('/feed.xml', (req, res) => sendRss(req, res, prepare));
  server.get('/rss/:category.xml', (req, res) => sendCategoryRss(req, res, prepare));
  server.get('/sitemap.xml', (req, res) => sendSitemap(req, res, prepare));
  server.get('/:indexNowKey.txt', sendIndexNowKey);
  server.use('/api', routes);
  server.get('*', (_req, res) => {
    res.status(404).type('text/plain').send('Not found');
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

test('IndexNow key file, category RSS, sitemap collections, and admin auth', async () => {
  await withServer(async (port) => {
    const key = await fetch(`http://127.0.0.1:${port}/${DEFAULT_INDEXNOW_KEY}.txt`);
    assert.equal(key.status, 200);
    assert.equal(await key.text(), DEFAULT_INDEXNOW_KEY);

    const unknown = await fetch(`http://127.0.0.1:${port}/unknown-file-name.txt`);
    assert.equal(unknown.status, 404);

    const mainRss = await fetch(`http://127.0.0.1:${port}/rss.xml`);
    const feed = await fetch(`http://127.0.0.1:${port}/feed.xml`);
    assert.equal(mainRss.status, 200);
    assert.equal(feed.status, 200);
    const mainBody = await mainRss.text();
    assert.match(mainRss.headers.get('content-type') || '', /application\/rss\+xml;\s*charset=utf-8/i);
    assert.match(feed.headers.get('content-type') || '', /application\/rss\+xml;\s*charset=utf-8/i);
    assert.match(mainBody, /\/deal\/\d+/);
    assert.match(mainBody, /xmlns:media="http:\/\/search\.yahoo\.com\/mrss\/"/);
    assert.match(mainBody, /media:content/);
    assert.match(mainBody, /enclosure/);
    assert.equal(mainBody.includes('utm_source=rss'), false);

    const watches = await fetch(`http://127.0.0.1:${port}/rss/watches.xml`);
    assert.equal(watches.status, 200);
    const watchesBody = await watches.text();
    assert.match(watchesBody, /utm_source=rss/);
    assert.match(watchesBody, /enclosure/);
    assert.match(watchesBody, /media:content/);

    const missing = await fetch(`http://127.0.0.1:${port}/rss/not-a-category.xml`);
    assert.equal(missing.status, 404);

    const sitemap = await fetch(`http://127.0.0.1:${port}/sitemap.xml`);
    const sitemapBody = await sitemap.text();
    assert.match(sitemapBody, /\/gifts-under-100/);
    assert.match(sitemapBody, /\/best-watches-under-100/);
    assert.match(sitemapBody, /\/best-sunglasses-under-150/);
    assert.match(sitemapBody, /\/end-of-year-sale/);
    assert.match(sitemapBody, /\/deals\/invicta/);
    assert.match(sitemapBody, /\/deals\/watches-under-100/);

    const indexNowAdmin = await fetch(`http://127.0.0.1:${port}/api/admin/indexnow/submit`, { method: 'POST' });
    const digestAdmin = await fetch(`http://127.0.0.1:${port}/api/admin/telegram/digest`, { method: 'POST' });
    assert.equal(indexNowAdmin.status, 401);
    assert.equal(digestAdmin.status, 401);

    const collection = await fetch(`http://127.0.0.1:${port}/api/public/deals?collection=best-watches-under-100`);
    assert.equal(collection.status, 200);
    const payload = await collection.json();
    assert.equal(payload.deals.length >= 1, true);
    assert.equal(payload.deals.every((deal) => Number(deal.current_price) <= 100), true);

    const evergreen = await fetch(`http://127.0.0.1:${port}/api/public/deals?collection=watches-under-100`);
    assert.equal(evergreen.status, 200);
    const evergreenPayload = await evergreen.json();
    assert.equal(evergreenPayload.deals.every((deal) => Number(deal.current_price) <= 100), true);

    const unknownEvergreen = await fetch(`http://127.0.0.1:${port}/api/public/deals?collection=not-a-collection`);
    assert.equal(unknownEvergreen.status, 404);
  });
});
