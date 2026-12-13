'use strict';

// Hours from the start of day one. The deadline belongs to the program reviewer.
const firstMile = (() => {
  const deadline = 65;
  const recipient = 'Learner A';
  const mentor = 'Jo · mentor';
  const reviewer = 'Mina · program reviewer';
  const program = 'Program operator';
  const sponsor = 'Sponsor';
  const roles = { fund: sponsor, enroll: program, submit: recipient, wait: 'Clock',
    confirm: 'Simulation', withdraw: recipient, refund: sponsor };
  const prices = { enroll: 20, confirm: 80, refund: 80 };
  const initial = () => ({ hour: 8, phase: 'start', withdrawn: false, approvedBy: null, log: [] });
  const time = hour => 'Day ' + (1 + Math.floor(hour / 24)) + ', ' +
    String(hour % 24).padStart(2, '0') + ':00';
  const assigned = s => s.hour < deadline ? mentor : reviewer;

  function balances(s) {
    const { phase } = s;
    const funded = phase !== 'start';
    return {
      total: funded ? 100 : 0,
      paid: phase === 'confirmed' ? 100 : !funded || phase === 'committed' ? 0 : 20,
      committed: phase === 'committed' ? 100 : phase === 'enrolled' ? 80 : 0,
      reserved: ['pending', 'approved'].includes(phase) ? 80 : 0,
      refundable: phase === 'unused' ? 80 : 0,
      refunded: phase === 'refunded' ? 80 : 0,
    };
  }

  function actions(s) {
    const next = {
      start: ['fund'], committed: ['enroll'], enrolled: ['submit', 'withdraw'],
      pending: s.hour < deadline ? ['approve', 'wait'] : ['approve'],
      approved: ['confirm'], confirmed: [], unused: ['refund'], refunded: [],
    }[s.phase];
    if (!s.withdrawn && ['pending', 'approved'].includes(s.phase)) next.push('withdraw');
    return next;
  }

  function request(s, action) {
    const actor = action === 'approve' ? assigned(s) : roles[action];
    if (!Object.hasOwn(prices, action)) return { action, actor };
    return { action, actor, to: action === 'refund' ? sponsor : recipient, amount: prices[action] };
  }

  function apply(s, event) {
    const { action } = event;
    if (!actions(s).includes(action)) throw new Error('Action unavailable in this phase.');
    const expected = request(s, action);
    if (event.actor !== expected.actor) throw new Error('Wrong role for this time.');
    if (event.to !== expected.to || event.amount !== expected.amount)
      throw new Error('The recipient and amount are fixed.');

    const next = { ...s };
    let note;
    switch (action) {
      case 'fund':
        next.phase = 'committed';
        note = 'Committed 20 for access and 80 for the project.';
        break;
      case 'enroll':
        next.hour = 9;
        next.phase = 'enrolled';
        note = 'Verified enrollment and paid 20 to Learner A before the 10:00 expense.';
        break;
      case 'submit':
        next.hour = 34;
        next.phase = 'pending';
        note = 'Delivered a tested signup form. Reserved 80 for review.';
        break;
      case 'wait':
        next.hour = deadline;
        note = 'Jo missed the deadline. Mina takes over. All 80 stay reserved.';
        break;
      case 'approve':
        next.phase = 'approved';
        next.approvedBy = event.actor;
        note = 'Reviewed the form and its test, approved and released 80 for confirmation.';
        break;
      case 'confirm':
        next.phase = 'confirmed';
        note = 'Confirmed 80 to Learner A. Both payments are complete.';
        break;
      case 'withdraw':
        next.withdrawn = true;
        if (s.phase === 'enrolled') next.phase = 'unused';
        note = next.phase === 'unused'
          ? 'Withdrew before delivery. The learner keeps 20. Only 80 became refundable.'
          : 'Withdrew after delivery. The learner keeps 20 and 80 remain reserved.';
        break;
      case 'refund':
        next.phase = 'refunded';
        note = 'Returned the unused 80 to the sponsor. No learner payment was reversed.';
        break;
    }
    const b = balances(next);
    if (b.total !== b.paid + b.committed + b.reserved + b.refundable + b.refunded)
      throw new Error('Unbalanced grant.');
    next.log = [...s.log, { hour: next.hour, actor: event.actor, note }];
    return next;
  }

  return { initial, balances, actions, request, apply, assigned, time, deadline, mentor, reviewer };
})();

if (typeof module !== 'undefined') module.exports = firstMile;
