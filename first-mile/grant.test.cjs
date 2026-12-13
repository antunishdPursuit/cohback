const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('./grant.js');

const take = (s, action, changes = {}) => m.apply(s, { ...m.request(s, action), ...changes });
const path = (...actions) => actions.reduce((s, action) => take(s, action), m.initial());
const access = path('fund', 'enroll');
const delivered = take(access, 'submit');
const late = take(delivered, 'wait');
const approved = take(delivered, 'approve');

test('operator pays 5 before travel, without delivery', () => {
  const funded = path('fund');
  assert.equal(m.balances(funded).committed, 85);
  assert.deepEqual(m.request(funded, 'enroll'),
    { action: 'enroll', actor: 'Program operator', to: 'Learner A', amount: 5 });
  assert.equal(access.hour, 9);
  assert.equal(m.balances(access).paid, 5);
  assert.throws(() => take(access, 'approve'), /unavailable/);
  assert.throws(() => take(access, 'confirm'), /unavailable/);
});

test('on-time review reserves until confirmation, then pays only once', () => {
  assert.equal(delivered.phase, 'pending');
  assert.equal(approved.phase, 'approved');
  assert.equal(approved.approvedBy, m.mentor);
  assert.equal(m.balances(approved).reserved, 80);
  assert.equal(m.balances(approved).paid, 5);
  assert.throws(() => take(approved, 'approve'), /unavailable/);
  const paid = take(approved, 'confirm');
  assert.equal(m.balances(paid).paid, 85);
  assert.equal(paid.phase, 'confirmed');
  assert.throws(() => take(paid, 'confirm'), /unavailable/);
  assert.throws(() => take(access, 'enroll'), /unavailable/);
});

test('only Jo before day 3 at 17:00, only Mina at and after that instant', () => {
  assert.equal(m.time(late.hour), 'Day 3, 17:00');
  for (const hour of [64, 65, 66]) {
    const s = { ...delivered, hour };
    assert.equal(take(s, 'approve').approvedBy, hour < 65 ? m.mentor : m.reviewer);
    assert.throws(() => take(s, 'approve', { actor: hour < 65 ? m.reviewer : m.mentor }), /role/);
  }
  assert.equal(m.balances(late).reserved, 80);
  assert.throws(() => take(late, 'confirm'), /unavailable/);
  assert.equal(m.balances(take(take(late, 'approve'), 'confirm')).paid, 85);
});

test('early withdrawal makes 95 refundable, learner keeps access', () => {
  const left = take(access, 'withdraw');
  assert.deepEqual(m.balances(left),
    { total: 100, paid: 5, committed: 0, reserved: 0, unused: 0, refundable: 95, refunded: 0 });
  const closed = take(left, 'refund');
  assert.equal(m.balances(closed).refunded, 95);
  assert.equal(m.balances(closed).paid, 5);
  assert.throws(() => take(closed, 'refund'), /unavailable/);
  assert.throws(() => take(left, 'submit'), /unavailable/);
});

test('withdrawal after delivery, handoff or approval preserves all earned pay', () => {
  for (const s of [delivered, late, approved, take(late, 'approve')]) {
    const left = take(s, 'withdraw');
    assert.equal(m.balances(left).reserved, 80);
    assert.equal(m.balances(left).refundable, 0);
    assert.throws(() => take(left, 'refund'), /unavailable/);
    const reviewed = left.phase === 'approved' ? left : take(left, 'approve');
    assert.equal(m.balances(take(reviewed, 'confirm')).paid, 85);
  }
});

test('recipient and quantity are fixed on both payments and the refund', () => {
  for (const [s, op, qty, to] of [[path('fund'), 'enroll', 5, 'Learner A'],
    [approved, 'confirm', 80, 'Learner A'], [take(access,'withdraw'), 'refund', 95, 'Sponsor']]) {
    assert.equal(m.request(s, op).to, to);
    assert.equal(m.request(s, op).amount, qty);
    assert.throws(() => take(s, op, { to: 'Other' }), /fixed/);
    for (const amount of [0, qty - 1, qty + 1]) assert.throws(() => take(s, op, { amount }), /fixed/);
  }
});

test('every reachable transition conserves funding and rejects the wrong role', () => {
  function walk(s) {
    const b = m.balances(s);
    assert.equal(b.paid + b.committed + b.reserved + b.unused + b.refundable + b.refunded, b.total);
    assert.equal(b.total, s.phase === 'start' ? 0 : 100);
    if (!['unused', 'confirmed'].includes(s.phase)) assert.throws(() => take(s, 'refund'), /unavailable/);
    const choices = m.actions(s);
    if (!choices.length) assert.equal(b.paid + b.refunded, 100);
    for (const op of choices) {
      assert.throws(() => take(s, op, { actor: 'Unassigned' }), /role/);
      const next = take(s, op);
      assert(next.hour >= s.hour);
      assert(m.balances(next).paid >= b.paid);
      walk(next);
    }
  }
  for (const site of Object.keys(m.workshops)) walk(m.initial(site));
});

test('only the four configured workshop locations are available', () => {
  assert.deepEqual(Object.keys(m.workshops), ['buenosAires', 'montevideo', 'lisbon', 'madrid']);
  assert.throws(() => m.initial('unknown'), /Unsupported/);
});

for (const [site, fare, unused] of [
  ['buenosAires', 5, 15], ['montevideo', 6, 14], ['lisbon', 5, 15], ['madrid', 6, 14],
]) {
  test(site + ' locks its fare, protects earned pay and refunds only the remainder', () => {
    const funded = take(m.initial(site), 'fund');
    assert(Object.isFrozen(funded));
    assert.equal(m.balances(funded).committed, 80 + fare);
    assert.equal(m.balances(funded).unused, unused);
    assert.throws(() => take(funded, 'enroll', { site: 'other' }), /location/);
    assert.throws(() => take(funded, 'enroll', { amount: 11 - fare }), /fixed/);
    const paid = take(funded, 'enroll');
    assert.equal(m.balances(paid).paid, fare);
    assert.throws(() => take(paid, 'enroll'), /unavailable/);
    const left = take(take(paid, 'withdraw'), 'refund');
    assert.equal(m.balances(left).refunded, unused + 80);
    assert.equal(m.balances(left).paid, fare);
    const pending = take(paid, 'submit');
    for (const review of [pending, take(pending, 'wait')]) {
      const reserved = take(review, 'withdraw');
      assert.equal(m.balances(reserved).reserved, 80);
      assert.equal(m.balances(reserved).unused, unused);
      assert.throws(() => take(reserved, 'refund'), /unavailable/);
      const confirmed = take(take(reserved, 'approve'), 'confirm');
      assert.equal(m.balances(confirmed).refundable, unused);
      assert.throws(() => take(confirmed, 'refund', { amount: unused + 80 }), /fixed/);
      const closed = take(confirmed, 'refund');
      assert.equal(m.balances(closed).paid, 80 + fare);
      assert.equal(m.balances(closed).refunded, unused);
      assert.throws(() => take(closed, 'refund'), /unavailable/);
    }
  });
}
