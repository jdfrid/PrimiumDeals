import test from 'node:test';
import assert from 'node:assert/strict';
import initSqlJs from 'sql.js';
import { buildEbaySearchParams, shouldFetchNextEbayPage } from '../src/services/ebayService.js';
import { diversifyDealPages, diversifyDeals, isSunglassesDeal } from '../src/services/catalogDiversity.js';
import { RuleRunQueue } from '../src/services/ruleRunQueue.js';
import { aliExpressOfficialFlag } from '../src/services/aliexpressService.js';
import { shopNameIsBrandStore } from '../src/services/dealCuration.js';
import {
  BROAD_RULE_NAME,
  GLOBAL_MAX_DISCOUNT,
  STALE_DEAL_SQL,
  aliExpressQueriesForRule,
  clampRuleMaxDiscount,
  dealActionForRule,
  isLegacyOfficialStoreList,
  plainBrandQueries,
  seedTargetedQueryRules,
  targetedRuleDefinitions,
  withOfficialStoreVariants
} from '../src/services/queryRules.js';

test('eBay browse filter asks only for new conditions and fixed price', () => {
  const params = buildEbaySearchParams({ minPrice: 80, maxPrice: 800, sort: 'newlyListed' });
  assert.match(params.filter, /conditionIds:\{1000\|1500\}/);
  assert.match(params.filter, /buyingOptions:\{FIXED_PRICE\}/);
  assert.match(params.filter, /price:\[80\.\.800\]/);
  assert.equal(params.sort, 'newlyListed');
  assert.doesNotMatch(params.filter, /3000|7000|USED|PRE_OWNED|REFURBISHED/i);
  assert.equal(buildEbaySearchParams({ sort: 'bestMatch' }).sort, '');
});

test('a rule price window does not deactivate a deal another rule saved', () => {
  assert.equal(dealActionForRule({ outsidePrice: true }), 'refresh');
  assert.equal(dealActionForRule({ belowMinDiscount: true }), 'refresh');
  assert.equal(dealActionForRule({ aboveRuleMax: true }), 'refresh');
  assert.equal(dealActionForRule({ rejection: 'condition' }), 'deactivate');
  assert.equal(dealActionForRule({ rejection: 'seller' }), 'deactivate');
  assert.equal(dealActionForRule({ rejection: 'junk' }), 'deactivate');
  assert.equal(dealActionForRule({ rejection: 'brand' }), 'deactivate');
  assert.equal(dealActionForRule({ rejection: 'discount' }), 'deactivate');
  assert.equal(dealActionForRule({ rejection: 'discount', outsidePrice: true }), 'deactivate');
  assert.equal(dealActionForRule({}), 'save');
  assert.equal(clampRuleMaxDiscount(95), GLOBAL_MAX_DISCOUNT);
  assert.equal(clampRuleMaxDiscount(''), null);
});

test('empty AliExpress keywords add an official-store variant and long lists rotate', () => {
  assert.deepEqual(withOfficialStoreVariants(['omega watch']), ['omega watch', 'omega watch official store']);
  const long = Array.from({ length: 30 }, (_, index) => `brand ${index} watch`);
  const first = aliExpressQueriesForRule({ aliexpress_keywords: long.join(', ') }, 0);
  assert.equal(first.rotated, true);
  assert.equal(first.queries.length, 20);
  assert.equal(first.queries[0], 'brand 0 watch');
  const second = aliExpressQueriesForRule({ aliexpress_keywords: long.join(', ') }, first.nextCursor);
  assert.equal(second.queries[0], 'brand 20 watch');
});

