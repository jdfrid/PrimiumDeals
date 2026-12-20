import cron from 'node-cron';
import socialAutomation from './socialAutomation.js';
import { prepare, saveDatabase, getDb } from '../config/database.js';
import ebayService from './ebayService.js';
import banggoodService from './banggoodService.js';
import aliexpressService from './aliexpressService.js';
import { syncCjCatalog, backfillCjIfEmpty } from './cjSync.js';
import { clearFabricatedDiscounts } from './dealPricing.js';
import { applyCatalogCuration, aliexpressRejectionReason, brandsForSetting, titleMatchesBrand, ebayRejectionReason, listingRejectionReason, upgradeEbayImageUrl } from './dealCuration.js';
import {
  aliExpressCursorKey,
  aliExpressQueriesForRule,
  aliExpressQueryPriceBounds,
  dealActionForRule,
  GLOBAL_MAX_DISCOUNT,
  ruleSources,
  RULES_IMPORT_SETTING,
  RULES_IMPORT_VERSION,
  STALE_DEAL_SQL,
  SUNGLASSES_PER_BRAND_CAP
} from './queryRules.js';
import { brandFromTitle } from './catalogDiversity.js';
import { RuleRunQueue } from './ruleRunQueue.js';

/** Comma-separated keywords; falls back when empty so Run never silently skips eBay. */
function parseRuleKeywords(raw) {
  const parsed = String(raw || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : ['luxury watch'];
}

class Scheduler {
  constructor() {
    this.jobs = new Map();
    this.runQueue = new RuleRunQueue();
  }

  init() {
    console.log('🕐 Initializing scheduler...');
    const rules = prepare('SELECT * FROM query_rules WHERE is_active = 1').all();
    for (const rule of rules) this.scheduleRule(rule);

    // Cleanup old deals daily at 2 AM
    cron.schedule('0 2 * * *', () => this.cleanupOldDeals());

    // CJ / Ashford catalog sync daily at 4 AM. No-ops when CJ_API_TOKEN is unset.
    cron.schedule('0 4 * * *', async () => {
      console.log('CJ scheduled catalog sync...');
      try {
        await syncCjCatalog({ automatic: true });
      } catch (err) {
        console.error('CJ scheduled sync error:', err.message);
      }
    });

    // Social media automation - every 4 hours
    cron.schedule('0 */4 * * *', async () => {
      console.log('📱 Running social media automation...');
      try {
        await socialAutomation.runAutomatedPosts(3);
      } catch (err) {
        console.error('Social automation error:', err.message);
      }
    });

    // Daily Telegram digest at 15:00 UTC (17:00 Israel winter time)
    cron.schedule('0 15 * * *', async () => {
      console.log('📱 Running Telegram daily digest...');
      try {
        await socialAutomation.postDailyDigest();
      } catch (err) {
        console.error('Telegram daily digest error:', err.message);
      }
    });

    // Generate banners for new deals - every 2 hours
    cron.schedule('0 */2 * * *', async () => {
      console.log('🎨 Auto-generating banners...');
      try {
        const bannerService = (await import('./bannerService.js')).default;
        await bannerService.generateBannersForNewDeals(10);
      } catch (err) {
        console.error('Banner generation error:', err.message);
      }
    });

    console.log(`✅ Scheduled ${rules.length} query rules + social media + banner generation + CJ catalog sync`);
  }

  scheduleRule(rule) {
    if (this.jobs.has(rule.id)) this.jobs.get(rule.id).stop();
    try {
      const job = cron.schedule(rule.schedule_cron || '0 0 * * *', async () => await this.executeRule(rule.id));
      this.jobs.set(rule.id, job);
      console.log(`📅 Scheduled rule "${rule.name}" with cron: ${rule.schedule_cron}`);
    } catch (error) {
      console.error(`Failed to schedule rule ${rule.id}:`, error);
    }
  }

  /**
   * When AliExpress is configured and the catalog has no active AliExpress rows,
   * import once in the background. Later restarts leave the nightly cron in charge.
   */
  backfillAliExpressIfEmpty() {
    let aeActive = 0;
    let ebayActive = 0;
    try {
      aeActive = Number(
        prepare(`SELECT COUNT(*) as c FROM deals WHERE is_active = 1 AND lower(COALESCE(source, 'ebay')) = 'aliexpress'`).get()?.c || 0
      );
      ebayActive = Number(
        prepare(`SELECT COUNT(*) as c FROM deals WHERE is_active = 1 AND lower(COALESCE(source, 'ebay')) = 'ebay'`).get()?.c || 0
      );
    } catch (err) {
      console.warn('Startup import count failed:', err.message);
      return;
    }

    const aeReady = aliexpressService.isConfigured();
    const ebayReady = ebayService.isConfigured();
    const needEbay = ebayReady && ebayActive === 0;
    const needAe = aeReady && aeActive === 0;
    if (!aeReady) console.log('🌏 AliExpress startup import skipped (credentials not set)');
    if (!needEbay && !needAe) {
      console.log(`Startup import skipped (${ebayActive} active eBay, ${aeActive} active AliExpress).`);
      return;
    }

    let rule = prepare('SELECT id, name FROM query_rules WHERE is_active = 1 ORDER BY id LIMIT 1').get();
    if (!rule) {
      console.warn('No active query rule. Skipping startup import.');
      return;
    }
    // When only AliExpress is missing, use the dedicated AliExpress rule instead of
    // the first rule, whose keywords are Swiss luxury watches (mostly straps on AliExpress).
    if (!needEbay && needAe) {
      const aeRule = prepare(
        "SELECT id, name FROM query_rules WHERE is_active = 1 AND lower(COALESCE(sources, 'both')) = 'aliexpress' ORDER BY id LIMIT 1"
      ).get();
      if (aeRule) rule = aeRule;
    }

    // A safety pass can deactivate every stored eBay row. Refill from Browse in the
    // background so the catalog is not empty until the nightly run. AliExpress stays
    // a one-time import and is skipped once any active AliExpress deal exists.
    if (needEbay) {
      console.log(`No active eBay deals. Background import via "${rule.name}".`);
      setImmediate(() => {
        this.executeRule(rule.id).catch((err) => {
          console.error('Startup import failed:', err.message);
        });
      });
      return;
    }

    console.log(`🌏 No active AliExpress deals. Background import via "${rule.name}".`);
    setImmediate(() => {
      this.executeRule(rule.id, { onlyAliExpress: true }).catch((err) => {
        console.error('🌏 AliExpress startup import failed:', err.message);
      });
    });
  }

  executeRule(ruleId, options = {}) {
    return this.runQueue.enqueue(ruleId, () => this.executeRuleBody(ruleId, options)).then((result) => {
      if (result?.skipped) {
        console.log(`⏳ Rule ${ruleId} is already queued or running. Skipping the overlap.`);
        return {
          success: false,
          skipped: true,
          itemsFound: 0,
          itemsAdded: 0,
          itemsUpdated: 0,
          itemsRemoved: 0,
          error: 'Rule is already running'
        };
      }
      return result;
    });
  }

  async executeRuleBody(ruleId, options = {}) {
    const onlyAliExpress = options.onlyAliExpress === true;
    const rule = prepare('SELECT * FROM query_rules WHERE id = ?').get(ruleId);
    if (!rule) return { success: false, itemsFound: 0, itemsAdded: 0, itemsUpdated: 0, itemsRemoved: 0, error: 'Rule not found' };

    console.log(`🔍 Executing rule: ${rule.name}`);
    let itemsFound = 0,
      itemsAdded = 0,
      itemsUpdated = 0,
      itemsRemoved = 0,
      errorMessage = null;
    const searchErrors = [];
    const newDealIds = [];
    const updatedDealIds = [];
    const brandRow = prepare('SELECT value FROM settings WHERE key = ?').get('luxury_brands');
    const luxuryBrands = brandsForSetting(brandRow);
    const ruleMinDiscount = rule.min_discount ?? 10;
    const ruleMinPrice = rule.min_price ?? 0;
    const ruleMaxPrice = rule.max_price ?? 10000;
    const ruleMaxDiscount = rule.max_discount == null || rule.max_discount === ''
      ? null
      : Math.min(GLOBAL_MAX_DISCOUNT, Number(rule.max_discount));
    const sources = ruleSources(rule);
    const wantEbay = !onlyAliExpress && sources.ebay;
    const wantAliExpress = sources.aliexpress;

    try {
      const keywords = parseRuleKeywords(rule.keywords);
      if (!String(rule.keywords || '').trim()) {
        console.warn(`⚠️ Rule "${rule.name}" has no keywords — using default: "${keywords[0]}"`);
      }
      const allItems = [];
      const seenIds = new Set();

      // Check which providers are enabled
      const ebayEnabled = wantEbay && ebayService.isConfigured();
      const banggoodProvider = prepare('SELECT enabled FROM providers WHERE id = ?').get('banggood');
      const banggoodEnabled = wantEbay && banggoodProvider?.enabled && process.env.BANGGOOD_APP_KEY;
      const aliexpressProvider = prepare('SELECT enabled FROM providers WHERE id = ?').get('aliexpress');
      const aliexpressAllowed = !aliexpressProvider || Number(aliexpressProvider.enabled) === 1;
      const aliexpressEnabled = wantAliExpress && aliexpressService.isConfigured() && aliexpressAllowed;

      // === EBAY SEARCH ===
      if (ebayEnabled) {
        console.log(`\n${'🔍'.repeat(25)}`);
        console.log(`🔍 EBAY SEARCH - ${keywords.length} keywords to search`);
        console.log(`📋 Keywords list: ${keywords.slice(0, 10).join(', ')}${keywords.length > 10 ? '...' : ''}`);

        // Parse category IDs from rule
        const categoryIds = rule.ebay_category_ids ? rule.ebay_category_ids.split(',').map((c) => c.trim()).filter((c) => c) : [];
        console.log(`📂 Category IDs: ${categoryIds.length > 0 ? categoryIds.join(', ') : 'ALL CATEGORIES'}`);
        console.log(`💰 Price filter: $${rule.min_price || 0} - $${rule.max_price || 10000}`);
        console.log(`📉 Min discount: ${rule.min_discount || 10}%`);
        console.log(`${'🔍'.repeat(25)}\n`);

        let keywordIndex = 0;
        for (const keyword of keywords) {
          keywordIndex++;
          try {
            console.log(`\n[${keywordIndex}/${keywords.length}] 🔎 Searching: "${keyword}"`);
            const items = await ebayService.searchItems({
              keywords: keyword,
              categoryIds: categoryIds,
              minPrice: ruleMinPrice,
              maxPrice: ruleMaxPrice,
              minDiscount: ruleMinDiscount,
              sort: rule.ebay_sort || '',
              limit: 100
            });

            for (const item of items) {
              const uniqueKey = `ebay_${item.ebayItemId}`;
              if (!seenIds.has(uniqueKey)) {
                seenIds.add(uniqueKey);
                allItems.push({ ...item, source: 'ebay' });
              }
            }
            console.log(`  ✓ eBay: ${items.length} items for "${keyword}"`);

            await new Promise((resolve) => setTimeout(resolve, 500));
          } catch (err) {
            console.error(`  ✗ eBay error "${keyword}":`, err.message);
            searchErrors.push(`"${keyword}": ${err.message}`);
          }
        }
      }

      // === BANGGOOD SEARCH ===
      if (banggoodEnabled) {
        console.log(`🛒 Searching Banggood for ${keywords.length} keywords...`);

        for (const keyword of keywords) {
          try {
            console.log(`  → Banggood: "${keyword}"`);
            const items = await banggoodService.searchProducts({
              keywords: keyword,
              minPrice: ruleMinPrice,
              maxPrice: ruleMaxPrice,
              minDiscount: ruleMinDiscount,
              limit: 50
            });

            for (const item of items) {
              const uniqueKey = `banggood_${item.sourceItemId}`;
              if (!seenIds.has(uniqueKey)) {
                seenIds.add(uniqueKey);
                allItems.push(item);
              }
            }
            console.log(`  ✓ Banggood: ${items.length} items for "${keyword}"`);

            await new Promise((resolve) => setTimeout(resolve, 500));
          } catch (err) {
            console.error(`  ✗ Banggood error "${keyword}":`, err.message);
          }
        }
      }

      if (aliexpressEnabled) {
        const cursorRow = prepare('SELECT value FROM settings WHERE key = ?').get(aliExpressCursorKey(rule.id));
        const planned = aliExpressQueriesForRule(rule, cursorRow?.value || 0, luxuryBrands);
        const aliKeywords = planned.queries.length > 0 ? planned.queries : keywords;
        console.log(`🌏 AliExpress search for ${aliKeywords.length} keyword(s), tracking id ${aliexpressService.trackingId}${planned.rotated ? ' (rotating)' : ''}`);
        console.log(`🌏 AliExpress keywords: ${aliKeywords.slice(0, 8).join(' | ')}${aliKeywords.length > 8 ? ' | ...' : ''}`);
        const aliFetchStats = { apiRows: 0, unpricedOrLowDiscount: 0, shops: new Map() };
        for (const keyword of aliKeywords) {
          try {
            const priceBounds = aliExpressQueryPriceBounds(keyword, ruleMinPrice, ruleMaxPrice);
            const items = await aliexpressService.searchProducts({
              stats: aliFetchStats,
              keywords: keyword,
              minPrice: priceBounds.minPrice,
              maxPrice: priceBounds.maxPrice,
              minDiscount: ruleMinDiscount,
              categoryIds: rule.aliexpress_category_ids || '',
              sort: rule.aliexpress_sort || ''
            });
            for (const item of items) {
              const uniqueKey = `aliexpress_${item.sourceItemId}`;
              if (!seenIds.has(uniqueKey)) {
                seenIds.add(uniqueKey);
                allItems.push(item);
              }
            }
            console.log(`  ✓ AliExpress: ${items.length} items for "${keyword}"`);
            await new Promise((resolve) => setTimeout(resolve, 400));
          } catch (err) {
            console.error(`  ✗ AliExpress error "${keyword}":`, err.message);
            searchErrors.push(`AliExpress "${keyword}": ${err.message}`);
          }
        }
        const shopList = [...aliFetchStats.shops.entries()].sort((a, b) => b[1] - a[1]);
        console.log(`🌏 AliExpress API rows ${aliFetchStats.apiRows}, unpriced or below rule min discount ${aliFetchStats.unpricedOrLowDiscount}, distinct shops ${shopList.length}`);
        for (let i = 0; i < shopList.length; i += 40) {
          console.log(`🌏 AliExpress shops ${i + 1}-${Math.min(i + 40, shopList.length)}: ${shopList.slice(i, i + 40).map(([shop, n]) => `${shop} x${n}`).join(' | ')}`);
        }
        const brandShops = shopList.filter(([shop]) => titleMatchesBrand(shop, luxuryBrands));
        console.log(`🌏 AliExpress shops named after an allow-listed brand: ${brandShops.length ? brandShops.map(([shop, n]) => `${shop} x${n}`).join(' | ') : 'none'}`);
        if (planned.rotated) {
          prepare(
            'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP'
          ).run(aliExpressCursorKey(rule.id), String(planned.nextCursor));
        }
      } else if (wantAliExpress && !aliexpressService.isConfigured()) {
        console.log('🌏 AliExpress skipped (ALIEXPRESS_APP_KEY / ALIEXPRESS_APP_SECRET not set)');
      } else if (wantAliExpress && !aliexpressAllowed) {
        console.log('🌏 AliExpress skipped (provider disabled)');
      }

      if (!ebayEnabled && !banggoodEnabled && !aliexpressEnabled) {
        throw new Error('No product sources configured. Set eBay or AliExpress API credentials.');
      }

      console.log(`📦 Total unique items from all sources: ${allItems.length}`);
      itemsFound = allItems.length;
      const sourceStats = {};
      const statsFor = (source) => {
        if (!sourceStats[source]) {
          sourceStats[source] = { fetched: 0, saved: 0, brand: 0, junk: 0, homage: 0, reference: 0, condition: 0, seller: 0, discount: 0, price: 0, minDiscount: 0, maxDiscount: 0, brandCap: 0 };
        }
        return sourceStats[source];
      };
      for (const item of allItems) statsFor(item.source || 'ebay').fetched++;
      const aliSamples = { junk: [], homage: [], reference: [], brand: [], seller: [], condition: [], discount: [] };
      const sunglassesSavedByBrand = new Map();

      if (!errorMessage && itemsFound === 0 && searchErrors.length > 0) {
        errorMessage = searchErrors.slice(0, 2).join('; ');
      }

      // Process items from all sources
      for (const item of allItems) {
        const source = item.source || 'ebay';
        const itemId = source === 'ebay' ? item.ebayItemId : item.sourceItemId;
        const stats = statsFor(source);
        try {
          if (!itemId) {
            console.warn('Skipping item without id:', item.title?.slice(0, 60));
            continue;
          }
          if (source === 'ebay') item.imageUrl = upgradeEbayImageUrl(item.imageUrl);
          const itemUrl =
            source === 'ebay'
              ? ebayService.getAffiliateUrl(item.ebayItemId, item.ebayUrl)
              : source === 'aliexpress'
                ? (item.affiliateUrl || item.ebayUrl)
                : banggoodService.getAffiliateUrl(item.productUrl);

          let dbCategoryId = null;
          if (item.categoryName) {
            const existingCat = prepare('SELECT id FROM categories WHERE name = ? OR ebay_category_id = ?').get(item.categoryName, item.categoryId);
            if (existingCat) dbCategoryId = existingCat.id;
            else {
              const result = prepare('INSERT INTO categories (name, ebay_category_id) VALUES (?, ?)').run(item.categoryName, item.categoryId || '');
              dbCategoryId = result.lastInsertRowid;
            }
          }

          // Check for existing deal (using ebay_item_id field for both sources for backward compatibility)
          const existingDeal = prepare('SELECT id, current_price, discount_percent FROM deals WHERE ebay_item_id = ? OR source_item_id = ?').get(itemId, itemId);

          const rejection = source === 'aliexpress'
            ? aliexpressRejectionReason({
                title: item.title,
                condition: item.condition,
                brands: luxuryBrands,
                shopName: item.sellerName,
                official: item.official,
                discountPercent: item.discountPercent,
                originalPrice: item.originalPrice,
                currentPrice: item.currentPrice
              })
            : source === 'ebay'
              ? ebayRejectionReason({
                  title: item.title,
                  condition: item.condition,
                  brands: luxuryBrands,
                  discountPercent: item.discountPercent,
                  originalPrice: item.originalPrice,
                  currentPrice: item.currentPrice,
                  seller: {
                    feedbackPercent: item.sellerFeedbackPercent,
                    feedbackScore: item.sellerFeedbackScore,
                    topRated: item.topRated
                  }
                })
              : listingRejectionReason({
                  title: item.title,
                  condition: item.condition,
                  brands: luxuryBrands,
                  discountPercent: item.discountPercent,
                  originalPrice: item.originalPrice,
                  currentPrice: item.currentPrice
                });
          const belowMinDiscount = item.discountPercent < ruleMinDiscount;
          const outsidePrice = item.currentPrice < ruleMinPrice || item.currentPrice > ruleMaxPrice;
          const aboveRuleMax = ruleMaxDiscount != null && Number.isFinite(ruleMaxDiscount) && item.discountPercent > ruleMaxDiscount && !rejection;
          const action = dealActionForRule({
            rejection,
            outsidePrice: !rejection && outsidePrice,
            belowMinDiscount: !rejection && !outsidePrice && belowMinDiscount,
            aboveRuleMax
          });
          if (action === 'deactivate') {
            if (stats[rejection] != null) stats[rejection]++;
            else stats.junk++;
            if (source === 'aliexpress' && aliSamples[rejection] && aliSamples[rejection].length < 5) {
              const title = String(item.title || '').replace(/\s+/g, ' ').slice(0, 140);
              const shop = String(item.sellerName || '').replace(/\s+/g, ' ').slice(0, 80);
              aliSamples[rejection].push({ title, shop });
            }
            if (existingDeal) {
              prepare('UPDATE deals SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(existingDeal.id);
              itemsRemoved++;
            }
            continue;
          }
          if (action === 'refresh') {
            if (outsidePrice) stats.price++;
            else if (belowMinDiscount) stats.minDiscount++;
            else stats.maxDiscount++;
            if (existingDeal) {
              prepare('UPDATE deals SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(existingDeal.id);
            }
            continue;
          }

          if (rule.name === 'Sunglasses') {
            const brandKey = brandFromTitle(item.title, luxuryBrands) || '';
            const savedForBrand = sunglassesSavedByBrand.get(brandKey) || 0;
            if (brandKey && savedForBrand >= SUNGLASSES_PER_BRAND_CAP) {
              stats.brandCap++;
              if (existingDeal) {
                prepare('UPDATE deals SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(existingDeal.id);
              }
              continue;
            }
            if (brandKey) sunglassesSavedByBrand.set(brandKey, savedForBrand + 1);
          }

          stats.saved++;
          if (existingDeal) {
            prepare(
              'UPDATE deals SET title = ?, image_url = ?, original_price = ?, current_price = ?, discount_percent = ?, has_real_discount = ?, currency = ?, condition = ?, ebay_url = ?, category_id = ?, source = ?, is_active = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
            ).run(item.title, item.imageUrl, item.originalPrice, item.currentPrice, item.discountPercent, item.hasRealDiscount ? 1 : 0, item.currency, item.condition || 'New', itemUrl, dbCategoryId, source, existingDeal.id);

            if (existingDeal.current_price !== item.currentPrice || existingDeal.discount_percent !== item.discountPercent) {
              itemsUpdated++;
            }
            updatedDealIds.push(Number(existingDeal.id));
          } else {
            const duplicateCheck = prepare('SELECT id FROM deals WHERE source_item_id = ?').get(itemId);
            if (duplicateCheck) {
              prepare(
                'UPDATE deals SET title = ?, image_url = ?, original_price = ?, current_price = ?, discount_percent = ?, has_real_discount = ?, currency = ?, condition = ?, ebay_url = ?, category_id = ?, source = ?, is_active = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
              ).run(item.title, item.imageUrl, item.originalPrice, item.currentPrice, item.discountPercent, item.hasRealDiscount ? 1 : 0, item.currency, item.condition || 'New', itemUrl, dbCategoryId, source, duplicateCheck.id);
              updatedDealIds.push(Number(duplicateCheck.id));
            } else {
              const insertResult = prepare(
                'INSERT INTO deals (ebay_item_id, source_item_id, source, title, image_url, original_price, current_price, discount_percent, has_real_discount, currency, condition, ebay_url, category_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
              ).run(itemId, itemId, source, item.title, item.imageUrl, item.originalPrice, item.currentPrice, item.discountPercent, item.hasRealDiscount ? 1 : 0, item.currency, item.condition || 'New', itemUrl, dbCategoryId);
              itemsAdded++;
              if (insertResult.lastInsertRowid) {
                newDealIds.push(Number(insertResult.lastInsertRowid));
              }
            }
          }
          if (source === 'aliexpress' || source === 'ebay') {
            prepare(
              'UPDATE deals SET seller_name = ?, seller_rating = ?, seller_feedback_score = ?, seller_top_rated = ? WHERE source_item_id = ?'
            ).run(
              item.sellerName || null,
              item.sellerFeedbackPercent ?? null,
              item.sellerFeedbackScore ?? null,
              item.topRated ? 1 : 0,
              itemId
            );
          }
        } catch (err) {
          console.error('Error saving deal:', err.message, itemId || item.title?.slice(0, 40));
        }
      }

      for (const [source, stats] of Object.entries(sourceStats)) {
        console.log(
          `📊 ${source}: fetched ${stats.fetched}, saved ${stats.saved}, dropped brand ${stats.brand}, junk ${stats.junk}, homage ${stats.homage}, reference ${stats.reference}, condition ${stats.condition}, seller ${stats.seller}, discount ${stats.discount}, price ${stats.price}, minDiscount ${stats.minDiscount}, maxDiscount ${stats.maxDiscount}, brandCap ${stats.brandCap}`
        );
      }
      for (const [reason, rows] of Object.entries(aliSamples)) {
        if (!rows.length) continue;
        console.log(`🌏 AliExpress sample drops (${reason}):`);
        for (const row of rows) console.log(`  - ${row.title} | shop: ${row.shop || '(none)'}`);
      }

      if (!errorMessage && itemsFound === 0 && ebayEnabled) {
        console.warn(
          `⚠️ Rule "${rule.name}": 0 items from eBay. Widen price range or lower min discount (currently ${ruleMinDiscount}%).`
        );
      }

      try {
        const rows = prepare(
          'SELECT id, ebay_item_id, original_price, current_price, discount_percent, has_real_discount FROM deals'
        ).all();
        const cleaned = clearFabricatedDiscounts(getDb(), rows);
        if (cleaned.cleared || cleaned.deactivatedSamples) {
          console.log(
            `🧹 Cleared ${cleaned.cleared} fabricated discounts; deactivated ${cleaned.deactivatedSamples} synthetic rows`
          );
        }
      } catch (cleanErr) {
        console.warn('clearFabricatedDiscounts:', cleanErr.message || cleanErr);
      }

      try {
        const catalogRows = prepare(
          'SELECT id, title, brand, condition, image_url, is_active, discount_percent, original_price, current_price, has_real_discount, created_at, source, seller_name, seller_rating, seller_feedback_score, seller_top_rated FROM deals'
        ).all();
        const curated = applyCatalogCuration(getDb(), catalogRows, luxuryBrands);
        const reasons = Object.entries(curated.byReason || {}).map(([reason, count]) => `${reason} ${count}`).join(', ');
        console.log(
          `🧹 Curation: deactivated ${curated.deactivated}${reasons ? ` (${reasons})` : ''}, duplicate titles ${curated.duplicates}, images upgraded ${curated.images}`
        );
      } catch (curateErr) {
        console.warn('applyCatalogCuration:', curateErr.message || curateErr);
      }

      prepare('UPDATE query_rules SET last_run = CURRENT_TIMESTAMP WHERE id = ?').run(ruleId);
    } catch (error) {
      console.error(`❌ Error executing rule ${ruleId}:`, error.message);
      errorMessage = error.message;

      // Check for common errors
      if (error.message.includes('500')) {
        errorMessage = 'eBay API rate limit exceeded. Please try again in a few minutes.';
      } else if (error.message.includes('credentials')) {
        errorMessage =
          'eBay API credentials not configured on server. Set EBAY_APP_ID (Client ID) and EBAY_CERT_ID or EBAY_CLIENT_SECRET (Client Secret).';
      }
    }

    prepare('INSERT INTO query_logs (rule_id, status, items_found, items_added, error_message) VALUES (?, ?, ?, ?, ?)').run(ruleId, errorMessage ? 'error' : 'success', itemsFound, itemsAdded, errorMessage);
    saveDatabase();

    let telegramPosted = 0;
    if (!errorMessage && newDealIds.length > 0) {
      try {
        const tgResult = await socialAutomation.postNewDeals(newDealIds, 5);
        telegramPosted = tgResult?.total ?? 0;
        if (telegramPosted > 0) {
          console.log(`📱 Telegram: posted ${telegramPosted} new deal(s) from rule "${rule.name}"`);
        }
      } catch (tgErr) {
        console.error('Telegram post after rule run:', tgErr.message);
      }
    }

    if (errorMessage) {
      console.log(`❌ Rule "${rule.name}" failed: ${errorMessage}`);
    } else {
      console.log(`✅ Rule "${rule.name}" completed: ${itemsFound} found, ${itemsAdded} added, ${itemsUpdated} updated, ${itemsRemoved} removed`);
      try {
        const { notifyDealSync } = await import('./indexNow.js');
        notifyDealSync({ addedIds: newDealIds, updatedIds: updatedDealIds });
      } catch (indexErr) {
        console.error('IndexNow after rule run:', indexErr.message || indexErr);
      }
    }

    return {
      success: !errorMessage,
      itemsFound,
      itemsAdded,
      itemsUpdated,
      itemsRemoved,
      telegramPosted,
      error: errorMessage,
      warning:
        !errorMessage && itemsAdded === 0 && itemsFound > 0
          ? `Found ${itemsFound} listings but all already exist in DB (0 new). Updated prices if changed.`
          : !errorMessage && itemsFound === 0
            ? 'No listings matched this rule on eBay. Try Edit → lower Min Discount or widen Price range, and add Keywords.'
            : null
    };
  }

  cleanupOldDeals() {
    const result = prepare(STALE_DEAL_SQL).run();
    console.log(`🧹 Deactivated ${result.changes} deals with no rule refresh in 7 days`);
  }

  /**
   * Run every active rule once after a rules-version change. The settings key is
   * written before the searches so a restart does not start a second pass.
   * Returns true when this process scheduled that pass.
   */
  runStartupImportIfNeeded() {
    let current = '';
    try {
      current = prepare('SELECT value FROM settings WHERE key = ?').get(RULES_IMPORT_SETTING)?.value || '';
    } catch (err) {
      console.warn('Startup rule import version check failed:', err.message);
      return false;
    }
    if (current === RULES_IMPORT_VERSION) return false;
    prepare(
      'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP'
    ).run(RULES_IMPORT_SETTING, RULES_IMPORT_VERSION);
    const rules = prepare('SELECT id, name FROM query_rules WHERE is_active = 1 ORDER BY id').all();
    console.log(`🚀 Background import of ${rules.length} active rule(s), version ${RULES_IMPORT_VERSION}`);
    setImmediate(() => {
      this.runRulesSequentially(rules).catch((err) => {
        console.error('Startup rule import failed:', err.message);
      });
    });
    return true;
  }

  async runRulesSequentially(rules) {
    for (const rule of rules) {
      try {
        console.log(`🚀 Startup rule "${rule.name}"`);
        await this.executeRule(rule.id);
      } catch (err) {
        console.error(`🚀 Startup rule "${rule.name}" failed:`, err.message);
      }
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
    console.log('🚀 Startup rule import finished');
  }

  backfillCjIfEmpty() {
    return backfillCjIfEmpty();
  }

  refreshRule(ruleId) {
    const rule = prepare('SELECT * FROM query_rules WHERE id = ?').get(ruleId);
    if (rule && rule.is_active) this.scheduleRule(rule);
    else if (this.jobs.has(ruleId)) {
      this.jobs.get(ruleId).stop();
      this.jobs.delete(ruleId);
    }
  }
}

const scheduler = new Scheduler();
export default scheduler;
