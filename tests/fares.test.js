import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fareFor, refundFor } from '../shared/fares.js'

test('discounted fares are 20% off, regular fares unchanged', () => {
  assert.equal(fareFor(150, 'none'), 150)
  assert.equal(fareFor(150, 'student'), 120)
  assert.equal(fareFor('85.00', 'senior'), 68)
  assert.equal(fareFor(85, 'pwd'), 68)
})

test('refund is 80% at exactly 24 hours before departure, nothing just under', () => {
  const now = new Date('2026-12-02T08:00:00Z')
  assert.equal(refundFor(150, '2026-12-03T08:00:00Z', now), 120)
  assert.equal(refundFor(150, '2026-12-03T07:59:00Z', now), 0)
  assert.equal(refundFor(153, '2026-12-10T08:00:00Z', now), 122.4)
})
