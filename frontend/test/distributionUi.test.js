import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

test('homepage, deal pages, evergreen landings, and footer render Telegram and newsletter CTAs', () => {
  const home = read('src/pages/HomePage.jsx');
  const deal = read('src/pages/DealLandingPage.jsx');
  const modal = read('src/components/DealQueryModal.jsx');
  const evergreen = read('src/pages/EvergreenLandingPage.jsx');
  const footer = read('src/components/SiteFooter.jsx');
  const telegram = read('src/components/TelegramChannelCta.jsx');
  const newsletter = read('src/components/NewsletterSignup.jsx');
  const stay = read('src/components/StayInLoop.jsx');
  const html = read('index.html');

  assert.match(telegram, /Get instant daily luxury deal alerts on Telegram/);
  assert.match(telegram, /https:\/\/t.me\/dealsluxy_deals|TELEGRAM_CHANNEL_URL/);
  assert.match(telegram, /target="_blank"/);
  assert.match(telegram, /rel="noopener noreferrer"/);

  assert.match(newsletter, /Get the Top 5 Luxury Deals Every Week — Free/);
  assert.match(newsletter, /100% free\. One email per week\. Unsubscribe anytime\./);
  assert.match(newsletter, /name="website"/);

  assert.match(home, /StayInLoop/);
  assert.equal(home.includes('TelegramChannelCta'), false);
  assert.match(deal, /variant="subtle"/);
  assert.match(modal, /variant="subtle"/);
  assert.match(evergreen, /StayInLoop/);
  assert.match(stay, /NewsletterSignup/);
  assert.match(stay, /TelegramChannelCta/);
  assert.match(footer, /\/rss\.xml/);
  assert.match(footer, /NewsletterSignup/);
  assert.match(footer, /TELEGRAM_CTA_LABEL/);
  assert.match(html, /rel="alternate" type="application\/rss\+xml" title="Dealsluxy Live Luxury Deals"/);
});
