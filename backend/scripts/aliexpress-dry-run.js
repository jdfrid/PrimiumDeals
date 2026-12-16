/**
 * One AliExpress product query. Exits 0 when credentials are missing so a deploy
 * without the secret does not fail. Prints titles and prices, never the secret.
 *
 *   node backend/scripts/aliexpress-dry-run.js "omega watch"
 */
import aliexpressService from '../src/services/aliexpressService.js';

const keyword = process.argv[2] || 'omega watch';

if (!aliexpressService.isConfigured()) {
  console.log('AliExpress is not configured. Set ALIEXPRESS_APP_KEY and ALIEXPRESS_APP_SECRET. Tracking id defaults to "default".');
  process.exit(0);
}

try {
  const items = await aliexpressService.searchProducts({
    keywords: keyword,
    minDiscount: 0,
    limit: 5
  });
  console.log(`AliExpress query "${keyword}" returned ${items.length} priced item(s). Tracking id: ${aliexpressService.trackingId}`);
  for (const item of items) {
    console.log(`- ${item.title.slice(0, 80)} | ${item.currency} ${item.currentPrice} | realDiscount=${item.hasRealDiscount} | ${item.affiliateUrl ? 'affiliate link' : 'no link'}`);
  }
} catch (err) {
  console.error('AliExpress query failed:', err.message);
  process.exit(1);
}
