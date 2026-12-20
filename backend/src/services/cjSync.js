import { prepare, saveDatabase, getDb } from '../config/database.js';
import { applyCatalogCuration, brandsForSetting } from './dealCuration.js';
import cjService, { OFFSET_SETTING } from './cjService.js';

function luxuryBrands() {
  const brandRow = prepare('SELECT value FROM settings WHERE key = ?').get('luxury_brands');
  return brandsForSetting(brandRow);
}

function readOffset() {
  const row = prepare('SELECT value FROM settings WHERE key = ?').get(OFFSET_SETTING);
  const value = Number(row?.value);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function writeOffset(offset) {
  prepare(
    'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP'
  ).run(OFFSET_SETTING, String(Math.max(0, Number(offset) || 0)));
}

function categoryIdFor(name, ebayCategoryId) {
  if (!name) return null;
  const existing = prepare('SELECT id FROM categories WHERE name = ? OR ebay_category_id = ?').get(name, ebayCategoryId || '');
  if (existing) return existing.id;
  const result = prepare('INSERT INTO categories (name, ebay_category_id) VALUES (?, ?)').run(name, ebayCategoryId || '');
  return result.lastInsertRowid;
}

export function isCjProviderEnabled(prepareFn = prepare) {
  try {
    const row = prepareFn('SELECT enabled FROM providers WHERE id = ?').get('cj');
    return !row || Number(row.enabled) === 1;
  } catch {
    return true;
  }
}

export function shouldSkipAutomaticCjSync({ configured, providerEnabled }) {
  if (!configured) return { skip: true, reason: 'CJ_API_TOKEN not set' };
  if (!providerEnabled) return { skip: true, reason: 'CJ provider disabled' };
  return { skip: false, reason: null };
}

function skippedResult(reason) {
  return {
    success: true,
    skipped: true,
    reason,
    itemsFound: 0,
    itemsAdded: 0,
    itemsUpdated: 0,
    itemsRemoved: 0
  };
}

export function deactivateUnavailableCjDeals(sourceIds, prepareFn = prepare) {
  let removed = 0;
  for (const sourceItemId of sourceIds || []) {
    const id = String(sourceItemId || '').trim();
    if (!id) continue;
    const existing = prepareFn(
      'SELECT id, is_active FROM deals WHERE ebay_item_id = ? OR source_item_id = ?'
    ).get(id, id);
    if (!existing || !Number(existing.is_active)) continue;
    prepareFn('UPDATE deals SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(existing.id);
    removed++;
  }
  return removed;
}

/**
 * Import CJ / Ashford products. Safe no-op when CJ_API_TOKEN is unset.
 * Automatic (scheduled/startup) runs also skip when the CJ provider is disabled.
 */
export async function syncCjCatalog({ automatic = false } = {}) {
  if (!cjService.isConfigured()) {
    console.log('CJ sync skipped (CJ_API_TOKEN not set)');
    return skippedResult('CJ_API_TOKEN not set');
  }

  if (automatic && !isCjProviderEnabled()) {
    console.log('CJ sync skipped (provider disabled in admin settings)');
    return skippedResult('CJ provider disabled');
  }

  const brands = luxuryBrands();
  const startOffset = readOffset();
  console.log(`CJ sync starting at offset ${startOffset} for partners ${cjService.status().partnerIds.join(', ')}`);

  const fetched = await cjService.fetchCuratedProducts({ brands, startOffset });
  writeOffset(fetched.nextOffset);

  let itemsAdded = 0;
  let itemsUpdated = 0;
  let itemsRemoved = deactivateUnavailableCjDeals(fetched.unavailableIds || []);
  const newDealIds = [];

  for (const item of fetched.items) {
    const dbCategoryId = categoryIdFor(item.categoryName, item.categoryId);
    const merchantName = String(item.sellerName || item.merchantName || 'Ashford').trim() || 'Ashford';
    const displayMerchant = merchantName.toLowerCase() === 'ashford' ? 'Ashford' : merchantName;
    const brand = String(item.brand || '').trim();
    const existingDeal = prepare('SELECT id, current_price, discount_percent FROM deals WHERE ebay_item_id = ? OR source_item_id = ?').get(
      item.sourceItemId,
      item.sourceItemId
    );
    if (existingDeal) {
      prepare(
        'UPDATE deals SET title = ?, image_url = ?, original_price = ?, current_price = ?, discount_percent = ?, has_real_discount = ?, currency = ?, condition = ?, ebay_url = ?, category_id = ?, source = ?, seller_name = ?, brand = ?, is_active = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
      ).run(
        item.title,
        item.imageUrl,
        item.originalPrice,
        item.currentPrice,
        item.discountPercent,
        item.hasRealDiscount ? 1 : 0,
        item.currency,
        item.condition || 'New',
        item.affiliateUrl,
        dbCategoryId,
        'cj',
        displayMerchant,
        brand,
        existingDeal.id
      );
      if (existingDeal.current_price !== item.currentPrice || existingDeal.discount_percent !== item.discountPercent) {
        itemsUpdated++;
      }
    } else {
      const insertResult = prepare(
        'INSERT INTO deals (ebay_item_id, source_item_id, source, title, description, image_url, original_price, current_price, discount_percent, has_real_discount, currency, condition, ebay_url, category_id, seller_name, brand) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        item.sourceItemId,
        item.sourceItemId,
        'cj',
        item.title,
        item.description || '',
        item.imageUrl,
        item.originalPrice,
        item.currentPrice,
        item.discountPercent,
        item.hasRealDiscount ? 1 : 0,
        item.currency,
        item.condition || 'New',
        item.affiliateUrl,
        dbCategoryId,
        displayMerchant,
        brand
      );
      itemsAdded++;
      if (insertResult.lastInsertRowid) newDealIds.push(Number(insertResult.lastInsertRowid));
    }
  }

  try {
    const catalogRows = prepare(
      'SELECT id, title, brand, condition, image_url, is_active, discount_percent, original_price, current_price, has_real_discount, created_at, source, seller_name, seller_rating, seller_feedback_score, seller_top_rated FROM deals'
    ).all();
    applyCatalogCuration(getDb(), catalogRows, brands);
  } catch (err) {
    console.warn('CJ curation:', err.message || err);
  }

  saveDatabase();
  console.log(
    `CJ sync finished: fetched ${fetched.fetched} API rows, kept ${fetched.items.length}, added ${itemsAdded}, updated ${itemsUpdated}, removed ${itemsRemoved}, next offset ${fetched.nextOffset}`
  );

  return {
    success: true,
    skipped: false,
    itemsFound: fetched.items.length,
    apiRows: fetched.fetched,
    totalCount: fetched.totalCount,
    itemsAdded,
    itemsUpdated,
    itemsRemoved,
    newDealIds,
    nextOffset: fetched.nextOffset
  };
}

export function backfillCjIfEmpty() {
  const decision = shouldSkipAutomaticCjSync({
    configured: cjService.isConfigured(),
    providerEnabled: isCjProviderEnabled()
  });
  if (decision.skip) {
    console.log(`CJ startup import skipped (${decision.reason})`);
    return false;
  }
  let active = 0;
  try {
    active = Number(prepare(`SELECT COUNT(*) as c FROM deals WHERE is_active = 1 AND lower(COALESCE(source, '')) = 'cj'`).get()?.c || 0);
  } catch (err) {
    console.warn('CJ startup count failed:', err.message);
    return false;
  }
  if (active > 0) {
    console.log(`CJ startup import skipped (${active} active CJ deals).`);
    return false;
  }
  console.log('No active CJ deals. Background Ashford import starting.');
  setImmediate(() => {
    syncCjCatalog({ automatic: true }).catch((err) => {
      console.error('CJ startup import failed:', err.message);
    });
  });
  return true;
}
