'use strict';
const el = id => document.getElementById(id);
const put = (id, text) => { el(id).textContent = text; };
const session = applications.session();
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

el('prefer').checked = false;
el('prefer').onchange = () => {
  el('events').hidden = el('event').disabled = !el('prefer').checked;
};
el('fund').onclick = () => {
  const draft = session.fund('sponsor', el('prefer').checked, el('event').value);
  put('policy', 'Funded · ' + (draft.event ? applications.events[draft.event] : 'Participation preference off'));
  el('prefer').disabled = el('event').disabled = true;
  el('fund').hidden = true;
  el('publish').hidden = false;
  el('publish').focus();
};
el('publish').onclick = () => {
  policy = session.publish('organizer');
  put('policy', 'Locked · ' + (policy.event ? applications.events[policy.event] : 'Participation preference off'));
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
  el('outcome').focus();
};
el('confirm').onclick = () => {
  const choice = session.confirm('organizer', el('confirm').value);
  put('outcome', 'Selection confirmed');
  put('summary', 'Selected · Student ' + choice.selected + ' · ' + choice.pay + ' test units');
  put('receipt', 'Recorded in this tab only. No offer, message or payment sent.');
  el('confirm').hidden = true;
  el('outcome').focus();
};
el('reset').onclick = () => location.reload();
