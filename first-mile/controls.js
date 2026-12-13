'use strict';

const labels = {
  fund: 'Commit 100 test units',
  submit: 'Deliver form and test', wait: 'Simulate a missed deadline',
  approve: 'Approve work · 80 stays reserved', confirm: 'Confirm payment of 80',
  withdraw: 'Withdraw as learner',
};

// A new action can appear under the pointer during a role change.
// Absorb only nearby repeats, extending the interval for each tap in a burst.
// The non-focusable target leaves other controls and keyboard input available.
document.addEventListener('click', click => {
  if (!click.detail || !click.target.closest('.step button')) return;
  const spot = document.createElement('span');
  spot.className = 'repeat-spot';
  spot.setAttribute('aria-hidden', 'true');
  spot.style.left = click.clientX + 'px';
  spot.style.top = click.clientY + 'px';
  let expiry;
  function extend() {
    clearTimeout(expiry);
    expiry = setTimeout(() => spot.remove(), 500);
  }
  spot.addEventListener('click', extend);
  document.body.append(spot);
  extend();
}, true);

function renderGrantActions(choices, requests, handle, showRoles = false) {
  choices.replaceChildren();
  for (const event of requests) {
    const button = document.createElement('button');
    button.type = 'button';
    const { action, actor } = event;
    const title = labels[action] ?? (action === 'enroll'
      ? 'Verify enrollment and pay ' + event.amount : 'Refund unused ' + event.amount);
    button.textContent = showRoles ? actor + ' · ' + title : title;
    if (action === 'confirm') {
      const label = document.createElement('label');
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.autocomplete = 'off';
      label.append(check, ' I checked the payment of ' + event.amount + ' to ' + event.to + '.');
      button.disabled = true;
      check.onchange = () => { button.disabled = !check.checked; };
      choices.append(label);
    }
    button.addEventListener('click', () => {
      if (button.disabled || !button.isConnected) return;
      handle(event);
    });
    choices.append(button);
  }
}
