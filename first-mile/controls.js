'use strict';

const labels = {
  fund: 'Commit 100 test units',
  submit: 'Deliver form and test', wait: 'Simulate a missed deadline',
  approve: 'Approve and release 80', confirm: 'Confirm payment of 80',
  withdraw: 'Withdraw as learner',
};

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
    button.addEventListener('click', click => {
      if (click.detail > 1 || button.disabled || !button.isConnected) return;
      handle(event);
    });
    choices.append(button);
  }
}
