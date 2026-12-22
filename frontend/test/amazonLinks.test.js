import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AMAZON_ASSOCIATE_DISCLOSURE,
  AMAZON_FEATURED_BRANDS,
  AMAZON_FEATURED_CATEGORIES,
  AMAZON_LINK_REL,
  AMAZON_STRIP_CHIPS,
  SITE_AFFILIATE_DISCLOSURE,
  amazonBrandCtaLabel,
  amazonBrandDealsUrl,
  amazonCategoryCtaLabel,
  amazonCategoryDealsUrl,
  amazonCompareSearchUrl,
  amazonSearchUrl,
  amazonTodaysDealsUrl,
  buildAmazonCompareQuery,
  isAmazonSourcedDeal,
  isDirectAmazonAssociateUrl
} from '../src/utils/amazonLinks.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function readSrc(relativePath) {
  return readFileSync(join(root, relativePath), 'utf8');
}

test('Amazon disclosure sentence is exact and used in affiliate copy', () => {
  assert.equal(AMAZON_ASSOCIATE_DISCLOSURE, 'As an Amazon Associate I earn from qualifying purchases.');
  assert.match(SITE_AFFILIATE_DISCLOSURE, /Amazon Associates/);

  const disclosure = readSrc('src/components/AffiliateDisclosure.jsx');
  assert.match(disclosure, /AMAZON_ASSOCIATE_DISCLOSURE/);
  assert.match(disclosure, /SITE_AFFILIATE_DISCLOSURE/);

  for (const file of [
    'src/components/SiteFooter.jsx',
    'src/pages/HomePage.jsx',
    'src/pages/TermsPage.jsx',
    'src/pages/HowItWorksPage.jsx',
    'src/pages/PrivacyPage.jsx'
  ]) {
    const source = readSrc(file);
    assert.equal(
      source.includes('As an Amazon Associate I earn from qualifying purchases.')
        || source.includes('AMAZON_ASSOCIATE_DISCLOSURE')
        || source.includes('AffiliateDisclosure'),
      true,
      `${file} is missing the Amazon disclosure`
    );
  }

  assert.match(readSrc('src/pages/TermsPage.jsx'), /As an Amazon Associate I earn from qualifying purchases\./);
  assert.match(readSrc('src/pages/HowItWorksPage.jsx'), /As an Amazon Associate I earn from qualifying purchases\./);
  assert.match(readSrc('src/pages/PrivacyPage.jsx'), /As an Amazon Associate I earn from qualifying purchases\./);
});

test('featured Amazon brand and category links are direct tagged amazon.com URLs', () => {
  const tag = 'dealsluxy-20';
  assert.equal(AMAZON_FEATURED_BRANDS.map((brand) => brand.name).join(','), 'Invicta,Michael Kors,Coach,Ray-Ban,Fossil,Seiko,Tissot');
  assert.equal(AMAZON_FEATURED_CATEGORIES.map((category) => category.name).join(','), 'Luxury Watches,Designer Sunglasses,Fine Jewelry,Designer Handbags');

  for (const brand of AMAZON_FEATURED_BRANDS) {
    const href = amazonBrandDealsUrl(brand.name, tag);
    assert.equal(isDirectAmazonAssociateUrl(href, tag), true);
    assert.equal(new URL(href).hostname, 'www.amazon.com');
    assert.equal(href.includes('/api/track/'), false);
  }

  for (const category of AMAZON_FEATURED_CATEGORIES) {
    const href = amazonCategoryDealsUrl(category.slug, tag);
    assert.equal(isDirectAmazonAssociateUrl(href, tag), true);
  }

  const deals = amazonTodaysDealsUrl(tag);
  assert.equal(isDirectAmazonAssociateUrl(deals, tag), true);
  assert.equal(amazonBrandCtaLabel('Michael Kors'), 'Check Live Michael Kors Deals on Amazon');
  assert.equal(amazonCategoryCtaLabel('Luxury Watches'), 'Check Live Luxury Watches Deals on Amazon');
  assert.equal(AMAZON_LINK_REL, 'sponsored noopener noreferrer');
});

