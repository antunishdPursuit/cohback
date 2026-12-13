const { test } = require('node:test');
const assert = require('node:assert/strict');
const app = require('./selection.js');

function run(event, plan = 0, available = true) {
  const s = app.session();
  s.fund('sponsor', Boolean(event), event);
  const policy = s.publish('organizer');
  const rows = s.review('organizer', plan, available);
  return { policy, rows, order: rows.filter(r => r.canWork).map(r => r.id).join(''), result: s.confirm('organizer', 'A') };
}

test('off by default, no attendance used, ties keep fixture order', () => {
  const s = app.session();
  s.fund('sponsor');
  assert.deepEqual(s.publish('organizer'), { event: null, pay: 80, mode: 'organizer' });
  assert(s.review('organizer', 0, true).every(r => !r.priority));
  assert.equal(run().order, 'ABCDEF');
  assert.deepEqual(s.confirm('organizer', 'A'), { selected: 'A', waitlist: 'B', pay: 80 });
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
  assert.throws(() => s.review('organizer', 0, true));
  assert.throws(() => s.fund('sponsor', true, 'unknown'));
  s.fund('sponsor', true, 'forms');
  const policy = s.publish('organizer');
  assert(Object.isFrozen(policy));
  assert.throws(() => s.publish(false));
  assert.throws(() => s.confirm('organizer', 'A'));
  assert.throws(() => s.review('organizer', 5, true));
  const rows = s.review('organizer', 0, true);
  assert(Object.isFrozen(rows) && rows.every(Object.isFrozen));
  assert.throws(() => s.review('organizer', 1, true));
  assert.throws(() => s.publish(true, 'testing'));
  s.confirm('organizer', 'A');
  assert.throws(() => s.confirm('organizer', 'A'));
});

test('funding does not give the sponsor authority to rank or confirm', () => {
  const s = app.session();
  assert.throws(() => s.fund('student'));
  assert.throws(() => s.publish('organizer'));
  s.fund('sponsor');
  assert.throws(() => s.publish('sponsor'));
  s.publish('organizer');
  assert.throws(() => s.review('sponsor', 0, true));
  s.review('organizer', 0, true);
  for (const actor of ['sponsor', 'student', 'A', undefined]) assert.throws(() => s.confirm(actor, 'A'));
  assert.throws(() => s.confirm('organizer', 'G'));
  assert.deepEqual(s.confirm('organizer', 'A'), { selected: 'A', waitlist: 'B', pay: 80 });
});

function shared(plan = 1, available = true) {
  const s = app.session();
  const terms = s.fund('sponsor', true, 'forms', 'shared');
  assert.equal(terms.mode, 'shared');
  assert.equal(s.publish('organizer'), terms);
  assert.throws(() => s.fund('sponsor', false, null, 'organizer'));
  s.review('organizer', plan, available);
  return s;
}

test('shared decision needs two distinct approvals in either order', () => {
  for (const [one, two] of [['sponsor', 'organizer'], ['organizer', 'sponsor']]) {
    const s = shared();
    for (const actor of ['student', 'A', undefined]) assert.throws(() => s.confirm(actor, 'A'));
    const pending = s.confirm(one, 'A');
    assert.equal(pending.selected, null);
    assert.deepEqual(pending.pending, [two]);
    assert.throws(() => s.confirm(one, 'A'));
    assert.throws(() => s.confirm(one, 'B'));
    assert.deepEqual(s.confirm(two, 'A'), { selected: 'A', waitlist: 'B', pay: 80 });
    assert.throws(() => s.confirm(two, 'A'));
    assert.throws(() => s.revisit(one, 'B'));
  }
});

test('different candidates never combine, revisiting clears votes and updates waitlist', () => {
  const s = shared();
  s.confirm('organizer', 'A');
  const split = s.confirm('sponsor', 'B');
  assert(split.disputed);
  assert.equal(split.selected, null);
  assert.throws(() => s.confirm('sponsor', 'A'));
  assert.throws(() => s.revisit('student', 'B'));
  const changed = s.revisit('sponsor', 'B');
  assert.deepEqual(changed.pending, ['organizer', 'sponsor']);
  assert.equal(changed.waitlist, 'A');
  assert.equal(s.confirm('organizer', 'B').selected, null);
  assert.deepEqual(s.confirm('sponsor', 'B'), { selected: 'B', waitlist: 'A', pay: 80 });
});

test('one dissent pauses a single-nominee decision, no bypass by lower fit or unavailable nominees', () => {
  const s = shared(0);
  assert.throws(() => s.confirm('sponsor', 'C'));
  assert.throws(() => s.revisit('organizer', 'G'));
  assert.throws(() => shared(1, false).revisit('organizer', 'B'));
  assert(s.confirm('sponsor', 'disagree').disputed);
  assert.throws(() => s.confirm('organizer', 'A'));
  const reopened = s.revisit('organizer', 'A');
  assert.equal(reopened.pending.length, 2);
  assert.throws(() => app.session().fund('sponsor', false, null, 'unknown'));
});

test('changing a live nomination invalidates prior approval', () => {
  const s = shared();
  s.confirm('sponsor', 'A');
  assert.equal(s.revisit('organizer', 'B').pending.length, 2);
  assert.equal(s.confirm('organizer', 'B').selected, null);
  assert.equal(s.confirm('sponsor', 'B').selected, 'B');
});
