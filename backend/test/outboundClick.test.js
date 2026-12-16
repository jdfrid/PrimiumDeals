import test from 'node:test';
import assert from 'node:assert/strict';
import { outboundClickParams, trackOutboundDealClick } from '../../frontend/src/utils/analytics.js';
import { sendGa4ClickOut } from '../src/services/ga4.js';

test('click_out params name the deal, source, brand, category, and price', () => {
  const params = outboundClickParams({
    id: 8,
    title: 'OLEVS Quartz Watch',
    source: 'aliexpress',
    category_name: 'Watches',
    current_price: 42,
    currency: 'USD'
  });
  assert.equal(params.deal_id, '8');
  assert.equal(params.source, 'aliexpress');
  assert.equal(params.brand, 'OLEVS');
  assert.equal(params.category, 'Watches');
  assert.equal(params.value, 42);
  assert.equal(params.currency, 'USD');
});

test('click_out uses beacon transport and a same-tab callback fallback', () => {
  const events = [];
  const previousWindow = global.window;
  global.window = {
    gtag(_command, name, params) {
      events.push({ name, params });
    },
    location: {
      assign(url) {
        events.push({ assign: url });
      }
    },
    setTimeout(fn) {
      fn();
      return 0;
    }
  };

  try {
    trackOutboundDealClick({
      id: 4,
      title: 'Coach Leather Shoulder Bag',
      source: 'ebay',
      category_name: 'Handbags',
      current_price: 160,
      currency: 'USD'
    });
    assert.equal(events[0].name, 'click_out');
    assert.equal(events[0].params.transport_type, 'beacon');
    assert.equal(events[0].params.deal_id, '4');
    assert.equal(events[0].params.brand, 'Coach');
    assert.equal(events[0].params.category, 'Handbags');
    assert.equal(events[0].params.event_callback, undefined);

    events.length = 0;
    trackOutboundDealClick(
      { id: 4, source: 'ebay', current_price: 160, currency: 'USD', brand: 'Coach', category: 'Handbags' },
      { sameTab: true, href: 'https://www.ebay.com/itm/1' }
    );
    assert.equal(typeof events[0].params.event_callback, 'function');
    assert.equal(events[0].params.event_timeout, 1000);
    assert.equal(events.at(-1).assign, 'https://www.ebay.com/itm/1');
  } finally {
    if (previousWindow === undefined) delete global.window;
    else global.window = previousWindow;
  }
});

test('server GA4 click_out is sent only when GA4_API_SECRET is set', async () => {
  const calls = [];
  const originalFetch = global.fetch;
  const previousSecret = process.env.GA4_API_SECRET;
  global.fetch = async (url, options) => {
    calls.push({ url, options });
    return { ok: true };
  };
  try {
    delete process.env.GA4_API_SECRET;
    const skipped = await sendGa4ClickOut({ id: 4, source: 'ebay', current_price: 10, brand: 'Coach' });
    assert.equal(skipped.sent, false);
    assert.equal(calls.length, 0);

    process.env.GA4_API_SECRET = 'test-secret-not-real';
    const sent = await sendGa4ClickOut({
      id: 8,
      source: 'aliexpress',
      current_price: 42,
      currency: 'USD',
      brand: 'OLEVS',
      category_name: 'Watches'
    });
    assert.equal(sent.sent, true);
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /measurement_id=G-07H9H3Q3M9/);
    assert.match(calls[0].url, /api_secret=test-secret-not-real/);
    const body = JSON.parse(calls[0].options.body);
    assert.equal(body.events[0].name, 'click_out');
    assert.equal(body.events[0].params.deal_id, '8');
    assert.equal(body.events[0].params.source, 'aliexpress');
    assert.equal(body.events[0].params.brand, 'OLEVS');
    assert.equal(body.events[0].params.category, 'Watches');
    assert.equal(body.events[0].params.value, 42);
  } finally {
    global.fetch = originalFetch;
    if (previousSecret === undefined) delete process.env.GA4_API_SECRET;
    else process.env.GA4_API_SECRET = previousSecret;
  }
});
