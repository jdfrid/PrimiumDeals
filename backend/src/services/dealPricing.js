/**
 * A strikethrough price is real only when the marketplace sent a higher original price.
 * Never invent a "was" price to satisfy a minimum discount.
 */

export function resolveMarketplacePrice({
  currentPrice,
  originalPriceValue,
  discountPercentage,
  minDiscount = 0
}) {
  const current = Number(currentPrice);
  if (!Number.isFinite(current) || current <= 0) return null;

  const originalRaw =
    originalPriceValue == null || originalPriceValue === '' ? NaN : Number(originalPriceValue);
  const hasHigherOriginal = Number.isFinite(originalRaw) && originalRaw > current + 0.009;

  let discountPercent = 0;
  let originalPrice = null;
  let hasRealDiscount = false;

  if (hasHigherOriginal) {
    originalPrice = Math.round(originalRaw * 100) / 100;
    const fromApi =
      discountPercentage == null || discountPercentage === ''
        ? NaN
        : Number(String(discountPercentage).replace(/%/g, ''));
    const computed = Math.round(((originalPrice - current) / originalPrice) * 100);
    discountPercent = Number.isFinite(fromApi) ? Math.round(fromApi) : computed;
    if (discountPercent >= 1 && originalPrice > current) {
      hasRealDiscount = true;
    } else {
      originalPrice = null;
      discountPercent = 0;
    }
  }

  const minDisc = Math.max(0, Number(minDiscount) || 0);
  if (minDisc > 0 && (!hasRealDiscount || discountPercent < minDisc)) return null;

  return {
    originalPrice: hasRealDiscount ? originalPrice : Math.round(current * 100) / 100,
    currentPrice: Math.round(current * 100) / 100,
    discountPercent: hasRealDiscount ? discountPercent : 0,
    hasRealDiscount
  };
}

/**
 * Rows written by the old fallback stored discount 10 or 15 and
 * original = current / (1 - discount/100). Banggood used a flat 28% and price * 1.3.
 * Rows tagged has_real_discount are left alone so a later real import is not wiped.
 */
export function isFabricatedStoredDiscount(row) {
  if (Number(row?.has_real_discount) === 1) return false;
  const discount = Math.round(Number(row?.discount_percent) || 0);
  const current = Number(row?.current_price);
  const original = Number(row?.original_price);
  if (!Number.isFinite(current) || current <= 0) return false;
  if (!Number.isFinite(original) || original <= current) return false;

  if (discount === 28) {
    return Math.abs(original - current * 1.3) <= Math.max(0.05, current * 0.02);
  }

  if (discount !== 10 && discount !== 15) return false;

  const implied = current / (1 - discount / 100);
  return Math.abs(original - implied) <= Math.max(0.05, implied * 0.005);
}

export function clearFabricatedDiscounts(db, rows) {
  let cleared = 0;
  let deactivatedSamples = 0;
  for (const row of rows) {
    if (String(row.ebay_item_id || '').startsWith('sample-')) {
      db.run(
        'UPDATE deals SET is_active = 0, discount_percent = 0, has_real_discount = 0, original_price = current_price WHERE id = ?',
        [row.id]
      );
      deactivatedSamples++;
      continue;
    }
    if (!isFabricatedStoredDiscount(row)) continue;
    db.run(
      'UPDATE deals SET original_price = current_price, discount_percent = 0, has_real_discount = 0 WHERE id = ?',
      [row.id]
    );
    cleared++;
  }
  return { cleared, deactivatedSamples };
}
