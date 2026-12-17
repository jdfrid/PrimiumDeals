import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canonicalUrl,
  clearStorefrontCache,
  dealJsonLd,
  injectSeo,
  redirectAlternateHosts,
  renderSitemapIndex,
  resolveMeta,
  robotsAllows,
  robotsTxt,
  sendStorefront,
  sitemapDocument
} from '../src/services/storefrontSeo.js';
import { renderRss, selectSnapshotDeals, toSlug } from '../src/services/storefrontContent.js';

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
</head><body></body></html>`;

test('canonical URLs always use dealsluxy.com', () => {
  assert.equal(canonicalUrl('/deal/12'), 'https://dealsluxy.com/deal/12');
  assert.equal(canonicalUrl('/'), 'https://dealsluxy.com/');
});

test('alternate hosts redirect to the canonical origin and API requests do not', () => {
  const redirects = [];
  const req = { method: 'GET', path: '/deal/4', originalUrl: '/deal/4', headers: { host: 'primiumdeals.onrender.com' } };
  redirectAlternateHosts(req, { redirect: (code, url) => redirects.push([code, url]) }, () => redirects.push('next'));
  assert.deepEqual(redirects, [[301, 'https://dealsluxy.com/deal/4']]);

  const api = [];
  redirectAlternateHosts(
    { method: 'GET', path: '/api/health', originalUrl: '/api/health', headers: { host: 'deals-a.com' } },
    { redirect: () => api.push('redirect') },
    () => api.push('next')
  );
  assert.deepEqual(api, ['next']);
});

test('deal HTML head is unique and omits a strikethrough when the discount is not real', () => {
  const deal = { id: 9, title: 'Omega Speedmaster', current_price: 4200, original_price: 4200, discount_percent: 0, currency: 'USD', source: 'ebay' };
  const meta = resolveMeta('/deal/9', deal);
  const html = injectSeo(shell, meta);
  assert.match(html, /<title>Omega Speedmaster \| DealsLuxy<\/title>/);
  assert.match(html, /rel="canonical" href="https:\/\/dealsluxy\.com\/deal\/9"/);
  assert.match(html, /"@type":"Product"/);
  assert.equal(html.includes('referencePrice'), false);
  assert.equal(dealJsonLd(deal).offers.priceSpecification, undefined);
});

test('a real original price can be described without inventing one', () => {
  const ld = dealJsonLd({
    id: 3,
    title: 'Rolex',
    current_price: 8000,
    original_price: 10000,
    discount_percent: 20,
    currency: 'USD'
  });
  assert.equal(ld.offers.price, '8000.00');
  assert.equal(ld.offers.priceSpecification.price, '8000.00');
});

test('unknown routes have no meta and robots points at the root sitemap', () => {
  assert.equal(resolveMeta('/not-a-page', null), null);
  assert.match(robotsTxt(), /Sitemap: https:\/\/dealsluxy\.com\/sitemap\.xml/);
  assert.match(robotsTxt(), /Disallow: \/admin/);
  assert.match(robotsTxt(), /Allow: \/api\/public\//);
  assert.match(robotsTxt(), /Disallow: \/api\/public\/contact/);
  assert.match(robotsTxt(), /Disallow: \/api\//);
  assert.equal(robotsAllows('/'), true);
  assert.equal(robotsAllows('/category/watches'), true);
  assert.equal(robotsAllows('/api/public/deals'), true);
  assert.equal(robotsAllows('/api/public/deals/12'), true);
  assert.equal(robotsAllows('/api/public/categories'), true);
  assert.equal(robotsAllows('/api/public/contact'), false);
  assert.equal(robotsAllows('/api/deals/today'), false);
  assert.equal(robotsAllows('/api/auth/login'), false);
  assert.equal(robotsAllows('/api/track/click/4'), false);
  assert.equal(robotsAllows('/api/track/conversion'), false);
  assert.equal(robotsAllows('/api/newsletter/subscribe'), false);
  assert.equal(robotsAllows('/admin'), false);
  assert.equal(robotsAllows('/app'), false);
});

test('sitemap lists static pages and active deals, and splits when the catalog is large', () => {
  const small = sitemapDocument(
    () => ({ all: () => [{ id: 1, updated_at: '2026-12-01 00:00:00' }, { id: 2, updated_at: '2026-12-02' }] }),
    'all'
  );
  assert.match(small.body, /https:\/\/dealsluxy\.com\/deal\/1/);
  assert.match(small.body, /https:\/\/dealsluxy\.com\/privacy/);
  assert.match(small.body, /<lastmod>2026-12-01<\/lastmod>/);

  const rows = Array.from({ length: 1001 }, (_, i) => ({ id: i + 1, updated_at: '2026-12-01' }));
  const index = sitemapDocument(() => ({ all: () => rows }), 'all');
  assert.match(index.body, /<sitemapindex/);
  assert.match(renderSitemapIndex(['https://dealsluxy.com/sitemap-deals-1.xml']), /sitemap-deals-1/);
  const page = sitemapDocument(() => ({ all: () => rows }), 2);
  assert.match(page.body, /https:\/\/dealsluxy\.com\/deal\/1001/);
  assert.equal(page.body.includes('/deal/1<'), false);
});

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
    id: 8,
    title: 'OLEVS Quartz Watch',
    category_name: 'Watches',
    source: 'aliexpress',
    current_price: 42,
    original_price: 60,
    currency: 'USD',
    image_url: 'https://ae01.alicdn.com/kf/olevs.jpg',
    updated_at: '2026-12-04 08:00:00',
    created_at: '2026-12-04 08:00:00',
    is_active: 1
  },
  {
    id: 9,
    title: 'Hannah Martin Quartz Watch',
    category_name: 'Watches',
    source: 'aliexpress',
    current_price: 55,
    currency: 'USD',
    image_url: 'https://ae01.alicdn.com/kf/hannah.jpg',
    updated_at: '2026-12-02',
    created_at: '2026-12-02',
    is_active: 1
  },
  {
    id: 6,
    title: 'Coach Retired Bag',
    source: 'ebay',
    current_price: 10,
    is_active: 0,
    updated_at: '2026-11-01'
  }
];

function catalogPrepare() {
  return (sql) => ({
    all: () => catalog.filter((row) => Number(row.is_active) !== 0),
    get: (param) => {
      if (String(sql).includes('settings')) return null;
      return catalog.find((row) => String(row.id) === String(param)) || null;
    }
  });
}

test('offer seller follows the marketplace and allow-listed brand slugs resolve', () => {
  assert.equal(dealJsonLd({ id: 1, title: 'Coach bag', current_price: 10, source: 'ebay' }).offers.seller.name, 'eBay');
  assert.equal(dealJsonLd({ id: 2, title: 'OLEVS Quartz Watch', current_price: 40, source: 'aliexpress' }).offers.seller.name, 'AliExpress');
  assert.equal(dealJsonLd({ id: 3, title: 'Banggood item', current_price: 12, source: 'banggood' }).offers.seller.name, 'Banggood');
  assert.equal(dealJsonLd({ id: 2, title: 'OLEVS Quartz Watch', current_price: 40, source: 'aliexpress' }).brand.name, 'OLEVS');
  for (const slug of ['coach', 'michael-kors', 'fossil', 'invicta', 'ray-ban', 'olevs', 'berny', 'bagsmart', 'tigernu', 'hannah-martin', 'oupinke']) {
    assert.ok(resolveMeta(`/brand/${slug}`, null), slug);
  }
  assert.equal(resolveMeta('/brand/not-a-house', null), null);
  assert.equal(toSlug('Michael Kors'), 'michael-kors');
  assert.equal(toSlug('Ray-Ban'), 'ray-ban');
  assert.match(resolveMeta('/brand/coach', null, { dealCount: 0 }).robots, /noindex/);
  const indexed = resolveMeta('/brand/coach', null, { dealCount: 2, deals: catalog.slice(0, 1) });
  assert.match(indexed.robots, /index, follow/);
  assert.match(JSON.stringify(indexed.jsonLd), /ItemList/);
});

test('sitemap lists only live brands, categories, and active deals, each with lastmod', () => {
  const doc = sitemapDocument(catalogPrepare(), 'all');
  assert.match(doc.body, /https:\/\/dealsluxy\.com\/brand\/coach/);
  assert.match(doc.body, /https:\/\/dealsluxy\.com\/brand\/olevs/);
  assert.match(doc.body, /https:\/\/dealsluxy\.com\/brand\/hannah-martin/);
  assert.match(doc.body, /https:\/\/dealsluxy\.com\/category\/handbags/);
  assert.match(doc.body, /https:\/\/dealsluxy\.com\/category\/watches/);
  assert.equal(doc.body.includes('/brand/rolex'), false);
  assert.equal(doc.body.includes('/category/shoes'), false);
  assert.equal(doc.body.includes('/deal/6'), false);
  assert.match(doc.body, /<loc>https:\/\/dealsluxy\.com\/brand\/coach<\/loc>\n    <lastmod>2026-12-03<\/lastmod>/);
  assert.match(doc.body, /<loc>https:\/\/dealsluxy\.com\/deal\/4<\/loc>\n    <lastmod>2026-12-03<\/lastmod>/);
  assert.equal(doc.body.includes('https://dealsluxy.com/today<'), false);
  assert.equal(doc.body.includes('https://dealsluxy.com/about<'), false);
});

test('rss lists the newest active deals with price, link, and image', () => {
  const xml = renderRss(catalog);
  assert.match(xml, /<link>https:\/\/dealsluxy\.com\/deal\/8<\/link>/);
  assert.match(xml, /USD 42\.00/);
  assert.match(xml, /<enclosure url="https:\/\/ae01\.alicdn\.com\/kf\/olevs\.jpg"/);
  assert.match(xml, /media:content/);
  assert.equal(xml.includes('/deal/6'), false);
  assert.equal(xml.includes('Coach Retired'), false);
});

test('server HTML includes a deal snapshot and unknown or inactive deals are not indexable', () => {
  clearStorefrontCache();
  const shellWithRoot = shell.replace('</body>', '<div id="root"></div></body>');
  const prepare = catalogPrepare();
  const capture = () => {
    const res = {
      statusCode: 200,
      body: '',
      headers: {},
      set() { return this; },
      status(code) { this.statusCode = code; return this; },
      type() { return this; },
      send(body) { this.body = body; return this; }
    };
    return res;
  };

  const home = capture();
  sendStorefront({ path: '/' }, home, { html: shellWithRoot, prepare });
  assert.equal(home.statusCode, 200);
  assert.match(home.body, /<h1>Luxury Deals<\/h1>/);
  assert.match(home.body, /id="seo-snapshot"/);
  assert.match(home.body, /n\.hidden=true/);
  assert.match(home.body, /href="\/deal\/4"/);
  assert.match(home.body, /<img src="https:\/\/i\.ebayimg\.com\/images\/g\/coach\/s-l1600\.jpg" alt="Coach Leather Shoulder Bag">/);
  assert.match(home.body, /Current price USD 160\.00/);
  assert.match(home.body, /Original price USD 200\.00/);
  assert.match(home.body, /eBay/);
  assert.match(home.body, /href="\/brand\/coach"/);
  assert.match(home.body, /href="\/category\/handbags"/);
  assert.match(home.body, /application\/rss\+xml/);
  assert.match(home.body, /"@type":"ItemList"/);

  clearStorefrontCache();
  const coach = capture();
  sendStorefront({ path: '/brand/coach' }, coach, { html: shellWithRoot, prepare });
  assert.equal(coach.statusCode, 200);
  assert.match(coach.body, /<h1>Coach<\/h1>/);
  assert.match(coach.body, /index, follow/);
  assert.equal(coach.body.includes('Coach Retired'), false);

  clearStorefrontCache();
  const olevs = capture();
  sendStorefront({ path: '/brand/olevs' }, olevs, { html: shellWithRoot, prepare });
  assert.equal(olevs.statusCode, 200);
  assert.match(olevs.body, /<h1>OLEVS<\/h1>/);
  assert.match(olevs.body, />AliExpress</);

  clearStorefrontCache();
  const empty = capture();
  sendStorefront({ path: '/brand/rolex' }, empty, { html: shellWithRoot, prepare });
  assert.equal(empty.statusCode, 200);
  assert.match(empty.body, /No current deals/);
  assert.match(empty.body, /noindex/);

  clearStorefrontCache();
  const missingBrand = capture();
  sendStorefront({ path: '/brand/not-a-house' }, missingBrand, { html: shellWithRoot, prepare });
  assert.equal(missingBrand.statusCode, 404);
  assert.match(missingBrand.body, /noindex/);

  clearStorefrontCache();
  const missingDeal = capture();
  sendStorefront({ path: '/deal/99' }, missingDeal, { html: shellWithRoot, prepare });
  assert.equal(missingDeal.statusCode, 404);
  assert.match(missingDeal.body, /noindex/);

  clearStorefrontCache();
  const gone = capture();
  sendStorefront({ path: '/deal/6' }, gone, { html: shellWithRoot, prepare });
  assert.equal(gone.statusCode, 410);
  assert.match(gone.body, /noindex/);

  clearStorefrontCache();
  const deal = capture();
  sendStorefront({ path: '/deal/8' }, deal, { html: shellWithRoot, prepare });
  assert.equal(deal.statusCode, 200);
  assert.match(deal.body, /<h1>OLEVS Quartz Watch<\/h1>/);
  assert.match(deal.body, /"name":"AliExpress"/);
  assert.match(deal.body, /<img src="https:\/\/ae01\.alicdn\.com\/kf\/olevs\.jpg" alt="OLEVS Quartz Watch">/);

  const first = selectSnapshotDeals('home', catalog, { brands: ['Coach', 'OLEVS'] });
  const second = selectSnapshotDeals('home', catalog, { brands: ['Coach', 'OLEVS'] });
  assert.deepEqual(first.map((row) => row.id), second.map((row) => row.id));
  assert.equal(first.some((row) => row.id === 6), false);
});
