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

function configurePilot(id) {
  const lisbon = id === 'lisbon';
  const supported = lisbon || id === 'buenosAires';
  el('cardLabel').hidden = id !== 'buenosAires';
  el('card').value = '';
  el('bandLabel').hidden = el('network-source').hidden = !supported;
  el('band').replaceChildren(new Option('Choose a known fare band', ''));
  if (!supported) {
    put('scope', 'Only Lisbon and Buenos Aires have direct bands. Select Published local fares for this city.');
    return;
  }
  put('scope', lisbon
    ? 'Compare two independent Metro rides with direct CP train rides. Use the operator’s zone count. Network data alone cannot establish a fare.'
    : 'Compare Subte rides within the first 20 monthly journeys with direct rail rides. BA Data reports suspended API and GTFS datasets. No live route check.');
  put('bandTitle', lisbon ? 'Outer comparison · CP zones' : 'Outer comparison · rail section');
  for (let i = 1; i <= (lisbon ? 8 : 3); i++)
    el('band').add(new Option(lisbon ? 'CP zones: ' + i : 'Rail section ' + i, String(i)));
  el('band').add(new Option('Transfer or missing fare', 'transfer'));
  put('network-source', lisbon ? 'TML network coverage' : 'BA Data suspension notice');
  el('network-source').href = lisbon ? 'https://go.tmlmobilidade.pt/hub/docs/coverage'
    : 'https://data.buenosaires.gob.ar/es_AR/dataset/subte-gtfs';
}

let currency;
function update(event) {
  const city = rates[el('city').value];
  const field = event?.target.id;
  put('workshop', [city.city, el('venue').value.trim(), el('date').value].filter(Boolean).join(' · '));
  if (field === 'venue' || field === 'date') return;
  const id = el('city').value;
  const mode = el('mode').value;
  const pilot = mode === 'pilot';
  const changed = !event || field === 'city' || field === 'mode';
  el('pilot').hidden = !pilot;
  if (pilot && changed) configurePilot(id);
  const unit = mode === 'test' ? 'test units' : city.currency;
  if (currency !== unit) el('budget').value = unit === 'test units' ? '100' : '';
  currency = unit;
  put('currency', 'Sponsor budget (' + currency + ')');
  const strategy = document.querySelector('input[name=allocation]:checked').value;
  el('minimumLabel').hidden = strategy !== 'mixed';
  let estimate;
  try {
    estimate = pilot ? farePlanner.direct(id, el('band').value, el('card').value)
      : { rate: city, fare: quote(id, mode) };
  } catch (error) {
    el('rates').replaceChildren();
    put('source', 'No estimate until both direct fares are known.');
    el('details').hidden = true;
    put('count', 'Check route');
    put('message', error.message);
    return;
  }
  const { rate, fare } = estimate;
  if (changed || field === 'card' || field === 'band') showRates(rate, fare, mode !== 'test');
  if (!el('budget').value.trim() && currency !== 'test units') {
    el('details').hidden = true;
    put('count', 'Enter a budget');
    put('message', 'Use ' + currency + ' for this city. No currency conversion is applied.');
    return;
  }
  try {
    const p = plan(fare, el('budget').value, strategy, el('minimum').value, currency);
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
