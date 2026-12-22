import { prepare } from '../config/database.js';
import { brandsForSetting, dealMatchesBrand } from '../services/dealCuration.js';
import { brandDirectory, brandsWithDeals } from '../services/storefrontContent.js';
import { diversifyDealPages } from '../services/catalogDiversity.js';
import { collectionBySlug, selectCollectionDeals } from '../services/storefrontContent.js';
import { evergreenBySlug } from '../services/evergreenLandings.js';

export const getDeals = (req, res) => {
  const { page = 1, limit = 20, category, minDiscount = 0, search, active = 1 } = req.query;
  const offset = (page - 1) * limit;
  
  let sql = 'SELECT d.*, c.name as category_name FROM deals d LEFT JOIN categories c ON d.category_id = c.id WHERE d.is_active = ?';
  let countSql = 'SELECT COUNT(*) as count FROM deals d WHERE d.is_active = ?';
  const params = [active];
  const countParams = [active];

  if (category) {
    sql += ' AND d.category_id = ?';
    countSql += ' AND d.category_id = ?';
    params.push(category);
    countParams.push(category);
  }
  if (minDiscount > 0) {
    sql += ' AND d.discount_percent >= ?';
    countSql += ' AND d.discount_percent >= ?';
    params.push(minDiscount);
    countParams.push(minDiscount);
  }
  if (search) {
    sql += ' AND d.title LIKE ?';
    countSql += ' AND d.title LIKE ?';
    params.push(`%${search}%`);
    countParams.push(`%${search}%`);
  }

  const { count } = prepare(countSql).get(...countParams);
  sql += ' ORDER BY d.discount_percent DESC, d.created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), offset);
  const deals = prepare(sql).all(...params);

  res.json({ deals, pagination: { page: parseInt(page), limit: parseInt(limit), total: count, pages: Math.ceil(count / limit) } });
};

export const getDeal = (req, res) => {
  const deal = prepare('SELECT d.*, c.name as category_name FROM deals d LEFT JOIN categories c ON d.category_id = c.id WHERE d.id = ?').get(req.params.id);
  if (!deal) return res.status(404).json({ error: 'Deal not found' });
  res.json(deal);
};

