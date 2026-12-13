'use strict';

// One tab owns the decision and the grant. No payment inputs come from navigation.
function workshopScenario() {
  const grant = typeof module === 'undefined' ? firstMile : require('../grant.js');
  const planner = typeof module === 'undefined' ? farePlanner : require('../planner/fares.js');
  const selection = typeof module === 'undefined' ? applications : require('./selection.js');
  const decision = selection.session();
  const site = 'montevideo';
  const workshop = 'Signup form lab · ' + grant.workshops[site].label + ' · 16 December 2026';
  const prices = planner.quote(site, 'test');
  const trips = Object.freeze({ center: Number(prices.center / 100n), outer: Number(prices.outer / 100n) });
  let state, trip;

  function fund(role, prefer, event, mode, band = 'outer') {
    if (!['center', 'outer'].includes(band)) throw new Error('Choose a fictional round trip.');
    const initial = { ...grant.initial(site), recipient: null, fare: trips[band] };
    const committed = grant.apply(initial, grant.request(initial, 'fund'));
    const terms = decision.fund(role, prefer, event, mode);
    state = committed;
    trip = band;
    return terms;
  }

  function confirm(role, id) {
    const result = decision.confirm(role, id);
    if (result.selected) state = Object.freeze({ ...state, recipient: 'Student ' + result.selected });
    return result;
  }

  function snapshot() {
    if (!state) throw new Error('Fund the workshop first.');
    const { phase, recipient, hour, approvedBy, fare, withdrawn, log } = state;
    const actions = recipient ? grant.actions(state) : [];
    return { workshop, trip, fare, phase, recipient, hour, approvedBy, withdrawn,
      time: grant.time(hour), balances: grant.balances(state), history: log.map(row => ({ ...row })),
      requests: actions.map(action => ({ ...grant.request(state, action), workshop })) };
  }

  function act(request) {
    if (!state?.recipient) throw new Error('Confirm selection first.');
    if (request.workshop !== workshop) throw new Error('Wrong workshop.');
    state = grant.apply(state, request);
    return snapshot();
  }

  return Object.freeze({ ...decision, workshop, trips, fund, confirm, snapshot, act });
}
if (typeof module !== 'undefined') module.exports = workshopScenario;
