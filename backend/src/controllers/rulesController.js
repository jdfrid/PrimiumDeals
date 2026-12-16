import { prepare } from '../config/database.js';
import scheduler from '../services/scheduler.js';
import ebayService from '../services/ebayService.js';
import { normalizeRuleFields } from '../services/queryRules.js';

const RULE_FIELDS = [
  'name',
  'keywords',
  'ebay_category_ids',
  'min_price',
  'max_price',
  'min_discount',
  'max_discount',
  'schedule_cron',
  'is_active',
  'sources',
  'aliexpress_keywords',
  'aliexpress_category_ids',
  'ebay_sort',
  'aliexpress_sort'
];

export const getRules = (req, res) => {
  const rules = prepare('SELECT * FROM query_rules ORDER BY created_at DESC').all();
  res.json(rules);
};

export const getRule = (req, res) => {
  const rule = prepare('SELECT * FROM query_rules WHERE id = ?').get(req.params.id);
  if (!rule) return res.status(404).json({ error: 'Rule not found' });
  res.json(rule);
};

export const createRule = (req, res) => {
  try {
    const body = normalizeRuleFields(req.body || {});
    const name = body.name;
    const keywords = body.keywords;
    const ebay_category_ids = body.ebay_category_ids || '';
    const min_price = body.min_price || 0;
    const max_price = body.max_price || 10000;
    const min_discount = body.min_discount ?? 30;
    const max_discount = body.max_discount ?? null;
    const schedule_cron = body.schedule_cron || '0 0 * * *';
    const is_active = body.is_active !== undefined ? body.is_active : 1;
    const sources = body.sources || 'both';
    const aliexpress_keywords = body.aliexpress_keywords || '';
    const aliexpress_category_ids = body.aliexpress_category_ids || '';
    const ebay_sort = body.ebay_sort || null;
    const aliexpress_sort = body.aliexpress_sort || null;
    const result = prepare(
      `INSERT INTO query_rules (name, keywords, ebay_category_ids, min_price, max_price, min_discount, max_discount, schedule_cron, is_active, sources, aliexpress_keywords, aliexpress_category_ids, ebay_sort, aliexpress_sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(name, keywords, ebay_category_ids, min_price, max_price, min_discount, max_discount, schedule_cron, is_active, sources, aliexpress_keywords, aliexpress_category_ids, ebay_sort, aliexpress_sort);
    const newRule = prepare('SELECT * FROM query_rules WHERE id = ?').get(result.lastInsertRowid);
    if (newRule.is_active) scheduler.scheduleRule(newRule);
    res.status(201).json(newRule);
  } catch (error) {
    console.error('Create rule error:', error);
    res.status(500).json({ error: 'Failed to create rule' });
  }
};

export const updateRule = (req, res) => {
  try {
    const ruleId = req.params.id;
    const rule = prepare('SELECT * FROM query_rules WHERE id = ?').get(ruleId);
    if (!rule) return res.status(404).json({ error: 'Rule not found' });

    const updates = normalizeRuleFields(req.body || {});
    const fields = Object.keys(req.body || {}).filter((k) => k !== 'id' && RULE_FIELDS.includes(k));
    if (fields.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    const setClause = fields.map((f) => `${f} = ?`).join(', ');
    const values = fields.map((f) => updates[f]);
    prepare(`UPDATE query_rules SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(...values, ruleId);
    scheduler.refreshRule(parseInt(ruleId, 10));
    const updated = prepare('SELECT * FROM query_rules WHERE id = ?').get(ruleId);
    res.json(updated);
  } catch (error) {
    console.error('Update rule error:', error);
    res.status(500).json({ error: 'Failed to update rule' });
  }
};

export const deleteRule = (req, res) => {
  const ruleId = req.params.id;
  scheduler.refreshRule(parseInt(ruleId));
  const result = prepare('DELETE FROM query_rules WHERE id = ?').run(ruleId);
  if (result.changes === 0) return res.status(404).json({ error: 'Rule not found' });
  prepare('DELETE FROM query_logs WHERE rule_id = ?').run(ruleId);
  res.json({ message: 'Rule deleted successfully' });
};

export const executeRule = async (req, res) => {
  try {
    const ruleId = req.params.id;
    const rule = prepare('SELECT * FROM query_rules WHERE id = ?').get(ruleId);
    if (!rule) return res.status(404).json({ error: 'Rule not found' });
    const result = await scheduler.executeRule(parseInt(ruleId));
    res.json({ message: 'Rule executed', ...result });
  } catch (error) {
    console.error('Execute rule error:', error);
    res.status(500).json({
      error: error.message || 'Failed to execute rule',
      hint:
        typeof ebayService.isConfigured === 'function' && !ebayService.isConfigured()
          ? 'Configure EBAY_APP_ID + EBAY_CERT_ID (Client Secret) on the server.'
          : undefined
    });
  }
};

export const getRuleLogs = (req, res) => {
  const { limit = 50 } = req.query;
  const logs = prepare('SELECT * FROM query_logs WHERE rule_id = ? ORDER BY created_at DESC LIMIT ?').all(req.params.id, parseInt(limit));
  res.json(logs);
};

export const getAllLogs = (req, res) => {
  const { limit = 100 } = req.query;
  const logs = prepare('SELECT l.*, r.name as rule_name FROM query_logs l LEFT JOIN query_rules r ON l.rule_id = r.id ORDER BY l.created_at DESC LIMIT ?').all(parseInt(limit));
  res.json(logs);
};
