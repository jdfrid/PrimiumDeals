/**
 * Free weekly newsletter storage. Emails stay in SQLite and are never
 * returned by public endpoints.
 */

import crypto from 'crypto';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_WINDOW = 8;
const hits = new Map();

export function resetNewsletterRateLimit() {
  hits.clear();
}

export function clientIp(req) {
  return String(
    req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim()
    || req?.headers?.['x-real-ip']
    || req?.socket?.remoteAddress
    || req?.ip
    || 'unknown'
  );
}

export function allowNewsletterAttempt(ip, now = Date.now()) {
  const key = String(ip || 'unknown');
  const recent = (hits.get(key) || []).filter((stamp) => now - stamp < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

export function isValidEmail(value) {
  const email = normalizeEmail(value);
  return email.length > 3 && email.length <= 254 && EMAIL_RE.test(email);
}

export function honeypotFilled(body) {
  return Boolean(String(body?.website || body?.company || body?.hp || '').trim());
}

export function newUnsubscribeToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function subscribeNewsletter(prepare, { email, name = '', source = 'website', preferences = {} } = {}) {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) {
    return { status: 400, body: { error: 'Valid email is required' } };
  }

  const existing = prepare('SELECT id, is_active FROM subscribers WHERE email = ?').get(normalized);
  if (existing) {
    if (Number(existing.is_active) === 1) {
      return {
        status: 200,
        body: { success: true, alreadySubscribed: true, message: "You're already subscribed" }
      };
    }
    prepare('UPDATE subscribers SET is_active = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(existing.id);
    return { status: 200, body: { success: true, message: 'Welcome back. Your weekly deals email is active again.' } };
  }

  const confirmToken = newUnsubscribeToken();
  const unsubscribeToken = newUnsubscribeToken();
  prepare(`
    INSERT INTO subscribers (email, name, preferences, source, confirm_token, unsubscribe_token)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(normalized, name || '', JSON.stringify(preferences || {}), source || 'website', confirmToken, unsubscribeToken);

  return {
    status: 200,
    body: { success: true, message: 'You are subscribed to the free weekly Top 5 luxury deals email.' }
  };
}

export function unsubscribeNewsletter(prepare, token) {
  const value = String(token || '').trim();
  if (!value) return { status: 400, found: false };
  const subscriber = prepare('SELECT id FROM subscribers WHERE unsubscribe_token = ?').get(value);
  if (!subscriber) return { status: 404, found: false };
  prepare('UPDATE subscribers SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(subscriber.id);
  return { status: 200, found: true };
}

export function unsubscribePageHtml({ ok, invalid = false } = {}) {
  const title = ok ? 'Unsubscribed' : 'Unsubscribe link invalid';
  const heading = ok ? "You've been unsubscribed" : 'This unsubscribe link is invalid';
  const copy = ok
    ? 'You will no longer receive the weekly Top 5 luxury deals email from Dealsluxy.'
    : 'The link may have expired or already been used. You can return to the site anytime.';
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title} | Dealsluxy</title>
  </head>
  <body style="font-family: Georgia, serif; background:#f8f5f0; color:#1f2937; margin:0;">
    <main style="max-width:36rem; margin:4rem auto; padding:2rem; background:#fff; border:1px solid #e5e7eb; border-radius:1rem;">
      <h1 style="margin-top:0;">${heading}</h1>
      <p>${copy}</p>
      <p><a href="https://dealsluxy.com" style="color:#9a3412;">Return to Dealsluxy</a></p>
    </main>
  </body>
</html>`;
}
