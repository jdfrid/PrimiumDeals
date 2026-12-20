import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import bcrypt from 'bcryptjs';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Determine data directory - try persistent disk first, then fallback
function getDataDir() {
  const persistentPath = '/app/backend/data';
  const localPath = path.join(__dirname, '../data');
  
  // In production, try persistent disk first
  if (process.env.NODE_ENV === 'production') {
    try {
      if (fs.existsSync(persistentPath)) {
        return persistentPath;
      }
      // Try to create it (will work if disk is mounted)
      fs.mkdirSync(persistentPath, { recursive: true });
      return persistentPath;
    } catch (e) {
      console.log('⚠️ Persistent disk not available, using local storage');
      // Fall back to project directory
      const fallbackPath = path.join(__dirname, '../data');
      if (!fs.existsSync(fallbackPath)) fs.mkdirSync(fallbackPath, { recursive: true });
      return fallbackPath;
    }
  }
  
  // Local development
  if (!fs.existsSync(localPath)) fs.mkdirSync(localPath, { recursive: true });
  return localPath;
}

const dataDir = getDataDir();
console.log(`📂 Data directory: ${dataDir}`);

import { initDatabase, prepare, getDb, saveDatabase } from './config/database.js';
import { bootstrapEmptyDatabaseWithSamples } from './services/sampleDealsSeed.js';
import { bootstrapInitialAdmin } from './services/adminBootstrap.js';
import { clearFabricatedDiscounts } from './services/dealPricing.js';
import { applyCatalogCuration, brandsForSetting } from './services/dealCuration.js';
import { seedTargetedQueryRules, GLOBAL_MAX_DISCOUNT } from './services/queryRules.js';
import routes from './routes/index.js';
import scheduler from './services/scheduler.js';
import {
  redirectAlternateHosts,
  sendCategoryRss,
  sendRobots,
  sendRss,
  sendSitemap,
  sendSitemapDeals,
  sendSitemapStatic,
  sendStorefront,
  readIndexHtml
} from './services/storefrontSeo.js';
import { sendIndexNowKey, submitStartupIndexNow } from './services/indexNow.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use(redirectAlternateHosts);
app.get('/robots.txt', sendRobots);
app.get('/rss.xml', (req, res) => sendRss(req, res, prepare));
app.get('/feed.xml', (req, res) => sendRss(req, res, prepare));
app.get('/rss/:category.xml', (req, res) => sendCategoryRss(req, res, prepare));
app.get('/:indexNowKey.txt', sendIndexNowKey);
app.get('/sitemap.xml', (req, res) => sendSitemap(req, res, prepare));
app.get('/sitemap-static.xml', (req, res) => sendSitemapStatic(req, res, prepare));
app.get('/sitemap-deals-:page.xml', (req, res) => sendSitemapDeals(req, res, prepare));
// Register API before static so POST /api/* never hits the SPA or a stray file under dist/.
app.use('/api', routes);
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

const distDir = path.join(__dirname, '../../frontend/dist');

// index:false so GET / is rendered by sendStorefront instead of the empty SPA shell.
app.use(express.static(distDir, { index: false }));

/**
 * Public storefront uses index.html; admin UI is a separate SPA (admin.html) so routing cannot bleed.
 */
app.get('*', (req, res) => {
  const p = req.path;
  if (p === '/admin' || p.startsWith('/admin/')) {
    res.set({
      'Cache-Control': 'no-store, private, max-age=0',
      Pragma: 'no-cache'
    });
    res.sendFile(path.join(distDir, 'admin.html'));
    return;
  }
  let html;
  try {
    html = readIndexHtml(distDir);
  } catch {
    res.status(503).type('text/plain').send('Storefront is not built');
    return;
  }
  sendStorefront(req, res, { html, prepare });
});

async function initializeAdmin() {
  const result = await bootstrapInitialAdmin({
    prepare,
    hash: (password) => bcrypt.hash(password, 10)
  });
  if (result.created) {
    console.log(`✅ Initial admin created for ${result.email}`);
    return;
  }
  if (result.reason === 'admin_exists') {
    console.log('✅ Admin user already exists');
    return;
  }
  if (result.reason === 'password_too_short') {
    console.warn('⚠️ ADMIN_PASSWORD must be at least 8 characters. No admin was created.');
    return;
  }
  console.warn('⚠️ No admin user exists. Set ADMIN_EMAIL and ADMIN_PASSWORD to create the first admin. No default account was created.');
}

function initializeCategories() {
  const cats = [
    { name: 'Watches', name_he: 'שעונים', ebay_category_id: '31387', icon: '⌚' },
    { name: 'Handbags', name_he: 'תיקים', ebay_category_id: '169291', icon: '👜' },
    { name: 'Jewelry', name_he: 'תכשיטים', ebay_category_id: '281', icon: '💎' },
    { name: 'Sunglasses', name_he: 'משקפי שמש', ebay_category_id: '79720', icon: '🕶️' },
    { name: 'Accessories', name_he: 'אקססוריס', ebay_category_id: '4250', icon: '✨' }
  ];
  for (const cat of cats) {
    const existing = prepare('SELECT id FROM categories WHERE name = ?').get(cat.name);
    if (!existing) prepare('INSERT INTO categories (name, name_he, ebay_category_id, icon) VALUES (?, ?, ?, ?)').run(cat.name, cat.name_he, cat.ebay_category_id, cat.icon);
  }
}