test('targeted rules are seeded once and skip brands that are not allow-listed', async () => {
  const SQL = await initSqlJs();
  const database = new SQL.Database();
  database.run(`
    CREATE TABLE query_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      keywords TEXT,
      ebay_category_ids TEXT,
      min_price REAL,
      max_price REAL,
      min_discount REAL,
      max_discount REAL,
      schedule_cron TEXT,
      is_active INTEGER DEFAULT 1,
      sources TEXT,
      aliexpress_keywords TEXT,
      aliexpress_category_ids TEXT,
      ebay_sort TEXT,
      aliexpress_sort TEXT,
      updated_at DATETIME
    )
  `);
  database.run('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT, updated_at DATETIME)');
  database.run(
    `INSERT INTO query_rules (name, keywords, is_active) VALUES (?, ?, 1)`,
    [BROAD_RULE_NAME, 'luxury watch, gucci']
  );
  const db = adapter(database);
  const brands = ['Omega', 'Gucci', 'Coach', 'Fossil', 'Ray-Ban', 'Invicta', 'Michael Kors', 'Prada', 'Saint Laurent', 'Louis Vuitton', 'Tiffany', 'Cartier', 'Bvlgari', 'David Yurman', 'Tom Ford', 'Dior', 'Burberry', 'Miu Miu', 'TAG Heuer', 'Tudor', 'Breitling', 'Longines', 'Grand Seiko', 'Versace'];
  const first = seedTargetedQueryRules(db, brands);
  assert.equal(first.deactivatedBroad, 1);
  assert.equal(first.inserted, first.names.length);
  database.run("UPDATE query_rules SET is_active = 0, keywords = 'admin edit' WHERE name = 'Watches - Swiss luxury'");
  database.run(`UPDATE query_rules SET is_active = 1 WHERE name = ?`, [BROAD_RULE_NAME]);
  const second = seedTargetedQueryRules(db, brands);
  assert.equal(second.deactivatedBroad, 0);
  assert.equal(second.inserted, 0);
  assert.equal(second.skipped, first.names.length);
  assert.equal(second.updated, 0);

  const rows = db.all('SELECT name, keywords, is_active, sources, ebay_category_ids, min_discount, max_discount, ebay_sort, aliexpress_keywords FROM query_rules ORDER BY id');
  const broad = rows.find((row) => row.name === BROAD_RULE_NAME);
  assert.equal(Number(broad.is_active), 1);
  for (const name of first.names) {
    assert.equal(rows.filter((row) => row.name === name).length, 1);
  }
  const joined = rows.map((row) => `${row.keywords || ''} ${row.name}`).join('\n').toLowerCase();
  assert.doesNotMatch(joined, /bulova|tory|marc jacobs|longchamp|swarovski/);
  const swiss = rows.find((row) => row.name === 'Watches - Swiss luxury');
  assert.equal(swiss.ebay_category_ids, '31387');
  assert.equal(swiss.keywords, 'admin edit');
  assert.equal(Number(swiss.is_active), 0);
  assert.equal(Number(swiss.min_discount), 20);
  assert.equal(Number(swiss.max_discount), 70);
  assert.equal(swiss.sources, 'both');
  assert.equal(swiss.ebay_sort, 'newlyListed');
  const ali = rows.find((row) => row.name === 'AliExpress official stores');
  assert.equal(ali.sources, 'aliexpress');
  assert.match(ali.aliexpress_keywords, /^Fossil watch,/);
  assert.match(ali.aliexpress_keywords, /Coach wallet/);
  assert.equal(isLegacyOfficialStoreList(ali.aliexpress_keywords), false);
  const legacy = aliExpressQueriesForRule({ aliexpress_keywords: 'Fossil official store, Coach official store' }, 0, brands);
  assert.equal(legacy.queries[0], 'Fossil watch');
  assert.equal(legacy.queries.includes('Fossil official store'), false);
  const definitions = targetedRuleDefinitions(brands);
  assert.equal(definitions.length, 7);
  const plain = plainBrandQueries(['Fossil', 'Rolex']);
  assert.equal(plain[0], 'Fossil watch');
  assert.ok(plain.includes('Rolex sunglasses'));
});

test('eBay paging follows the raw result count, not the filtered count', () => {
  assert.equal(shouldFetchNextEbayPage(100, 100), true);
  assert.equal(shouldFetchNextEbayPage(40, 100), false);
  assert.equal(shouldFetchNextEbayPage(0, 100), false);
});

