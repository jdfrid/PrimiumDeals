import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deals-indexnow-'));
process.env.DATA_DIR = dataDir;
process.env.JWT_SECRET = 'test-jwt-secret-not-for-production';
process.env.NODE_ENV = 'test';
delete process.env.INDEXNOW_DISABLED;
delete process.env.INDEXNOW_KEY;

const {
  DEFAULT_INDEXNOW_KEY,
  collectIndexableUrls,
  flushIndexNowForTests,
  getIndexNowKey,
  notifyDealSync,
  queueIndexNowUrls,
  resetIndexNowForTests,
  sendIndexNowKey,
  submitFullIndexNow,
  submitIndexNowUrls,
  submitStartupIndexNow
} = await import(pathToFileURL(path.join(process.cwd(), 'src/services/indexNow.js')).href);

function capture() {
  return {
    statusCode: 200,
    body: '',
    nextCalled: false,
    status(code) { this.statusCode = code; return this; },
    type() { return this; },
    send(body) { this.body = body; return this; }
  };
}

test('IndexNow key defaults to the 32-char hex value and can be overridden', () => {
  assert.equal(getIndexNowKey(), DEFAULT_INDEXNOW_KEY);
  process.env.INDEXNOW_KEY = 'abcdefabcdefabcdefabcdefabcdefab';
  assert.equal(getIndexNowKey(), 'abcdefabcdefabcdefabcdefabcdefab');
  delete process.env.INDEXNOW_KEY;
});

test('the verification key file is public and unknown txt paths fall through', () => {
  const hit = capture();
  sendIndexNowKey({ method: 'GET', path: `/${DEFAULT_INDEXNOW_KEY}.txt` }, hit, () => { hit.nextCalled = true; });
  assert.equal(hit.statusCode, 200);
  assert.equal(hit.body, DEFAULT_INDEXNOW_KEY);
  assert.equal(hit.nextCalled, false);

  const unknown = capture();
  sendIndexNowKey({ method: 'GET', path: '/not-the-indexnow-key.txt' }, unknown, () => { unknown.nextCalled = true; });
  assert.equal(unknown.nextCalled, true);
  assert.equal(unknown.body, '');
});

test('IndexNow errors are caught and INDEXNOW_DISABLED skips pings', async () => {
  resetIndexNowForTests({
    fetch: async () => {
      throw new Error('network down');
    }
  });
  const failed = await submitIndexNowUrls(['https://dealsluxy.com/deal/1']);
  assert.equal(failed.ok, false);
  assert.match(failed.error, /network down/);

  process.env.INDEXNOW_DISABLED = '1';
  let called = 0;
  resetIndexNowForTests({
    fetch: async () => {
      called += 1;
      return { status: 200, text: async () => '' };
    }
  });
  const skipped = await submitIndexNowUrls(['https://dealsluxy.com/']);
  assert.equal(skipped.skipped, true);
  assert.equal(called, 0);
  delete process.env.INDEXNOW_DISABLED;
});

test('deal sync notifications debounce into one IndexNow batch with core URLs', async () => {
  const bodies = [];
  resetIndexNowForTests({
    waitMs: 20,
    fetch: async (_url, options) => {
      bodies.push(JSON.parse(options.body));
      return { status: 200, text: async () => '' };
    }
  });
  notifyDealSync({ addedIds: [4], updatedIds: [8] });
  queueIndexNowUrls(['https://dealsluxy.com/deal/9']);
  await new Promise((resolve) => setTimeout(resolve, 40));
  const flushed = await flushIndexNowForTests();
  assert.equal(bodies.length, 1);
  assert.equal(bodies[0].host, 'dealsluxy.com');
  assert.equal(bodies[0].key, DEFAULT_INDEXNOW_KEY);
  assert.ok(bodies[0].urlList.includes('https://dealsluxy.com/deal/4'));
  assert.ok(bodies[0].urlList.includes('https://dealsluxy.com/deal/8'));
  assert.ok(bodies[0].urlList.includes('https://dealsluxy.com/deal/9'));
  assert.ok(bodies[0].urlList.includes('https://dealsluxy.com/'));
  assert.ok(bodies[0].urlList.includes('https://dealsluxy.com/todays-deals'));
  assert.ok(bodies[0].urlList.includes('https://dealsluxy.com/sitemap.xml'));
  assert.equal(flushed.skipped, true);
});

test('full IndexNow submission includes sitemap collections and runs once per day', async () => {
  const prepare = (sql) => ({
    all: () => [{ id: 3, title: 'Coach bag', current_price: 80, is_active: 1, updated_at: '2026-12-01' }],
    get: () => {
      if (String(sql).includes('settings')) return prepare._setting || null;
      return null;
    }
  });
  prepare._setting = null;
  const urls = collectIndexableUrls(prepare);
  assert.ok(urls.includes('https://dealsluxy.com/'));
  assert.ok(urls.includes('https://dealsluxy.com/gifts-under-100'));
  assert.ok(urls.includes('https://dealsluxy.com/deals/invicta'));
  assert.ok(urls.includes('https://dealsluxy.com/deals/luxury-watches'));
  assert.ok(urls.includes('https://dealsluxy.com/deal/3'));
  assert.ok(urls.includes('https://dealsluxy.com/sitemap.xml'));

  let posts = 0;
  resetIndexNowForTests({
    fetch: async () => {
      posts += 1;
      return { status: 202, text: async () => '' };
    },
    now: () => new Date('2026-12-19T12:00:00Z')
  });

  const writes = [];
  const startupPrepare = (sql) => ({
    all: () => [{ id: 3, is_active: 1, updated_at: '2026-12-01' }],
    get: () => (String(sql).includes('settings') ? (writes.length ? { value: writes[writes.length - 1] } : null) : null),
    run: (_key, value) => { writes.push(value); }
  });

  const first = await submitStartupIndexNow(startupPrepare);
  assert.equal(first.ok, true);
  assert.equal(posts, 1);
  const second = await submitStartupIndexNow(startupPrepare);
  assert.equal(second.skipped, true);
  assert.equal(posts, 1);

  const full = await submitFullIndexNow(startupPrepare);
  assert.equal(full.ok, true);
  assert.equal(posts, 2);
});
