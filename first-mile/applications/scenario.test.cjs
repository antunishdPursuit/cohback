const test = require('node:test');
const assert = require('node:assert/strict');
const create = require('./scenario.js');

function request(s, action) {
  return s.snapshot().requests.find(r => r.action === action);
}

for (const shared of [true, false]) {
  test((shared ? 'shared handoff' : 'organizer on time') + ' binds selection, grant and refund', () => {
    const s = create();
    const mode = shared ? 'shared' : 'organizer';
    assert.throws(() => s.act({ action: 'enroll' }), /selection/);
    assert.throws(() => s.fund('sponsor', false, null, mode, 'UYU'), /fictional/);
    s.fund('sponsor', true, 'forms', mode, 'outer');
    assert.equal(s.snapshot().balances.committed, 86);
    assert.equal(s.snapshot().balances.unused, 14);
    assert.throws(() => s.fund('sponsor', false, null, mode, 'center'));
    assert.equal(s.publish('organizer').mode, mode);
    s.review('organizer', 1, true);
    if (shared) {
      s.revisit('sponsor', 'B');
      s.confirm('organizer', 'B');
      assert.equal(s.snapshot().recipient, null);
      assert.throws(() => s.act({ action: 'enroll' }), /selection/);
      s.confirm('sponsor', 'B');
    } else {
      assert.throws(() => s.confirm('sponsor', 'A'));
      s.confirm('organizer', 'A');
    }
    const who = shared ? 'Student B' : 'Student A';
    const take = action => {
      const r = request(s, action);
      assert.equal(r.workshop, s.workshop);
      for (const change of [{ actor: 'Other' }, { workshop: 'Other' }, { amount: 101 }, { to: 'Other' }])
        assert.throws(() => s.act({ ...r, ...change }));
      const next = s.act(r);
      assert.throws(() => s.act(r));
      assert.equal(next.recipient, who);
      return next;
    };
    assert.equal(request(s, 'enroll').to, who);
    assert.equal(take('enroll').balances.paid, 6);
    assert.equal(s.snapshot().hour, 9);
    assert.equal(request(s, 'submit').actor, who);
    assert.equal(take('submit').balances.reserved, 80);
    assert.throws(() => s.act({ workshop: s.workshop, action: 'refund' }), /unavailable/);
    assert.throws(() => s.act({ ...request(s, 'approve'), actor: 'Mina · program reviewer' }));
    if (shared) {
      assert.equal(take('wait').hour, 65);
      assert.throws(() => s.act({ ...request(s, 'approve'), actor: 'Jo · mentor' }));
    }
    assert.equal(take('approve').approvedBy, shared ? 'Mina · program reviewer' : 'Jo · mentor');
    assert.equal(request(s, 'confirm').to, who);
    assert.equal(take('confirm').balances.paid, 86);
    assert.equal(take('refund').balances.refunded, 14);
    assert.deepEqual(s.snapshot().requests, []);
  });
}

for (const band of ['center', 'outer']) {
  test(band + ' trip survives early withdrawal and the remaining funds return once', () => {
    const s = create();
    const fare = band === 'outer' ? 6 : 5;
    s.fund('sponsor', false, null, 'organizer', band);
    s.publish('organizer');
    s.review('organizer', 0, true);
    s.confirm('organizer', 'A');
    const enroll = request(s, 'enroll');
    assert.equal(s.act(enroll).balances.paid, fare);
    assert.equal(s.act(request(s, 'withdraw')).balances.refundable, 100 - fare);
    const refund = request(s, 'refund');
    assert.equal(s.act(refund).balances.refunded, 100 - fare);
    for (const stale of [enroll, refund]) assert.throws(() => s.act(stale), /unavailable/);
  });
}
