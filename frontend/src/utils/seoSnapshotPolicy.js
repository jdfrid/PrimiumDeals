/**
 * Decide what to do with the server-rendered #seo-snapshot.
 * wait: request still running; leave the node hidden.
 * dismiss: React has deals, or the empty result is real.
 * reveal: show the snapshot instead of an empty or not-found page.
 */
export function decideSnapshot({
  loading = false,
  failed = false,
  clientCount = 0,
  snapshotDealCount = 0,
  userFiltered = false
} = {}) {
  if (loading) return 'wait';
  const count = Number(clientCount) || 0;
  const snapshotDeals = Number(snapshotDealCount) || 0;
  if (count > 0) return 'dismiss';
  if (userFiltered && !failed) return 'dismiss';
  if (snapshotDeals > 0 && (failed || count === 0)) return 'reveal';
  return 'dismiss';
}

const LISTING_PATH = /^\/(?:$|todays-deals\/?$|today\/?$|new\/?$|category\/[a-z0-9-]+\/?$|brand\/[a-z0-9-]+\/?$|deal\/\d+\/?$|deals\/[a-z0-9-]+\/?$|designer-sale\/?$|luxury-watches-sale\/?$|designer-bags-sale\/?$|gifts-under-100\/?$|best-watches-under-100\/?$|best-sunglasses-under-150\/?$|end-of-year-sale\/?$)/i;

export function isListingPath(pathname) {
  return LISTING_PATH.test(String(pathname || '/'));
}
