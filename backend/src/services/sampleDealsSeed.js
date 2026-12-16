import ebayService from './ebayService.js';
import { legacyEbayListingId } from '../utils/dealOutboundUrl.js';

/** Map Browse API category text onto our seeded categories row. */
function resolveCategoryId(prepare, ebayCategoryName) {
  const n = (ebayCategoryName || '').toLowerCase();
  const hints = [
    ['watch', 'Watches'],
    ['handbag', 'Handbags'],
    ['bag', 'Handbags'],
    ['purse', 'Handbags'],
    ['wallet', 'Handbags'],
    ['jewelry', 'Jewelry'],
    ['jewellery', 'Jewelry'],
    ['diamond', 'Jewelry'],
    ['necklace', 'Jewelry'],
    ['earring', 'Jewelry'],
    ['bracelet', 'Jewelry'],
    ['sunglass', 'Sunglasses'],
    ['eyewear', 'Sunglasses'],
    ['belt', 'Accessories'],
    ['scarf', 'Accessories'],
    ['tie', 'Accessories']
  ];
  for (const [hint, catName] of hints) {
    if (n.includes(hint)) {
      const row = prepare('SELECT id FROM categories WHERE name = ?').get(catName);
      if (row) return row.id;
    }
  }
  return null;
}

async function seedFromListingPool({ prepare, getDb, saveDatabase, maxRows }) {
  let listingPool = [];
  try {
    const poolPromise = ebayService.getListingCandidatesForSeed({ maxTotal: Math.min(maxRows, 560) });
    const timeoutMs = Number(process.env.SEED_LISTING_POOL_TIMEOUT_MS || 15000);
    listingPool = await Promise.race([
      poolPromise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(`getListingCandidatesForSeed exceeded ${timeoutMs}ms`)), timeoutMs)
      )
    ]);
  } catch (e) {
    console.warn('⚠️ eBay listing seed pool unavailable:', e.message || e);
  }

  const db = getDb();
  let added = 0;

  if (listingPool.length > 0) {
    const nTake = Math.min(listingPool.length, maxRows);

    for (let i = 0; i < nTake; i++) {
      const item = listingPool[i];
      const categoryId = resolveCategoryId(prepare, item.categoryName);
      const srcId = legacyEbayListingId(item.ebayItemId || '') || item.ebayItemId;
      db.run(
        `INSERT INTO deals (ebay_item_id, source_item_id, source, title, image_url, original_price, current_price,
          discount_percent, has_real_discount, currency, condition, ebay_url, category_id, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          item.ebayItemId,
          srcId,
          'ebay',
          (item.title || 'Listing').slice(0, 500),
          item.imageUrl || '',
          item.originalPrice,
          item.currentPrice,
          item.discountPercent,
          item.hasRealDiscount ? 1 : 0,
          item.currency || 'USD',
          item.condition || 'New',
          item.affiliateUrl,
          categoryId
        ]
      );
      added++;
    }

    saveDatabase();
    console.log(`✅ Seeded ${added} deals from live eBay listing URLs (${nTake} unique rows)`);
    return { added, mode: 'ebay_listings', searchFallback: false };
  }

  console.warn('⚠️ No live eBay listings available. Skipping synthetic demo deals so the catalog does not show invented discounts.');
  return { added: 0, mode: 'none', searchFallback: false };
}

function countEligiblePublicDeals(prepare) {
  const row = prepare(`SELECT COUNT(*) AS c FROM deals WHERE is_active = 1`).get();
  return Number(row?.c ?? row?.count ?? 0);
}

function countTotalDeals(prepare) {
  const row = prepare(`SELECT COUNT(*) AS c FROM deals`).get();
  return Number(row?.c ?? row?.count ?? 0);
}

/**
 * Empty databases can be filled from live eBay listings. Invented sample prices are not inserted.
 */
export async function bootstrapEmptyDatabaseWithSamples({ prepare, getDb, saveDatabase }) {
  if (countEligiblePublicDeals(prepare) > 0) {
    return { added: 0, skipped: true };
  }

  const total = countTotalDeals(prepare);
  if (total > 0) {
    console.warn(`⚠️ ${total} deal row(s) in DB but none are active. Not inserting synthetic discounts.`);
    return { added: 0, skipped: true, reason: 'no_active_deals' };
  }

  console.log('📦 Adding sample deals from live eBay listings...');
  return seedFromListingPool({ prepare, getDb, saveDatabase, maxRows: 1000 });
}

/** Admin: remove old sample-* rows and repopulate. */
export async function adminReseedSampleDeals({ prepare, getDb, saveDatabase, maxRows = 120 }) {
  prepare("DELETE FROM deals WHERE ebay_item_id LIKE 'sample-%'").run();
  return seedFromListingPool({ prepare, getDb, saveDatabase, maxRows });
}
