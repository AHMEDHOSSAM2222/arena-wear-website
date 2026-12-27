// Only use thresholds explicitly configured for this store.
export function shippingFee(subtotal, price, threshold) {
  return Number.isFinite(threshold) && threshold > 0 && subtotal >= threshold ? 0 : Number(price)
}
