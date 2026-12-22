import test from 'node:test';
import assert from 'node:assert/strict';
import { renderRss } from '../src/services/storefrontContent.js';
import { injectSeo, resolveMeta, sendRss } from '../src/services/storefrontSeo.js';

const deals = [
  {
    id: 8,
    title: 'OLEVS Quartz Watch',
    brand: 'OLEVS',
    current_price: 42,
    original_price: 60,
    discount_percent: 30,
    currency: 'USD',
    source: 'aliexpress',
    seller_name: 'OLEVS Official Store',
    image_url: 'https://ae01.alicdn.com/kf/olevs.jpg',
    created_at: '2026-12-04 08:00:00',
    is_active: 1
  },
  {
    id: 4,
    title: 'Coach Leather Shoulder Bag & Tote',
    brand: 'Coach',
    current_price: 160,
    original_price: 200,
    discount_percent: 20,
    currency: 'USD',
    source: 'ebay',
    image_url: 'https://i.ebayimg.com/images/g/coach/s-l500.jpg',
    created_at: '2026-12-03 12:00:00',
    is_active: 1
  },
  {
    id: 6,
    title: 'Inactive Deal',
    current_price: 10,
    is_active: 0
  }
];

function assertWellFormedXml(xml) {
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  const tags = [...xml.matchAll(/<\/?([A-Za-z0-9:_-]+)(\s[^>]*)?>/g)];
  const stack = [];
  for (const match of tags) {
    const raw = match[0];
    const name = match[1];
    if (raw.startsWith('<?') || raw.endsWith('/>')) continue;
    if (raw.startsWith('</')) {
      assert.equal(stack.pop(), name, `unbalanced close for ${name}`);
    } else {
      stack.push(name);
    }
  }
  assert.deepEqual(stack, []);
}

test('live deals RSS is valid Pinterest-ready RSS 2.0', () => {
  const xml = renderRss(deals);
  assertWellFormedXml(xml);
  assert.match(xml, /<rss version="2.0"/);
  assert.match(xml, /xmlns:media="http:\/\/search\.yahoo\.com\/mrss\/"/);
  assert.match(xml, /xmlns:atom="http:\/\/www\.w3\.org\/2005\/Atom"/);
  assert.match(xml, /<title>OLEVS Quartz Watch — USD 42\.00 \(30% off\)<\/title>/);
  assert.match(xml, /<title>Coach Leather Shoulder Bag &amp; Tote — USD 160\.00 \(20% off\)<\/title>/);
  assert.match(xml, /<link>https:\/\/dealsluxy\.com\/deal\/8<\/link>/);
  assert.match(xml, /<guid isPermaLink="true">https:\/\/dealsluxy\.com\/deal\/8<\/guid>/);
  assert.match(xml, /Price USD 42\.00\. original price USD 60\.00\. 30% off\. merchant AliExpress\./);
  assert.match(xml, /<media:content url="https:\/\/ae01\.alicdn\.com\/kf\/olevs\.jpg" medium="image" \/>/);
  assert.match(xml, /<enclosure url="https:\/\/ae01\.alicdn\.com\/kf\/olevs\.jpg" type="image\/jpeg" length="0" \/>/);
  assert.match(xml, /s-l800\.jpg/);
  assert.match(xml, /<pubDate>[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT<\/pubDate>/);
  assert.equal(xml.includes('Inactive Deal'), false);
  assert.equal((xml.match(/<item>/g) || []).length, 2);
});

test('RSS responses use application/rss+xml; charset=utf-8 and SSR heads advertise the feed', () => {
  const headers = {};
  const res = {
    statusCode: 0,
    body: '',
    status(code) { this.statusCode = code; return this; },
    set(key, value) {
      if (key && typeof key === 'object') Object.assign(headers, key);
      else headers[key] = value;
      return this;
    },
    type() { return this; },
    send(body) { this.body = body; return this; }
  };
  sendRss({}, res, () => ({ all: () => deals.filter((deal) => deal.is_active !== 0) }));
  assert.equal(res.statusCode, 200);
  assert.equal(headers['Content-Type'], 'application/rss+xml; charset=utf-8');
  assert.match(res.body, /<rss version="2.0"/);

  const html = injectSeo(
    '<html><head><title>x</title><meta name="description" content="x"><meta name="title" content="x"><meta name="robots" content="x"><link rel="canonical" href="x"><meta property="og:url" content="x"><meta property="og:title" content="x"><meta property="og:description" content="x"><meta property="og:image" content="x"><meta property="twitter:url" content="x"><meta name="twitter:url" content="x"><meta property="twitter:title" content="x"><meta name="twitter:title" content="x"><meta property="twitter:description" content="x"><meta name="twitter:description" content="x"><meta property="twitter:image" content="x"><meta name="twitter:image" content="x"></head><body></body></html>',
    resolveMeta('/', null)
  );
  assert.match(html, /rel="alternate" type="application\/rss\+xml" title="Dealsluxy Live Luxury Deals" href="https:\/\/dealsluxy\.com\/rss\.xml"/);

  const dealHtml = injectSeo(
    '<html><head><title>x</title><meta name="description" content="x"><meta name="title" content="x"><meta name="robots" content="x"><link rel="canonical" href="x"><meta property="og:url" content="x"><meta property="og:title" content="x"><meta property="og:description" content="x"><meta property="og:image" content="x"><meta property="twitter:url" content="x"><meta name="twitter:url" content="x"><meta property="twitter:title" content="x"><meta name="twitter:title" content="x"><meta property="twitter:description" content="x"><meta name="twitter:description" content="x"><meta property="twitter:image" content="x"><meta name="twitter:image" content="x"></head><body></body></html>',
    resolveMeta('/deal/8', deals[0])
  );
  assert.match(dealHtml, /Dealsluxy Live Luxury Deals/);
});
