'use strict';
const { rates, checked, quote, plan } = farePlanner;
const el = id => document.getElementById(id);
const put = (id, text) => { el(id).textContent = text; };
for (const [id, rate] of Object.entries(rates)) el('city').add(new Option(rate.city, id));

function money(amount, currency) {
  const fraction = (amount % 100n).toString().padStart(2, '0');
  const whole = (amount / 100n).toLocaleString('en-US');
  const number = currency === 'test units' && fraction === '00' ? whole : whole + '.' + fraction;
  return currency === 'test units' ? number + ' test units' : currency + ' ' + number;
}

function showRates(city, fare, local) {
  const rows = ['center', 'outer'].map(key => {
    const row = document.createElement('article');
    const title = document.createElement('h3');
    const label = key === 'center' ? 'City center' : 'Sample outer area';
    title.textContent = label + ' · ' + money(fare[key], fare.currency);
    row.append(title);
    if (local) {
      const [amount, route, url] = city[key];
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = route;
      const detail = document.createElement('p');
      detail.append(link, ' · 2 × ' + money(BigInt(amount), fare.currency));
      row.append(detail);
    }
    return row;
  });
  el('rates').replaceChildren(...rows);
  put('source', local ? 'Adult fares checked ' + checked + '. Follow the links for sources. No live updates. Exact routes, transfers and card fees are excluded. Check other routes and event dates manually.'
    : 'Fictional round trips for every city. Switch to published local fares for dated estimates and sources.');
}

function coverageMessage(p, fare) {
  if (p.shortfall) return 'The outer minimum needs ' + money(p.shortfall, fare.currency) + ' more. No trips allocated.';
  if (p.outer || p.center) return p.outer ? '' : 'No outer riders included.';
  if (p.left >= fare.outer) return 'The selected center trip exceeds the budget. An outer area trip is affordable.';
  if (p.left >= fare.center) return 'The selected outer trip exceeds the budget. A city center trip is affordable.';
  return 'Budget below one complete round trip.';
}

let currency;
function update(event) {
  const city = rates[el('city').value];
  const field = event?.target.id;
  put('workshop', [city.city, el('venue').value.trim(), el('date').value].filter(Boolean).join(' · '));
  if (field === 'venue' || field === 'date') return;
  const fare = quote(el('city').value, el('mode').value);
  if (currency !== fare.currency) el('budget').value = fare.currency === 'test units' ? '100' : '';
  currency = fare.currency;
  put('currency', 'Sponsor budget (' + currency + ')');
  const strategy = document.querySelector('input[name=allocation]:checked').value;
  el('minimumLabel').hidden = strategy !== 'mixed';
  if (!event || field === 'city' || field === 'mode') showRates(city, fare, el('mode').value === 'local');
  if (!el('budget').value.trim() && currency !== 'test units') {
    el('details').hidden = true;
    put('count', 'Enter a budget');
    put('message', 'Use ' + currency + ' for this city. No currency conversion is applied.');
    return;
  }
  try {
    const p = plan(fare, el('budget').value, strategy, el('minimum').value);
    const count = p.center + p.outer;
    put('count', count + (count === 1n ? ' student' : ' students'));
    put('center', p.center);
    put('outer', p.outer);
    put('cost', money(p.cost, currency));
    put('left', money(p.left, currency));
    el('details').hidden = false;
    put('message', coverageMessage(p, fare));
  } catch (error) {
    el('details').hidden = true;
    put('count', 'Check inputs');
    put('message', error.message);
  }
}
document.querySelector('main').addEventListener('input', update);
update();