function initializeDefaultRule() {
  const existing = prepare('SELECT id FROM query_rules LIMIT 1').get();
  if (!existing) {
    prepare('INSERT INTO query_rules (name, keywords, ebay_category_ids, min_price, max_price, min_discount, schedule_cron, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run('Luxury deals (broad)', 'luxury watch, designer handbag, gold jewelry, premium sunglasses, rolex, gucci', '31387,169291,281,79720', 100, 5000, 15, '0 0 * * *', 1);
    console.log('✅ Default query rule created');
  }
}

function seedTargetedRules() {
  const db = {
    get: (sql, ...params) => prepare(sql).get(...params),
    all: (sql, ...params) => prepare(sql).all(...params),
    run: (sql, ...params) => prepare(sql).run(...params)
  };
  const brandRow = prepare('SELECT value FROM settings WHERE key = ?').get('luxury_brands');
  const result = seedTargetedQueryRules(db, brandsForSetting(brandRow));
  console.log(
    `✅ Targeted rules: deactivated broad ${result.deactivatedBroad}, inserted ${result.inserted}, left existing ${result.skipped}`
  );
}

async function initializeSampleDeals() {
  const result = await bootstrapEmptyDatabaseWithSamples({ prepare, getDb, saveDatabase });
  if (!result.skipped && result.mode === 'none') {
    console.warn(
      '💡 Configure eBay API (EBAY_APP_ID + EBAY_CERT_ID or EBAY_CLIENT_SECRET, and EBAY_CAMPAIGN_ID) to import real listings. Demo discounts are not generated.'
    );
  }
}

function curateExistingCatalog() {
  try {
    const brandRow = prepare('SELECT value FROM settings WHERE key = ?').get('luxury_brands');
    const brands = brandsForSetting(brandRow);
    const rows = prepare(
      'SELECT id, title, brand, condition, image_url, is_active, discount_percent, original_price, current_price, has_real_discount, created_at, source, seller_name, seller_rating, seller_feedback_score, seller_top_rated FROM deals'
    ).all();
    const curated = applyCatalogCuration(getDb(), rows, brands);
    if (curated.deactivated || curated.duplicates || curated.images) saveDatabase();
    const reasons = Object.entries(curated.byReason || {}).map(([reason, count]) => `${reason} ${count}`).join(', ');
    console.log(
      `✅ Curation: deactivated ${curated.deactivated}${reasons ? ` (${reasons})` : ''}, duplicate titles ${curated.duplicates}, images upgraded ${curated.images}`
    );
    const overCap = Number(curated.byReason?.discount || 0);
    const junkCount = Number(curated.byReason?.junk || 0);
    const referenceCount = Number(curated.byReason?.reference || 0);
    if (overCap) console.log(`✅ Discount cap: deactivated ${overCap} active deals above ${GLOBAL_MAX_DISCOUNT}%`);
    console.log(`✅ Junk filter: deactivated ${junkCount} deals, including any title or AliExpress shop name with "style"`);
    console.log(`✅ Reference filter: deactivated ${referenceCount} deals with another brand's model code`);
  } catch (e) {
    console.warn('curateExistingCatalog:', e.message || e);
  }
}

/** Drop invented 10%/15% strikethrough prices left by the old import fallback. */
function repairFabricatedDiscounts() {
  try {
    const rows = prepare(
      'SELECT id, ebay_item_id, original_price, current_price, discount_percent, has_real_discount FROM deals'
    ).all();
    const cleaned = clearFabricatedDiscounts(getDb(), rows);
    if (cleaned.cleared || cleaned.deactivatedSamples) {
      saveDatabase();
      console.log(
        `✅ Cleared ${cleaned.cleared} fabricated discounts; deactivated ${cleaned.deactivatedSamples} synthetic rows`
      );
    }
  } catch (e) {
    console.warn('repairFabricatedDiscounts:', e.message || e);
  }
}

async function runDeferredInit() {
  await initializeAdmin();
  initializeCategories();
  initializeDefaultRule();
  seedTargetedRules();
  repairFabricatedDiscounts();
  await initializeSampleDeals();
  curateExistingCatalog();
  scheduler.init();
  if (!scheduler.runStartupImportIfNeeded()) scheduler.backfillAliExpressIfEmpty();
  scheduler.backfillCjIfEmpty();
  submitStartupIndexNow(prepare).catch((error) => {
    console.error('IndexNow: startup submission failed:', error.message || error);
  });
  console.log('✅ Deferred init (admin seed, scheduler) finished');
}

async function start() {
  try {
    await initDatabase();

    try {
      await runDeferredInit();
    } catch (e) {
      console.error('❌ Deferred init failed — deals/admin seed may be incomplete:', e);
    }

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Server listening on 0.0.0.0:${PORT}`);
      console.log(`📊 Admin: /admin  ·  Health: /api/health`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

start();