test('Amazon UI uses sponsored outbound attributes and no static prices', () => {
  const outbound = readSrc('src/components/AmazonOutboundLink.jsx');
  assert.match(outbound, /target="_blank"/);
  assert.match(outbound, /AMAZON_LINK_REL/);
  assert.match(outbound, /isDirectAmazonAssociateUrl/);

  const strip = readSrc('src/components/AmazonLiveDealsStrip.jsx');
  assert.match(strip, /Compare live luxury deals on Amazon/);
  assert.match(strip, /AMAZON_STRIP_CHIPS/);
  assert.match(strip, /AMAZON_ASSOCIATE_DISCLOSURE/);
  assert.equal(/\$\d/.test(strip), false);

  const compare = readSrc('src/components/AmazonComparePriceCta.jsx');
  assert.match(compare, /Compare price on Amazon/);
  assert.match(compare, /useAmazonAssociateTag/);
  assert.match(compare, /isAmazonSourcedDeal/);
  assert.match(compare, /amazonCompareSearchUrl/);
  assert.equal(/\$\d/.test(compare), false);
  assert.equal(compare.includes('dealsluxy-20'), false);

  const cta = readSrc('src/components/AmazonDealCta.jsx');
  assert.match(cta, /Shop live deals on Amazon/);
  assert.match(cta, /Check live price on Amazon/);
  assert.equal(/\$\d/.test(cta), false);

  assert.match(readSrc('src/pages/BrandPage.jsx'), /AmazonDealCta/);
  assert.match(readSrc('src/pages/CategoryPage.jsx'), /AmazonDealCta/);
  assert.match(readSrc('src/pages/HomePage.jsx'), /AmazonLiveDealsStrip/);
  assert.match(readSrc('src/components/DealPreview.jsx'), /AmazonComparePriceCta/);
  assert.match(readSrc('src/pages/DealLandingPage.jsx'), /AmazonComparePriceCta/);
  assert.match(readSrc('src/components/DealQueryModal.jsx'), /DealPreviewTrackCta deal=\{deal\}/);
  assert.equal(readSrc('src/components/DealCard.jsx').includes('amazon.com'), false);

  const home = readSrc('src/pages/HomePage.jsx');
  const stripIndex = home.indexOf('<AmazonLiveDealsStrip');
  const gridIndex = home.indexOf('deals.map((deal, index)');
  assert.equal(stripIndex > -1 && gridIndex > -1 && stripIndex < gridIndex, true);
});

test('compare query builder and homepage chips produce direct tagged Amazon searches', () => {
  const tag = 'dealsluxy-20';
  assert.equal(
    buildAmazonCompareQuery({
      brand: 'Invicta',
      title: '[BNIB] Invicta Pro Diver 43123 Stainless Steel Watch 100% AUTHENTIC W/ BOX'
    }),
    'Invicta Pro Diver 43123 Stainless Steel Watch'
  );
  const href = amazonCompareSearchUrl({
    brand: 'Seiko',
    title: 'Seiko 5 Sports SRPD55K1 Automatic Watch BNWT',
    source: 'ebay'
  }, tag);
  assert.equal(isDirectAmazonAssociateUrl(href, tag), true);
  assert.equal(new URL(href).searchParams.get('k'), 'Seiko 5 Sports SRPD55K1 Automatic Watch');
  assert.equal(isAmazonSourcedDeal({ source: 'cj', seller_name: 'Ashford' }), false);

  assert.deepEqual(
    AMAZON_STRIP_CHIPS.map((chip) => chip.label),
    ['Watches', 'Sunglasses', 'Handbags', 'Jewelry', 'Invicta', 'Ray-Ban', 'Michael Kors', 'Coach', 'Fossil', 'Seiko', 'Citizen']
  );
  for (const chip of AMAZON_STRIP_CHIPS) {
    const chipHref = amazonSearchUrl(chip.query, tag);
    assert.equal(isDirectAmazonAssociateUrl(chipHref, tag), true);
    assert.equal(chipHref.includes('/api/track/'), false);
  }
});
