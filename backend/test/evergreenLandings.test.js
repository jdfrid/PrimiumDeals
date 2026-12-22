import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EVERGREEN_PAGES,
  evergreenBySlug,
  relatedEvergreenDeals,
  selectEvergreenDeals
} from '../src/services/evergreenLandings.js';
import {
  clearStorefrontCache,
  resolveMeta,
  sendStorefront,
  sitemapDocument
} from '../src/services/storefrontSeo.js';
import { collectIndexableUrls } from '../src/services/indexNow.js';

const shell = `<!DOCTYPE html><html><head>
<title>DealsLuxy | Luxury Deals</title>
<meta name="description" content="old" />
<meta name="robots" content="index, follow" />
<link rel="canonical" href="https://dealsluxy.com/" />
<meta property="og:url" content="https://dealsluxy.com/" />
<meta property="og:title" content="old" />
<meta property="og:description" content="old" />
<meta property="og:image" content="https://dealsluxy.com/og-image.jpg" />
<meta name="twitter:url" content="https://dealsluxy.com/" />
<meta name="twitter:title" content="old" />
<meta name="twitter:description" content="old" />
<meta name="twitter:image" content="https://dealsluxy.com/og-image.jpg" />
</head><body><div id="root"></div></body></html>`;

const catalog = [
  {
    id: 4,
    title: 'Coach Leather Shoulder Bag',
    category_name: 'Handbags',
    source: 'ebay',
    current_price: 160,
    original_price: 200,
    currency: 'USD',
    image_url: 'https://i.ebayimg.com/images/g/coach/s-l1600.jpg',
    updated_at: '2026-12-03 12:00:00',
    created_at: '2026-12-03 12:00:00',
    is_active: 1
  },
  {
    id: 11,
    title: 'Invicta Pro Diver',
    category_name: "Men's Watches",
    source: 'ebay',
    current_price: 79,
    original_price: 120,
    discount_percent: 34,
    currency: 'USD',
    image_url: 'https://i.ebayimg.com/images/g/invicta/s-l1600.jpg',
    updated_at: '2026-12-05 08:00:00',
    created_at: '2026-12-05 08:00:00',
    is_active: 1
  },
  {
    id: 12,
    title: 'Ray-Ban Aviator',
    category_name: 'Sunglasses',
    source: 'ebay',
    current_price: 89,
    original_price: 150,
    discount_percent: 40,
    currency: 'USD',
    image_url: 'https://i.ebayimg.com/images/g/rayban/s-l1600.jpg',
    updated_at: '2026-12-05 09:00:00',
    created_at: '2026-12-05 09:00:00',
    is_active: 1
  },
  {
    id: 13,
    title: 'Tissot PRX Quartz',
    brand: 'Tissot',
    category_name: 'Watches',
    source: 'cj',
    seller_name: 'Ashford',
    current_price: 225,
    currency: 'USD',
    image_url: 'https://www.ashford.com/tissot.jpg',
    updated_at: '2026-12-06 09:00:00',
    created_at: '2026-12-06 09:00:00',
    is_active: 1
  },
  {
    id: 6,
    title: 'Coach Retired Bag',
    source: 'ebay',
    current_price: 10,
    is_active: 0
  }
];

function catalogPrepare(rows = catalog) {
  return (sql) => ({
    all: () => rows.filter((row) => Number(row.is_active) !== 0),
    get: (param) => {
      if (String(sql).includes('settings')) return null;
      return rows.find((row) => String(row.id) === String(param)) || null;
    }
  });
}

function capture() {
  return {
    statusCode: 200,
    body: '',
    set() { return this; },
    status(code) { this.statusCode = code; return this; },
    type() { return this; },
    send(body) { this.body = body; return this; }
  };
}

test('evergreen catalog includes requested brand, category, and price-tier slugs', () => {
  for (const slug of [
    'invicta', 'ray-ban', 'michael-kors', 'coach', 'fossil', 'oakley',
    'seiko', 'bulova', 'citizen', 'tissot', 'hamilton',
    'luxury-watches', 'designer-sunglasses', 'designer-handbags',
    'watches-under-100', 'watches-under-250', 'sunglasses-under-100', 'designer-bags-under-200'
  ]) {
    assert.ok(evergreenBySlug(slug), slug);
    assert.equal(evergreenBySlug(slug).path, `/deals/${slug}`);
  }
  assert.equal(evergreenBySlug('not-a-collection'), null);
  assert.ok(EVERGREEN_PAGES.length >= 18);
});