export const createDeal = (req, res) => {
  try {
    const { ebay_item_id, title, description, image_url, original_price, current_price, currency, seller_name, seller_rating, condition, ebay_url, category_id } = req.body;
    const discount_percent = original_price ? Math.round(((original_price - current_price) / original_price) * 100) : 0;
    const result = prepare('INSERT INTO deals (ebay_item_id, title, description, image_url, original_price, current_price, discount_percent, currency, seller_name, seller_rating, condition, ebay_url, category_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(ebay_item_id, title, description, image_url, original_price, current_price, discount_percent, currency || 'USD', seller_name, seller_rating, condition, ebay_url, category_id);
    res.status(201).json({ id: result.lastInsertRowid, message: 'Deal created successfully' });
  } catch (error) {
    console.error('Create deal error:', error);
    res.status(500).json({ error: 'Failed to create deal' });
  }
};

export const updateDeal = (req, res) => {
  try {
    const dealId = req.params.id;
    const deal = prepare('SELECT * FROM deals WHERE id = ?').get(dealId);
    if (!deal) return res.status(404).json({ error: 'Deal not found' });

    const updates = req.body;
    if (updates.original_price || updates.current_price) {
      const originalPrice = updates.original_price || deal.original_price;
      const currentPrice = updates.current_price || deal.current_price;
      updates.discount_percent = Math.round(((originalPrice - currentPrice) / originalPrice) * 100);
    }

    const fields = Object.keys(updates).filter(k => k !== 'id');
    const setClause = fields.map(f => `${f} = ?`).join(', ');
    const values = fields.map(f => updates[f]);
    prepare(`UPDATE deals SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(...values, dealId);
    res.json({ message: 'Deal updated successfully' });
  } catch (error) {
    console.error('Update deal error:', error);
    res.status(500).json({ error: 'Failed to update deal' });
  }
};

export const deleteDeal = (req, res) => {
  const result = prepare('DELETE FROM deals WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Deal not found' });
  res.json({ message: 'Deal deleted successfully' });
};

export const toggleDealActive = (req, res) => {
  const deal = prepare('SELECT is_active FROM deals WHERE id = ?').get(req.params.id);
  if (!deal) return res.status(404).json({ error: 'Deal not found' });
  const newStatus = deal.is_active ? 0 : 1;
  prepare('UPDATE deals SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(newStatus, req.params.id);
  res.json({ message: 'Deal status updated', is_active: newStatus });
};

export const getPublicDeals = (req, res) => {
  const { page = 1, limit = 50, category, search, sort = 'featured', seed, source, brand, collection } = req.query;
  const brandName = String(brand || '').trim();
  const offset = (page - 1) * limit;
  // List every active deal. A strikethrough is rendered only when discount_percent is a real marketplace markdown.
  let sql = `SELECT d.id, d.title, d.image_url, d.original_price, d.current_price, d.discount_percent, d.currency, d.condition, d.ebay_url, d.source, d.seller_name, d.brand, d.category_id, c.name as category_name, c.icon as category_icon FROM deals d LEFT JOIN categories c ON d.category_id = c.id WHERE d.is_active = 1`;
  let countSql = 'SELECT COUNT(*) as count FROM deals d LEFT JOIN categories c ON d.category_id = c.id WHERE d.is_active = 1';
  const params = [];

  // Support both category ID (number) and category name (string)
  if (category) { 
    const isNumeric = /^\d+$/.test(category);
    if (isNumeric) {
      sql += ' AND d.category_id = ?'; 
      countSql += ' AND d.category_id = ?'; 
      params.push(parseInt(category));
    } else {
      // Category name passed - look it up
      sql += ' AND c.name = ?'; 
      countSql += ' AND c.name = ?'; 
      params.push(category);
    }
  }
  
  // Search by keywords in title
  if (search) {
    const searchTerms = search.split(' ').filter(t => t.length > 2);
    if (searchTerms.length > 0) {
      const searchConditions = searchTerms.map(() => 'd.title LIKE ?').join(' OR ');
      sql += ` AND (${searchConditions})`;
      countSql += ` AND (${searchConditions})`;
      searchTerms.forEach(term => params.push(`%${term}%`));
    }
  }
  
  // Filter by source if specified
  if (source && source !== 'all') {
    sql += ' AND d.source = ?';
    countSql += ' AND d.source = ?';
    params.push(source);
  }
  
  const collectionPage = collectionBySlug(collection) || evergreenBySlug(collection);
  if (collection && !collectionPage) {
    return res.status(404).json({ error: 'Unknown collection' });
  }

  const { count } = prepare(countSql).get(...params);
  const catalogTotal = Number(prepare('SELECT COUNT(*) as count FROM deals WHERE is_active = 1').get()?.count || 0);
  const homepageMix = sort === 'random' && !category && !search && !(source && source !== 'all') && !brandName && !collectionPage;

  // Seed is interpolated into ORDER BY, so it must be an integer.
  const parsedSeed = Number.parseInt(seed, 10);
  const randomSeed = Number.isFinite(parsedSeed)
    ? Math.abs(parsedSeed) % 1000000
    : Math.floor(Math.random() * 1000000);

  // Featured leads with real, moderate markdowns, then other real discounts, then full price. Newest within each group.
  const featuredOrder = ` ORDER BY CASE
      WHEN COALESCE(d.discount_percent, 0) BETWEEN 5 AND 70 THEN 0
      WHEN COALESCE(d.discount_percent, 0) > 0 THEN 1
      ELSE 2
    END, d.created_at DESC, d.id DESC`;
  switch (sort) {
    case 'price_asc': sql += ' ORDER BY d.current_price ASC'; break;
    case 'price_desc': sql += ' ORDER BY d.current_price DESC'; break;
    case 'newest': sql += ' ORDER BY d.created_at DESC, d.id DESC'; break;
    case 'discount': sql += ' ORDER BY d.discount_percent DESC, d.id DESC'; break;
    case 'random':
      sql += ` ORDER BY (d.id * ${randomSeed}) % 997`;
      break;
    case 'featured':
    default:
      sql += featuredOrder;
      break;
  }
  const responseSeed = sort === 'random' ? randomSeed : undefined;
  const pageNumber = parseInt(page, 10) || 1;
  const pageSize = parseInt(limit, 10) || 50;

  if (collectionPage) {
    const ordered = prepare(sql).all(...params);
    const matched = selectCollectionDeals(collectionPage, ordered, { limit: ordered.length || 1 });
    const total = matched.length;
    const start = Math.max(0, (pageNumber - 1) * pageSize);
    return res.json({
      deals: matched.slice(start, start + pageSize),
      pagination: {
        page: pageNumber,
        limit: pageSize,
        total,
        pages: Math.max(1, Math.ceil(total / pageSize) || 1)
      },
      catalogTotal
    });
  }

  if (brandName) {
    const ordered = prepare(sql).all(...params);
    const matched = ordered.filter((deal) => dealMatchesBrand(deal, brandName));
    const total = matched.length;
    const start = Math.max(0, (pageNumber - 1) * pageSize);
    return res.json({
      deals: matched.slice(start, start + pageSize),
      pagination: {
        page: pageNumber,
        limit: pageSize,
        total,
        pages: Math.max(1, Math.ceil(total / pageSize) || 1)
      },
      catalogTotal,
      seed: responseSeed
    });
  }

  if (homepageMix) {
    const ordered = prepare(sql).all(...params);
    const brandRow = prepare('SELECT value FROM settings WHERE key = ?').get('luxury_brands');
    const pages = diversifyDealPages(ordered, {
      brands: brandsForSetting(brandRow),
      pageSize
    });
    const total = pages.reduce((sum, page) => sum + page.length, 0);
    return res.json({
      deals: pages[pageNumber - 1] || [],
      pagination: {
        page: pageNumber,
        limit: pageSize,
        total,
        pages: Math.max(1, pages.length)
      },
      catalogTotal,
      seed: responseSeed
    });
  }

  sql += ' LIMIT ? OFFSET ?';
  params.push(pageSize, offset);
  const deals = prepare(sql).all(...params);

  res.json({ 
    deals, 
    pagination: { page: pageNumber, limit: pageSize, total: count, pages: Math.ceil(count / pageSize) },
    catalogTotal,
    seed: responseSeed
  });
};

/** Single active public deal — same safe projection as getPublicDeals list rows. */
export const getPublicDealById = (req, res) => {
  const id = req.params.id;
  const deal = prepare(`
    SELECT d.id, d.title, d.image_url, d.original_price, d.current_price, d.discount_percent,
           d.currency, d.condition, d.ebay_url, d.source, d.seller_name, d.brand, d.category_id,
           c.name AS category_name, c.icon AS category_icon
    FROM deals d
    LEFT JOIN categories c ON d.category_id = c.id
    WHERE d.id = ? AND d.is_active = 1
  `).get(id);
  if (!deal) return res.status(404).json({ error: 'Deal not found' });
  res.json(deal);
};

export const getPublicRelatedDeals = (req, res) => {
  const id = req.params.id;
  const deal = prepare(`
    SELECT d.id, d.title, d.brand, d.category_id, c.name AS category_name
    FROM deals d
    LEFT JOIN categories c ON d.category_id = c.id
    WHERE d.id = ? AND d.is_active = 1
  `).get(id);
  if (!deal) return res.status(404).json({ error: 'Deal not found' });

  const rows = prepare(`
    SELECT d.id, d.title, d.image_url, d.original_price, d.current_price, d.discount_percent,
           d.currency, d.condition, d.ebay_url, d.source, d.seller_name, d.brand, d.category_id,
           c.name AS category_name, c.icon AS category_icon
    FROM deals d
    LEFT JOIN categories c ON d.category_id = c.id
    WHERE d.is_active = 1 AND d.id != ?
    ORDER BY d.created_at DESC, d.id DESC
  `).all(id);

  const brandName = String(deal.brand || '').trim();
  const related = [];
  for (const row of rows) {
    const sameCategory = deal.category_id && row.category_id === deal.category_id;
    const sameBrand = brandName
      ? dealMatchesBrand(row, brandName)
      : dealMatchesBrand(row, inferBrandFromDeal(deal));
    if (!sameCategory && !sameBrand) continue;
    related.push(row);
    if (related.length >= 8) break;
  }
  res.json({ deals: related });
};

function inferBrandFromDeal(deal) {
  const directory = brandDirectory();
  const hit = directory.find((brand) => dealMatchesBrand(deal, brand.name));
  return hit?.name || '';
}

export const getPublicBrands = (_req, res) => {
  const deals = prepare(`
    SELECT d.id, d.title, d.brand, d.is_active
    FROM deals d
    WHERE d.is_active = 1
  `).all();
  const brands = brandsWithDeals(deals).map((brand) => ({
    slug: brand.slug,
    name: brand.name,
    deal_count: deals.filter((deal) => dealMatchesBrand(deal, brand.name)).length
  })).sort((a, b) => b.deal_count - a.deal_count || a.name.localeCompare(b.name));
  res.json(brands);
};
