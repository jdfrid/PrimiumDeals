import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AMAZON_ASSOCIATE_DISCLOSURE,
  AMAZON_LINK_REL,
  amazonBrandCtaLabel,
  amazonBrandDealsUrl,
  amazonCategoryDealsUrl,
  amazonSearchUrl,
  amazonTodaysDealsUrl,
  isDirectAmazonAssociateUrl,
  publicAmazonConfig,
  resolveAmazonAssociateTag
} from '../src/utils/amazonAssociates.js';
import { renderAmazonSnapshotBlock, renderStorefrontSnapshot } from '../src/services/storefrontContent.js';
import { sendStorefront, clearStorefrontCache } from '../src/services/storefrontSeo.js';

test('associate tag defaults when unset and disables when explicitly empty', () => {
  assert.equal(resolveAmazonAssociateTag({}), 'dealsluxy-20');
  assert.equal(resolveAmazonAssociateTag({ AMAZON_ASSOCIATE_TAG: 'dealsluxy-20' }), 'dealsluxy-20');
  assert.equal(resolveAmazonAssociateTag({ AMAZON_ASSOCIATE_TAG: '  other-tag-20  ' }), 'other-tag-20');
  assert.equal(resolveAmazonAssociateTag({ AMAZON_ASSOCIATE_TAG: '' }), null);
  assert.equal(resolveAmazonAssociateTag({ AMAZON_ASSOCIATE_TAG: '   ' }), null);
  assert.equal(resolveAmazonAssociateTag({ AMAZON_ASSOCIATE_TAG: 'bad tag' }), null);
});

test('public config exposes only the public associate tag and required disclosure', () => {
  const enabled = publicAmazonConfig({});
  assert.equal(enabled.amazonAssociateTag, 'dealsluxy-20');
  assert.equal(enabled.amazonAssociatesEnabled, true);
  assert.equal(enabled.amazonDisclosure, 'As an Amazon Associate I earn from qualifying purchases.');

  const disabled = publicAmazonConfig({ AMAZON_ASSOCIATE_TAG: '' });
  assert.equal(disabled.amazonAssociateTag, null);
  assert.equal(disabled.amazonAssociatesEnabled, false);
});

test('Amazon outbound URLs stay on www.amazon.com with the associate tag and no prices', () => {
  const tag = 'dealsluxy-20';
  const search = amazonSearchUrl('Invicta watches', tag);
  const brand = amazonBrandDealsUrl('Coach', tag);
  const category = amazonCategoryDealsUrl('sunglasses', tag);
  const deals = amazonTodaysDealsUrl(tag);

  for (const href of [search, brand, category, deals]) {
    const url = new URL(href);
    assert.equal(url.protocol, 'https:');
    assert.equal(url.hostname, 'www.amazon.com');
    assert.equal(url.searchParams.get('tag'), tag);
    assert.equal(isDirectAmazonAssociateUrl(href, tag), true);
    assert.equal(/\$\d|%\s*off|rating|in stock/i.test(href), false);
  }

  assert.equal(new URL(search).pathname, '/s');
  assert.equal(new URL(search).searchParams.get('k'), 'Invicta watches');
  assert.match(brand, /k=Coach/);
  assert.match(category, /designer\+sunglasses|designer%20sunglasses/);
  assert.equal(new URL(deals).pathname, '/gp/goldbox');
  assert.equal(amazonBrandCtaLabel('Ray-Ban'), 'Check Live Ray-Ban Deals on Amazon');
  assert.equal(AMAZON_LINK_REL, 'sponsored noopener noreferrer');
  assert.equal(isDirectAmazonAssociateUrl('https://dealsluxy.com/api/track/click/1', tag), false);
  assert.equal(isDirectAmazonAssociateUrl('https://amzn.to/abc', tag), false);
});

test('SSR snapshots include the required Amazon disclosure and direct tagged links', () => {
  assert.equal(AMAZON_ASSOCIATE_DISCLOSURE, 'As an Amazon Associate I earn from qualifying purchases.');

  const home = renderAmazonSnapshotBlock({ kind: 'home', tag: 'dealsluxy-20' });
  assert.match(home, /Shop Live Deals on Amazon/);
  assert.match(home, /https:\/\/www\.amazon\.com\/gp\/goldbox\?tag=dealsluxy-20/);
  assert.match(home, /https:\/\/www\.amazon\.com\/s\?k=Invicta\+watches&amp;tag=dealsluxy-20/);
  assert.match(home, /rel="sponsored noopener noreferrer"/);
  assert.match(home, /As an Amazon Associate I earn from qualifying purchases\./);
  assert.equal(/\$\d/.test(home), false);

  const brand = renderAmazonSnapshotBlock({
    kind: 'brand',
    brand: { name: 'Fossil', slug: 'fossil' },
    tag: 'dealsluxy-20'
  });
  assert.match(brand, /Check Live Fossil Deals on Amazon/);
  assert.match(brand, /tag=dealsluxy-20/);

  const category = renderAmazonSnapshotBlock({
    kind: 'category',
    category: { slug: 'handbags', name: 'Handbags' },
    tag: 'dealsluxy-20'
  });
  assert.match(category, /Check Live Designer Handbags Deals on Amazon/);

  const snapshot = renderStorefrontSnapshot({
    heading: 'Luxury Deals',
    intro: 'Intro',
    showDeals: false,
    amazonHtml: home
  });
  assert.match(snapshot, /As an Amazon Associate I earn from qualifying purchases\./);
});

test('storefront HTML snapshots keep Amazon links uncloaked', () => {
  clearStorefrontCache();
  const html = `<!DOCTYPE html><html><head>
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
  const prepare = () => ({
    all: () => [],
    get: () => null
  });
  const res = {
    statusCode: 200,
    body: '',
    set() { return this; },
    status(code) { this.statusCode = code; return this; },
    type() { return this; },
    send(body) { this.body = body; return this; }
  };
  sendStorefront({ path: '/' }, res, { html, prepare });
  assert.equal(res.statusCode, 200);
  assert.match(res.body, /As an Amazon Associate I earn from qualifying purchases\./);
  assert.match(res.body, /https:\/\/www\.amazon\.com\/gp\/goldbox\?tag=dealsluxy-20/);
  assert.equal(res.body.includes('/api/track/click'), false);
  assert.equal(res.body.includes('amzn.to'), false);
});
