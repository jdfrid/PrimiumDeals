const DEFAULT_MEASUREMENT_ID = 'G-07H9H3Q3M9';

/**
 * Server-side click_out. Sends only when GA4_API_SECRET is set.
 * The secret stays in the request URL and is never logged.
 */
export function sendGa4ClickOut(deal, env = process.env) {
  const secret = String(env?.GA4_API_SECRET || '').trim();
  if (!secret || !deal || deal.id == null) return Promise.resolve({ sent: false });
  const measurementId = String(env.GA4_MEASUREMENT_ID || DEFAULT_MEASUREMENT_ID).trim() || DEFAULT_MEASUREMENT_ID;
  const price = Number(deal.current_price);
  const params = {
    deal_id: String(deal.id),
    source: deal.source || 'ebay',
    brand: deal.brand || '',
    category: deal.category_name || deal.category || '',
    currency: deal.currency || 'USD',
    engagement_time_msec: 1
  };
  if (Number.isFinite(price)) params.value = price;
  const url = `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(measurementId)}&api_secret=${encodeURIComponent(secret)}`;
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: `server.${deal.id}`,
      events: [{ name: 'click_out', params }]
    })
  }).then(() => ({ sent: true })).catch(() => ({ sent: false }));
}
