import test from 'node:test';
import assert from 'node:assert/strict';
import { decideSnapshot, isListingPath } from '../../frontend/src/utils/seoSnapshotPolicy.js';

const idle = {
  loading: false,
  failed: false,
  clientCount: 0,
  snapshotDealCount: 0,
  userFiltered: false
};

test('snapshot stays hidden while deals are still loading', () => {
  assert.equal(decideSnapshot({ ...idle, loading: true, snapshotDealCount: 4 }), 'wait');
});

test('snapshot is removed once React has deals', () => {
  assert.equal(decideSnapshot({ ...idle, clientCount: 6, failed: true, snapshotDealCount: 4 }), 'dismiss');
});

test('a failed fetch reveals the snapshot when it listed deals', () => {
  assert.equal(decideSnapshot({ ...idle, failed: true, snapshotDealCount: 3 }), 'reveal');
});

test('an empty client result is not a not-found page when the snapshot listed deals', () => {
  assert.equal(decideSnapshot({ ...idle, clientCount: 0, snapshotDealCount: 5 }), 'reveal');
});

test('a genuine empty catalog stays on the React page', () => {
  assert.equal(decideSnapshot({ ...idle, snapshotDealCount: 0, failed: true }), 'dismiss');
  assert.equal(decideSnapshot({ ...idle, snapshotDealCount: 0 }), 'dismiss');
});

test('a homepage filter that returns nothing does not restore the unfiltered snapshot', () => {
  assert.equal(
    decideSnapshot({ ...idle, userFiltered: true, clientCount: 0, snapshotDealCount: 8 }),
    'dismiss'
  );
});

test('a failed filtered fetch still falls back to the snapshot', () => {
  assert.equal(
    decideSnapshot({ ...idle, userFiltered: true, failed: true, snapshotDealCount: 8 }),
    'reveal'
  );
});

test('listing paths keep the snapshot and other storefront paths do not', () => {
  for (const path of ['/', '/todays-deals', '/today', '/new', '/category/watches', '/category/sunglasses', '/brand/michael-kors', '/deal/12', '/deals/invicta', '/deals/watches-under-100', '/designer-sale', '/luxury-watches-sale', '/designer-bags-sale', '/gifts-under-100', '/best-watches-under-100', '/best-sunglasses-under-150', '/end-of-year-sale']) {
    assert.equal(isListingPath(path), true, path);
  }
  for (const path of ['/contact', '/privacy', '/terms', '/how-it-works', '/about', '/app', '/admin']) {
    assert.equal(isListingPath(path), false, path);
  }
});