test('the same rule is skipped while another rule waits for the global queue', async () => {
  const queue = new RuleRunQueue();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  let started = 0;
  const first = queue.enqueue('jewelry', async () => {
    started += 1;
    await gate;
    return 'first';
  });
  const overlap = await queue.enqueue('jewelry', async () => 'again');
  assert.equal(overlap.skipped, true);
  let secondStarted = false;
  const other = queue.enqueue('sunglasses', async () => {
    secondStarted = true;
    return 'other';
  });
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(secondStarted, false);
  assert.equal(started, 1);
  release();
  assert.equal(await first, 'first');
  assert.equal(await other, 'other');
  assert.equal(secondStarted, true);
});

test('homepage caps sunglasses and a single brand, and still fills a short page', () => {
  const deals = [];
  for (const brand of ['Gucci', 'Prada']) {
    for (let i = 0; i < 10; i++) deals.push({ id: `${brand}-s${i}`, title: `${brand} sunglasses`, category_name: 'Sunglasses' });
  }
  for (const brand of ['Omega', 'Fossil', 'Cartier', 'Tudor', 'Longines']) {
    for (let i = 0; i < 10; i++) deals.push({ id: `${brand}-w${i}`, title: `${brand} watch`, category_name: 'Watches' });
  }
  const mixed = diversifyDeals(deals, {
    brands: ['Gucci', 'Prada', 'Omega', 'Fossil', 'Cartier', 'Tudor', 'Longines'],
    pageSize: 20
  });
  const page = mixed.slice(0, 20);
  const sunglasses = page.filter(isSunglassesDeal).length;
  assert.ok(sunglasses <= 6, `sunglasses ${sunglasses}`);
  for (const brand of ['Gucci', 'Omega', 'Fossil']) {
    const count = page.filter((deal) => deal.title.toLowerCase().startsWith(brand.toLowerCase())).length;
    assert.ok(count <= 3, `${brand} ${count}`);
  }
  assert.equal(page.length, 20);

  const onlySun = Array.from({ length: 30 }, (_, i) => ({ id: i, title: 'Gucci sunglasses', category_name: 'Sunglasses' }));
  const sunPages = diversifyDealPages(onlySun, { brands: ['Gucci'], pageSize: 10 });
  assert.equal(sunPages[0].length, 10);
  assert.equal(sunPages.flat().length, onlySun.length);
});

test('an AliExpress shop is official only from an API flag or the brand store name', () => {
  assert.equal(aliExpressOfficialFlag({ shop_id: '1', shop_url: 'https://example.test', product_title: 'Fossil watch' }), false);
  assert.equal(aliExpressOfficialFlag({ is_official: true, shop_id: '1' }), true);
  assert.equal(shopNameIsBrandStore('Fossil Official Store', ['Fossil', 'Coach']), true);
  assert.equal(shopNameIsBrandStore('Shop1105815695 Store', ['Fossil']), false);
  assert.equal(shopNameIsBrandStore('STORMKID OLF LLC Store', ['Fossil']), false);
  assert.equal(shopNameIsBrandStore('Dingchuang Optical Store', ['Ray-Ban']), false);
});

test('seven-day cleanup leaves a deal a rule refreshed today', async () => {
  const SQL = await initSqlJs();
  const database = new SQL.Database();
  database.run('CREATE TABLE deals (id INTEGER PRIMARY KEY, is_active INTEGER, updated_at TEXT)');
  database.run("INSERT INTO deals (is_active, updated_at) VALUES (1, datetime('now'))");
  database.run("INSERT INTO deals (is_active, updated_at) VALUES (1, datetime('now', '-8 days'))");
  database.run(STALE_DEAL_SQL);
  const rows = [];
  const stmt = database.prepare('SELECT id, is_active FROM deals ORDER BY id');
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  assert.equal(Number(rows[0].is_active), 1);
  assert.equal(Number(rows[1].is_active), 0);
});

function adapter(database) {
  return {
    get(sql, ...params) {
      const stmt = database.prepare(sql);
      stmt.bind(params);
      const row = stmt.step() ? stmt.getAsObject() : null;
      stmt.free();
      return row;
    },
    all(sql, ...params) {
      const stmt = database.prepare(sql);
      stmt.bind(params);
      const rows = [];
      while (stmt.step()) rows.push(stmt.getAsObject());
      stmt.free();
      return rows;
    },
    run(sql, ...params) {
      database.run(sql, params);
      const changes = database.getRowsModified();
      return { changes };
    }
  };
}
