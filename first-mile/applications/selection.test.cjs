const { test } = require('node:test');
const assert = require('node:assert/strict');
const app = require('./selection.js');

function run(event, plan = 0, available = true) {
  const s = app.session();
  const policy = s.publish(Boolean(event), event);
  const rows = s.review(plan, available);
  return { policy, rows, order: rows.filter(r => r.canWork).map(r => r.id).join(''), result: s.confirm() };
}

test('off by default, no attendance used, ties keep fixture order', () => {
  const s = app.session();
  assert.deepEqual(s.publish(), { event: null, pay: 80 });
  assert(s.review(0, true).every(r => !r.priority));
  assert.equal(run().order, 'ABCDEF');
  assert.deepEqual(s.confirm(), { selected: 'A', waitlist: 'B', pay: 80 });
});

test('stronger newcomer stays first, in-person and remote count equally within a tier', () => {
  const { order, result, rows } = run('forms');
  assert.equal(order, 'ACDBEF');
  assert.deepEqual(result, { selected: 'A', waitlist: 'C', pay: 80 });
  assert.deepEqual(rows.filter(r => r.priority).map(r => r.id), ['C', 'D']);
  assert.equal(rows.find(r => r.id === 'B').tier, 1);
});

test('RSVP, incomplete check-in and self-report never count, only selected event applies', () => {
  for (const [event, ids] of [['forms', 'EF'], ['testing', 'CF']]) {
    const { rows } = run(event);
    for (const id of ids) {
      const row = rows.find(r => r.id === id);
      assert(row.canWork && !row.priority);
    }
  }
  assert.equal(run('testing').order, 'ADEBCF');
  assert.equal(run('testing').result.waitlist, 'D');
});

test('unavailable students never qualify, even with verified participation', () => {
  const { rows, order, result } = run('forms', 1, false);
  assert.equal(order, 'ACDEF');
  assert.equal(result.waitlist, 'C');
  assert(rows.filter(r => !r.canWork).every(r => r.tier === null && !r.priority));
});

test('beginner can improve fit without attendance, pay stays fixed', () => {
  for (const event of [null, 'forms', 'testing']) {
    const { result, rows } = run(event, 1);
    assert.equal(rows[1].tier, 2);
    assert.deepEqual(result, { selected: 'A', waitlist: 'B', pay: 80 });
  }
});

test('publish before review, immutable preferences, explicit one-time confirmation', () => {
  const s = app.session();
  assert.throws(() => s.review(0, true));
  assert.throws(() => s.publish(true, 'unknown'));
  const policy = s.publish(true, 'forms');
  assert(Object.isFrozen(policy));
  assert.throws(() => s.publish(false));
  assert.throws(() => s.confirm());
  assert.throws(() => s.review(5, true));
  const rows = s.review(0, true);
  assert(Object.isFrozen(rows) && rows.every(Object.isFrozen));
  assert.throws(() => s.review(1, true));
  assert.throws(() => s.publish(true, 'testing'));
  s.confirm();
  assert.throws(() => s.confirm());
});
