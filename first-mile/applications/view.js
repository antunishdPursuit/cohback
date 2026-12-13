'use strict';
const el = id => document.getElementById(id);
const put = (id, text) => { el(id).textContent = text; };
const session = workshopScenario();
put('workshop', session.workshop);
for (const band of ['outer', 'center']) {
  const title = band === 'outer' ? 'Outer area' : 'City center';
  el('band').add(new Option(title + ' · ' + session.trips[band] + ' test units', band));
}
el('band').value = 'outer';
el('band').onchange = () => {
  const fare = session.trips[el('band').value];
  put('trip', el('band').selectedOptions[0].text.split(' · ')[0] + ' round trip · 100 test units · ' + fare + ' for travel before the 10:00 workshop · 80 for work · ' +
    (20 - fare) + ' unused until close. All fares are fictional.');
};
el('band').onchange();

function ledger(state) {
  el('ledger').hidden = false;
  for (const [id, amount] of Object.entries(state.balances)) put(id, amount);
}
let policy;
for (const [key, title] of Object.entries(applications.events)) el('event').add(new Option(title, key));
applications.plans.forEach((text, index) => {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = 'plan';
  input.value = index;
  input.checked = index === 0;
  label.append(input, ' ' + text);
  el('plans').append(label);
});

const modes = { organizer: 'Organizer decides', shared: 'Shared decision' };
el('mode').value = 'organizer';
el('mode').onchange = () => put('rules', el('mode').value === 'shared'
  ? 'Organizer and sponsor each have one equal vote. Both must approve the same nominee. Disagreement pauses selection.'
  : 'The organizer verifies, ranks and confirms. The sponsor funds and sees the result without a vote.');
el('mode').onchange();
el('prefer').checked = false;
el('prefer').onchange = () => {
  el('events').hidden = el('event').disabled = !el('prefer').checked;
};
el('fund').onclick = () => {
  const draft = session.fund('sponsor', el('prefer').checked, el('event').value, el('mode').value, el('band').value);
  el('band').disabled = true;
  ledger(session.snapshot());
  put('policy', 'Funded · ' + modes[draft.mode] + ' · ' + (draft.event ? applications.events[draft.event] : 'Participation preference off'));
  el('mode').disabled = el('prefer').disabled = el('event').disabled = true;
  el('fund').hidden = true;
  el('publish').hidden = false;
  el('publish').focus();
};
el('publish').onclick = () => {
  policy = session.publish('organizer');
  put('policy', 'Locked · ' + modes[policy.mode] + ' · ' + (policy.event ? applications.events[policy.event] : 'Participation preference off'));
  el('prefer').disabled = el('event').disabled = el('publish').disabled = true;
  el('setup').hidden = true;
  el('apply').hidden = false;
  el('student').focus();
};

function card(row, index) {
  const article = document.createElement('article');
  article.className = 'sheet';
  function add(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    article.append(node);
  }
  const tier = ['Starter', 'Partial fit', 'Strong fit'][row.tier];
  add('h3', (row.canWork ? '#' + (index + 1) + ' · ' : '') + 'Student ' + row.id);
  add('strong', row.canWork ? 'Available · ' + tier + ' · ' + row.tier + '/2' : 'Unavailable · Outside the ranking');
  add('p', row.text);
  if (row.canWork) {
    add('p', (row.build ? 'Build step included. ' : 'Missing build step. ') +
      (row.check ? 'Test case included.' : 'Missing a specific test case.'));
    add('p', !policy.event ? 'Preference off. Ties follow demo order.' : row.priority
      ? 'Verified participation gives priority in this tier only.'
      : 'No verified signal. Eligible in regular demo order.');
  } else add('p', 'Cannot meet the Friday deadline. No fit or participation score applied.');
  return article;
}

el('review').onclick = () => {
  const plan = Number(document.querySelector('input[name=plan]:checked').value);
  const rows = session.review('organizer', plan, el('available').checked);
  const [first, second] = rows.filter(row => row.canWork);
  put('summary', 'Recommended · Student ' + first.id + ' · ' + policy.pay + ' test units');
  put('waitlist', 'Next on waitlist · Student ' + second.id);
  put('confirm', 'Organizer · Confirm Student ' + first.id);
  el('confirm').value = first.id;
  put('verification', !policy.event ? 'The ranking ignores all event records.' :
    'The organizer counts a completed check-in and verified remote participation equally. Each student can receive one signal.');
  el('cards').replaceChildren(...rows.map(card));
  el('apply').hidden = true;
  el('reviewed').hidden = el('decision').hidden = false;
  if (policy.mode === 'shared') {
    el('confirm').hidden = true;
    el('shared').hidden = false;
    put('decider', 'Shared decision · Simulated roles');
    el('actor').onchange = () => showVotes(session.sharedStatus());
    showVotes(session.sharedStatus());
  }
  el('outcome').focus();
};

