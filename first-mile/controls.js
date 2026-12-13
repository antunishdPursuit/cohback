'use strict';

const labels = {
  fund: 'Commit 100 test units',
  submit: 'Deliver form and test', wait: 'Simulate a missed deadline',
  approve: 'Approve and release 80', confirm: 'Confirm payment of 80',
  withdraw: 'Withdraw as learner',
};

// A new control can appear directly under the pointer between taps.
// Keep the boundary on the stable container. Keyboard activation has detail 0.
const lastAction = new WeakMap();
function repeatsAction(choices, click) {
  if (!click.detail) return false;
  const previous = lastAction.get(choices);
  return click.detail > 1 || (previous && click.timeStamp - previous.timeStamp < 550 &&
    Math.hypot(click.clientX - previous.x, click.clientY - previous.y) < 12);
}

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
      label.addEventListener('click', click => {
        if (repeatsAction(choices, click)) click.preventDefault();
      });
      check.onchange = () => { button.disabled = !check.checked; };
      choices.append(label);
    }
    button.addEventListener('click', click => {
      if (click.detail > 1 || button.disabled || !button.isConnected) return;
      if (click.detail && action === 'approve') {
        lastAction.set(choices, { x: click.clientX, y: click.clientY, timeStamp: click.timeStamp });
      }
      handle(event);
    });
    choices.append(button);
  }
}
