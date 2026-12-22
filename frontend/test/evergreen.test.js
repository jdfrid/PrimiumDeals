import test from 'node:test';
import assert from 'node:assert/strict';
import { evergreenBySlug, FEATURED_EVERGREEN_PAGES } from '../src/data/evergreen.js';
import { isListingPath } from '../src/utils/seoSnapshotPolicy.js';

test('featured evergreen pages resolve and listing paths include /deals slugs', () => {
  assert.equal(evergreenBySlug('ray-ban').path, '/deals/ray-ban');
  assert.equal(evergreenBySlug('watches-under-250').maxPrice, 250);
  assert.equal(evergreenBySlug('missing-slug'), null);
  assert.equal(FEATURED_EVERGREEN_PAGES.some((page) => page.slug === 'coach'), true);
  assert.equal(isListingPath('/deals/invicta'), true);
  assert.equal(isListingPath('/deals/not-a-collection'), true);
  assert.equal(isListingPath('/not-a-page'), false);
});
