'use strict';

const labels = {
  fund: 'Commit 100 test units',
  submit: 'Deliver form and test', wait: 'Simulate a missed deadline',
  approve: 'Approve work · 80 stays reserved', confirm: 'Confirm payment of 80',
  withdraw: 'Withdraw as learner',
};

// A rendered step can put a different role's control under the same pointer.
// Briefly shield the new controls from repeated taps. Keyboard activation stays immediate.
const panel = document.querySelector('.step');
panel.addEventListener('click', click => {
  if (!click.detail) return;
  if (panel.classList.contains('changing-step')) {
    click.preventDefault();
    click.stopImmediatePropagation();
    return;
  }
  if (click.target.closest('button')) {
    panel.classList.add('changing-step');
    setTimeout(() => panel.classList.remove('changing-step'), 500);
  }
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
