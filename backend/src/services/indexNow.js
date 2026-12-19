/**
 * IndexNow pings for Bing, Yahoo, and DuckDuckGo.
 * Failures are logged only — deal sync and server startup must keep running.
 */

import { CANONICAL_ORIGIN, indexableSitemapEntries } from './storefrontSeo.js';
import { loadPublicDeals } from './storefrontContent.js';

export const DEFAULT_INDEXNOW_KEY = '3c9da6c02bef17ccf5ee14e568708217';
export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
export const INDEXNOW_HOST = 'dealsluxy.com';
const INDEXNOW_BATCH = 10000;
const DEBOUNCE_MS = 8000;
const FULL_SUBMIT_SETTING = 'indexnow_full_submit_day';

let pendingUrls = new Set();
let debounceTimer = null;
let fetchImpl = globalThis.fetch.bind(globalThis);
let nowFn = () => new Date();
let debounceMs = DEBOUNCE_MS;

export function getIndexNowKey() {
  const fromEnv = String(process.env.INDEXNOW_KEY || '').trim();
  if (/^[A-Za-z0-9-]{8,128}$/.test(fromEnv)) return fromEnv;
  return DEFAULT_INDEXNOW_KEY;
}

export function isIndexNowDisabled() {
  return String(process.env.INDEXNOW_DISABLED || '').trim() === '1';
}

export function indexNowKeyPath() {
  return `/${getIndexNowKey()}.txt`;
}

export function indexNowKeyLocation() {
  return `${CANONICAL_ORIGIN}${indexNowKeyPath()}`;
}

/** Serve the verification key. Unknown *.txt paths call next() and keep the current 404. */
export function sendIndexNowKey(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const match = String(req.path || '').match(/^\/([A-Za-z0-9-]{8,128})\.txt$/);
  if (!match) return next();
  if (match[1] !== getIndexNowKey()) return next();
  res.status(200).type('text/plain').send(getIndexNowKey());
}

export function dealPageUrl(id) {
  return `${CANONICAL_ORIGIN}/deal/${Number(id)}`;
}

export function coreIndexNowUrls() {
  return [
    `${CANONICAL_ORIGIN}/`,
    `${CANONICAL_ORIGIN}/todays-deals`,
    `${CANONICAL_ORIGIN}/sitemap.xml`
  ];
}

export function collectIndexableUrls(prepare) {
  const grouped = indexableSitemapEntries(loadPublicDeals(prepare));
  const urls = [
    ...grouped.staticEntries,
    ...grouped.categoryEntries,
    ...grouped.brandEntries,
    ...grouped.dealEntries
  ].map((entry) => entry.loc);
  for (const extra of coreIndexNowUrls()) {
    if (!urls.includes(extra)) urls.push(extra);
  }
  return [...new Set(urls)];
}

function utcDay(date = nowFn()) {
  return date.toISOString().slice(0, 10);
}

function logIndexNow(message, extra) {
  if (extra !== undefined) console.error(`IndexNow: ${message}`, extra);
  else console.error(`IndexNow: ${message}`);
}

async function postBatch(urlList) {
  const key = getIndexNowKey();
  const response = await fetchImpl(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: INDEXNOW_HOST,
      key,
      keyLocation: indexNowKeyLocation(),
      urlList
    })
  });
  const status = Number(response?.status) || 0;
  if (status && status !== 200 && status !== 202) {
    const body = typeof response.text === 'function' ? await response.text().catch(() => '') : '';
    throw new Error(`HTTP ${status}${body ? ` ${String(body).slice(0, 180)}` : ''}`);
  }
  return { ok: true, status, count: urlList.length };
}

export async function submitIndexNowUrls(urls) {
  try {
    if (isIndexNowDisabled()) return { skipped: true, reason: 'disabled' };
    const unique = [...new Set((urls || []).map((url) => String(url || '').trim()).filter(Boolean))];
    if (!unique.length) return { skipped: true, reason: 'empty' };
    const results = [];
    for (let i = 0; i < unique.length; i += INDEXNOW_BATCH) {
      results.push(await postBatch(unique.slice(i, i + INDEXNOW_BATCH)));
    }
    console.log(`IndexNow: submitted ${unique.length} URL(s)`);
    return { ok: true, submitted: unique.length, results };
  } catch (error) {
    logIndexNow(error.message || error);
    return { ok: false, error: error.message || String(error) };
  }
}

async function flushPending() {
  const urls = [...pendingUrls];
  pendingUrls = new Set();
  debounceTimer = null;
  if (!urls.length) return { skipped: true, reason: 'empty' };
  return submitIndexNowUrls(urls);
}

export function queueIndexNowUrls(urls) {
  try {
    if (isIndexNowDisabled()) return;
    for (const url of urls || []) {
      const value = String(url || '').trim();
      if (value) pendingUrls.add(value);
    }
    if (!pendingUrls.size) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      flushPending().catch((error) => logIndexNow(error.message || error));
    }, debounceMs);
    if (typeof debounceTimer.unref === 'function') debounceTimer.unref();
  } catch (error) {
    logIndexNow(error.message || error);
  }
}

export function notifyDealSync({ addedIds = [], updatedIds = [] } = {}) {
  try {
    const ids = [...new Set([...addedIds, ...updatedIds].map(Number).filter((id) => Number.isInteger(id) && id > 0))];
    queueIndexNowUrls([...ids.map(dealPageUrl), ...coreIndexNowUrls()]);
  } catch (error) {
    logIndexNow(error.message || error);
  }
}

export async function submitFullIndexNow(prepare) {
  try {
    return await submitIndexNowUrls(collectIndexableUrls(prepare));
  } catch (error) {
    logIndexNow(error.message || error);
    return { ok: false, error: error.message || String(error) };
  }
}

function readSetting(prepare, key) {
  try {
    return prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value || '';
  } catch {
    return '';
  }
}

function writeSetting(prepare, key, value) {
  try {
    prepare(
      'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP'
    ).run(key, value);
  } catch (error) {
    logIndexNow(`could not persist ${key}: ${error.message || error}`);
  }
}

/** Full indexable URL set once per UTC day after startup. Never throws. */
export async function submitStartupIndexNow(prepare) {
  try {
    if (isIndexNowDisabled()) {
      console.log('IndexNow: startup submission skipped (INDEXNOW_DISABLED=1)');
      return { skipped: true, reason: 'disabled' };
    }
    const today = utcDay();
    if (readSetting(prepare, FULL_SUBMIT_SETTING) === today) {
      console.log('IndexNow: full submission already ran today');
      return { skipped: true, reason: 'already_submitted_today' };
    }
    const result = await submitFullIndexNow(prepare);
    if (result?.ok) writeSetting(prepare, FULL_SUBMIT_SETTING, today);
    return result;
  } catch (error) {
    logIndexNow(error.message || error);
    return { ok: false, error: error.message || String(error) };
  }
}

export async function flushIndexNowForTests() {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  return flushPending();
}

export function resetIndexNowForTests({ fetch, now, waitMs } = {}) {
  pendingUrls = new Set();
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = null;
  fetchImpl = fetch || globalThis.fetch.bind(globalThis);
  nowFn = now || (() => new Date());
  debounceMs = waitMs == null ? DEBOUNCE_MS : waitMs;
}