test('evergreen filters keep brand, category, and price-cap rules', () => {
  assert.deepEqual(selectEvergreenDeals(evergreenBySlug('invicta'), catalog).map((deal) => deal.id), [11]);
  assert.deepEqual(selectEvergreenDeals(evergreenBySlug('coach'), catalog).map((deal) => deal.id), [4]);
  assert.equal(selectEvergreenDeals(evergreenBySlug('luxury-watches'), catalog).some((deal) => deal.id === 11), true);
  assert.equal(selectEvergreenDeals(evergreenBySlug('luxury-watches'), catalog).some((deal) => deal.id === 13), true);
  assert.deepEqual(
    selectEvergreenDeals(evergreenBySlug('watches-under-100'), catalog).map((deal) => deal.id),
    [11]
  );
  assert.equal(selectEvergreenDeals(evergreenBySlug('watches-under-250'), catalog).some((deal) => deal.id === 13), true);
  assert.deepEqual(selectEvergreenDeals(evergreenBySlug('sunglasses-under-100'), catalog).map((deal) => deal.id), [12]);
  assert.deepEqual(selectEvergreenDeals(evergreenBySlug('designer-bags-under-200'), catalog).map((deal) => deal.id), [4]);
  assert.equal(selectEvergreenDeals(evergreenBySlug('coach'), catalog).some((deal) => deal.id === 6), false);
  assert.equal(relatedEvergreenDeals(evergreenBySlug('hamilton'), catalog).length > 0, true);
});

test('evergreen SSR pages have unique metadata, schema, seller images, and stay indexable when empty', () => {
  const prepare = catalogPrepare();

  clearStorefrontCache();
  const invicta = capture();
  sendStorefront({ path: '/deals/invicta' }, invicta, { html: shell, prepare });
  assert.equal(invicta.statusCode, 200);
  assert.match(invicta.body, /<title>Invicta Deals \| DealsLuxy<\/title>/);
  assert.match(invicta.body, /rel="canonical" href="https:\/\/dealsluxy\.com\/deals\/invicta"/);
  assert.match(invicta.body, /<h1>Invicta Deals<\/h1>/);
  assert.match(invicta.body, /Invicta deals on DealsLuxy/);
  assert.match(invicta.body, /BreadcrumbList/);
  assert.match(invicta.body, /ItemList/);
  assert.match(invicta.body, /href="\/deal\/11"/);
  assert.match(invicta.body, /<img src="https:\/\/i\.ebayimg\.com\/images\/g\/invicta\/s-l1600\.jpg"/);
  assert.match(invicta.body, /index, follow/);
  assert.match(invicta.body, /As an Amazon Associate I earn from qualifying purchases/);
  assert.match(invicta.body, /href="\/deals\/watches-under-100"/);

  clearStorefrontCache();
  const watches = capture();
  sendStorefront({ path: '/deals/watches-under-100' }, watches, { html: shell, prepare });
  assert.equal(watches.statusCode, 200);
  assert.match(watches.body, /Invicta Pro Diver/);
  assert.equal(watches.body.includes('Tissot PRX'), false);
  assert.match(watches.body, /rel="canonical" href="https:\/\/dealsluxy\.com\/deals\/watches-under-100"/);

  clearStorefrontCache();
  const empty = capture();
  sendStorefront({ path: '/deals/hamilton' }, empty, { html: shell, prepare });
  assert.equal(empty.statusCode, 200);
  assert.match(empty.body, /<h1>Hamilton Deals<\/h1>/);
  assert.match(empty.body, /index, follow/);
  assert.match(empty.body, /No current deals in this collection/);
  assert.match(empty.body, /href="\/deal\//);
  assert.match(empty.body, /Compare live|Amazon|qualifying purchases/);

  const meta = resolveMeta('/deals/hamilton', null, { deals: [] });
  assert.equal(meta.canonical, 'https://dealsluxy.com/deals/hamilton');
  assert.equal(meta.robots, undefined);
  assert.match(JSON.stringify(meta.jsonLd), /BreadcrumbList/);
});

test('unknown /deals slugs return a noindex 404 and stay out of the sitemap', () => {
  const prepare = catalogPrepare();
  clearStorefrontCache();
  const missing = capture();
  sendStorefront({ path: '/deals/not-a-collection' }, missing, { html: shell, prepare });
  assert.equal(missing.statusCode, 404);
  assert.match(missing.body, /noindex/);
  assert.match(missing.body, /Page not found/);
  assert.equal(resolveMeta('/deals/not-a-collection', null), null);
  assert.equal(resolveMeta('/deals', null), null);

  const sitemap = sitemapDocument(prepare, 'all');
  assert.match(sitemap.body, /https:\/\/dealsluxy\.com\/deals\/invicta/);
  assert.match(sitemap.body, /https:\/\/dealsluxy\.com\/deals\/luxury-watches/);
  assert.match(sitemap.body, /https:\/\/dealsluxy\.com\/deals\/designer-bags-under-200/);
  assert.equal(sitemap.body.includes('/deals/not-a-collection'), false);

  const urls = collectIndexableUrls(prepare);
  assert.ok(urls.includes('https://dealsluxy.com/deals/ray-ban'));
  assert.ok(urls.includes('https://dealsluxy.com/deals/sunglasses-under-100'));
});

test('homepage snapshot links featured evergreen collections', () => {
  clearStorefrontCache();
  const home = capture();
  sendStorefront({ path: '/' }, home, { html: shell, prepare: catalogPrepare() });
  assert.equal(home.statusCode, 200);
  assert.match(home.body, /Shop by Brand and Price/);
  assert.match(home.body, /href="\/deals\/invicta"/);
  assert.match(home.body, /href="\/deals\/luxury-watches"/);
});
