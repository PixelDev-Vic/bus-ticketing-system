// Fare and refund rules used by both the server and the React pages, so prices shown always match prices charged.

export const DISCOUNT_RATE = 0.2 // C2: Student / Senior / PWD get 20% off
export const REFUND_RATE = 0.8 // C3: 80% refund when cancelled 24+ hours before departure
export const REFUND_HOURS = 24

const round2 = (n) => Math.round(n * 100) / 100

export function fareFor(baseFare, discountType) {
  const base = Number(baseFare)
  return round2(discountType && discountType !== 'none' ? base * (1 - DISCOUNT_RATE) : base)
}

export function refundFor(amountPaid, departureAt, now = new Date()) {
  const hoursLeft = (new Date(departureAt).getTime() - now.getTime()) / 36e5
  return hoursLeft >= REFUND_HOURS ? round2(Number(amountPaid) * REFUND_RATE) : 0
}
