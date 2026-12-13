'use strict';

const byId = id => document.getElementById(id);
const put = (id, value) => { byId(id).textContent = value; };
let state = firstMile.initial();
const project = {
  start: 'Awaiting funding', committed: 'Committed', enrolled: 'Committed',
  pending: 'Pending review', approved: 'Approved · awaiting confirmation',
  confirmed: 'Confirmed', settled: 'Confirmed', unused: 'Unallocated', refunded: 'Refunded',
};
const labels = {
  fund: 'Commit 100 test units',
  submit: 'Deliver form and test', wait: 'Simulate a missed deadline',
  approve: 'Approve and release 80', confirm: 'Confirm payment of 80',
  withdraw: 'Withdraw as learner',
};
const steps = {
  start: ['Fund the grant', 'Set aside 5 for travel and 80 for the project. Hold 15 unused until close.'],
  committed: ['Cover the first expense', 'Verify enrollment now. No completed project is required.'],
  enrolled: ['Access paid', 'Deliver the agreed work, or leave before delivery to see what can be returned.'],
  pending: ['Review the deliverable', 'The form works and its test passes. Approve now or let the review deadline pass.'],
  late: ['Review after handoff', 'Jo missed the deadline. Mina can now review the form and passing test. The 80 stay reserved.'],
  approved: ['Confirm the release', 'Approval is recorded. The 80 remain reserved until the simulated payment is confirmed.'],
  confirmed: ['Both payments confirmed', 'Return only the unused balance. Both learner payments are final.'],
  settled: ['Grant closed', 'Both payments are confirmed. The unused balance went back to the sponsor.'],
  unused: ['Return the unused amount', 'No project was delivered. Return the project allocation and unused balance.'],
  refunded: ['Grant closed', 'Learner A keeps the fare. The sponsor received all unused units.'],
};

function render(focus = false) {
  const { phase, hour, withdrawn, approvedBy, log } = state;
  const funds = firstMile.balances(state);
  const next = firstMile.actions(state);
  const late = phase === 'pending' && hour >= firstMile.deadline;
  const [title, hint] = steps[late ? 'late' : phase];
  put('fare', firstMile.fare);
  put('clock', firstMile.time(hour));
  put('person', 'Learner A · ' + (withdrawn ? 'Withdrawn' : funds.paid ? 'Enrolled' : 'Awaiting enrollment'));
  put('access', funds.paid ? 'Paid · kept by learner' : project[phase]);
  put('project', project[phase]);
  put('review', approvedBy ? 'Approved by ' + approvedBy :
    phase === 'pending' ? 'Assigned to ' + firstMile.assigned(state) : '');
  for (const [key, value] of Object.entries(funds)) put(key, value);
  put('role', next.length ? firstMile.request(state, next[0]).actor : 'Complete');
  put('step-title', title);
  put('hint', withdrawn && funds.reserved ? 'Withdrawal leaves the earned 80 reserved. ' + hint : hint);

  const choices = byId('choices');
  choices.replaceChildren();
  for (const action of next) {
    const button = document.createElement('button');
    button.type = 'button';
    const event = firstMile.request(state, action);
    button.textContent = labels[action] ?? (action === 'enroll'
      ? 'Verify enrollment and pay ' + event.amount : 'Refund unused ' + event.amount);
    button.addEventListener('click', () => {
      state = firstMile.apply(state, event);
      render(true);
    }, { once: true });
    choices.append(button);
  }

  byId('empty').hidden = log.length > 0;
  byId('log').replaceChildren(...log.slice().reverse().map(entry => {
    const item = document.createElement('li');
    const meta = document.createElement('strong');
    meta.textContent = firstMile.time(entry.hour) + ' · ' + entry.actor;
    item.append(meta, entry.note);
    return item;
  }));
  if (focus) byId('step-title').focus();
}

byId('reset').addEventListener('click', () => {
  state = firstMile.initial();
  render(true);
});
render();
