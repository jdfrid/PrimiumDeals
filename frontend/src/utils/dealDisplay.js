/** True only when the stored original price is higher than the current price. */
export function hasDisplayedDiscount(deal) {
  const discount = Number(deal?.discount_percent) || 0;
  const original = Number(deal?.original_price);
  const current = Number(deal?.current_price);
  return discount > 0 && Number.isFinite(original) && Number.isFinite(current) && original > current;
}