function showVotes(state) {
  const actor = el('actor').value;
  put('outcome', state.disputed ? 'Disagreement pending' : 'Awaiting approval');
  put('summary', 'Nominee · Student ' + state.nominee + ' · ' + policy.pay + ' test units');
  put('waitlist', 'Next on waitlist · Student ' + state.waitlist);
  put('ballots', ['organizer', 'sponsor'].map(role => {
    const vote = state.votes[role];
    return role + ' · ' + (!vote ? 'pending' : vote === 'disagree' ? 'disagrees' : 'Student ' + vote);
  }).join(' / '));
  const controls = el('votes');
  controls.classList.toggle('disputed', state.disputed);
  controls.replaceChildren();
  function action(text, run) {
    const button = document.createElement('button');
    button.textContent = text;
    button.onclick = () => {
      const result = run();
      if (result.selected) return finish(result);
      showVotes(result);
      el('outcome').focus();
    };
    controls.append(button);
  }
  if (!state.disputed && state.pending.includes(actor)) {
    action('Approve Student ' + state.nominee, () => session.confirm(actor, state.nominee));
    action('Disagree', () => session.confirm(actor, 'disagree'));
  }
  for (const id of state.candidates) {
    if (!state.disputed && id === state.nominee) continue;
    action('Revisit Student ' + id + ' and clear votes', () => session.revisit(actor, id));
  }
  put('receipt', state.disputed ? 'Selection paused. Revisit a nominee to clear both votes.'
    : 'Still needed · ' + state.pending.join(' and ') + '. Switch roles to record each decision.');
}

el('confirm').onclick = () => finish(session.confirm('organizer', el('confirm').value));
function finish(choice) {
  el('shared').hidden = true;
  put('outcome', 'Selection confirmed');
  put('summary', 'Selected · Student ' + choice.selected + ' · ' + choice.pay + ' test units');
  put('receipt', (policy.mode === 'shared' ? 'Organizer and sponsor approved ' : 'Organizer approved ') +
    'Student ' + choice.selected + '. Simulated payments only.');
  el('ranking').hidden = true;
  el('payment').hidden = el('activity').hidden = false;
  payment(session.snapshot(), false);
  el('confirm').hidden = true;
  el('outcome').focus();
}
el('reset').onclick = () => location.reload();

function payment(state, focus = true) {
  const { balances, recipient, phase, history, time, approvedBy } = state;
  const titles = {
    committed: 'Verify enrollment', enrolled: 'Travel paid before attendance',
    pending: 'Project pending review', approved: 'Approved by ' + approvedBy,
    confirmed: 'Project payment confirmed', unused: 'Left before delivery',
    settled: 'Workshop settled', refunded: 'Workshop closed',
  };
  ledger(state);
  put('clock', time + ' · ' + recipient);
  put('stage', titles[phase]);
  const balance = recipient + ' received ' + balances.paid + ' test units. ';
  const withdrawal = state.withdrawn ? 'Withdrawal recorded. ' : '';
  const review = state.hour < firstMile.deadline
    ? 'Jo reviews before day 3 at 17:00.'
    : 'Mina is now the program reviewer.';
  const messages = {
    committed: 'Verify enrollment to pay ' + state.fare + ' before the workshop.',
    enrolled: 'The learner keeps the fare even if they withdraw.',
    pending: '80 reserved. ' + review,
    approved: '80 reserved, awaiting confirmation by the simulated payment operator.',
  };
  const closing = balances.refunded ? balances.refunded + ' returned to the sponsor.'
    : balances.refundable + ' available to refund.';
  put('paymentStatus', balance + withdrawal + (messages[phase] || closing));
  el('history').replaceChildren(...history.reverse().map(row => {
    const item = document.createElement('li');
    const meta = document.createElement('strong');
    meta.textContent = firstMile.time(row.hour) + ' · ' + row.actor;
    item.append(meta, row.note);
    return item;
  }));
  renderGrantActions(el('choices'), state.requests, event => payment(session.act(event)), true);
  if (focus) el('stage').focus();
}
