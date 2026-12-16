import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canonicalUrl,
  dealJsonLd,
  injectSeo,
  redirectAlternateHosts,
  renderSitemapIndex,
  resolveMeta,
  robotsTxt,
  sitemapDocument
} from '../src/services/storefrontSeo.js';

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
