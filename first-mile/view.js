'use strict';

const byId = id => document.getElementById(id);
const put = (id, value) => { byId(id).textContent = value; };
let state = firstMile.initial();
const project = {
  start: 'Awaiting funding', committed: 'Committed', enrolled: 'Committed',
  pending: 'Pending review', approved: 'Approved · awaiting confirmation',
  confirmed: 'Confirmed', unused: 'Unallocated', refunded: 'Refunded',
};
const labels = {
  fund: 'Commit 100 test units', enroll: 'Verify enrollment and pay 20',
  submit: 'Deliver form and test', wait: 'Simulate a missed deadline',
  approve: 'Approve and release 80', confirm: 'Confirm payment of 80',
  withdraw: 'Withdraw as learner', refund: 'Refund unused 80',
};
const steps = {
  start: ['Fund the grant', 'Set aside 20 for travel and 80 for the project. Both go to Learner A.'],
  committed: ['Cover the first expense', 'Verify enrollment now. No completed project is required.'],
  enrolled: ['Access paid', 'Deliver the agreed work, or leave before delivery to see what can be returned.'],
  pending: ['Review the deliverable', 'The form works and its test passes. Approve now or let the review deadline pass.'],
  late: ['Review after handoff', 'Jo missed the deadline. Mina can now review the form and passing test. The 80 stay reserved.'],
  approved: ['Confirm the release', 'Approval is recorded. The 80 remain reserved until the simulated payment is confirmed.'],
  confirmed: ['Both payments confirmed', 'Learner A received 20 for access and 80 for delivery. No second release is available.'],
  unused: ['Return the unused amount', 'No project was delivered. Only the 80 project units can be refunded.'],
  refunded: ['Grant closed', 'Learner A keeps the 20 access payment. The sponsor received the unused 80.'],
};

function render(focus = false) {
  const { phase, hour, withdrawn, approvedBy, log } = state;
  const funds = firstMile.balances(state);
  const next = firstMile.actions(state);
  const late = phase === 'pending' && hour >= firstMile.deadline;
  const [title, hint] = steps[late ? 'late' : phase];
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
    button.textContent = labels[action];
    const event = firstMile.request(state, action);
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
