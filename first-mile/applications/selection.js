'use strict';

const applications = (() => {
  const pay = 80;
  const events = Object.freeze({ forms: 'Accessible forms workshop', testing: 'Browser testing lab' });
  // Synthetic records held by the organizer, separate from the application.
  const records = {
    forms: { C: 'check-in', D: 'remote', E: 'rsvp', F: 'unfinished', G: 'check-in' },
    testing: { C: 'rsvp', D: 'check-in', E: 'remote', F: 'claim', G: 'remote' },
  };
  const plans = Object.freeze([
    'I’ll build the signup form with labeled fields and a submit button.',
    'I’ll build the signup form and test that a blank email stops submission.',
  ]);
  // One point per rubric item. The sample reviewer marks are fixed, not inferred from text.
  function samples(plan, available) {
    return [
      ['A', 'I’ll build a labeled signup form and test that a valid email shows success.', true, true, true],
      ['B', plans[plan], available, true, plan === 1],
      ['C', 'I’ll build a signup form with an email field and a success message.', true, true, false],
      ['D', 'I’ll write a test that rejects an invalid email.', true, false, true],
      ['E', 'I’ll build the form with a submit button and inline errors.', true, true, false],
      ['F', 'I’ll build the signup fields and connect the submit button.', true, true, false],
      ['G', 'I’ll build the form and test that missing input shows an error.', false, true, true],
    ];
  }
  function rank(event, plan, available) {
    const results = samples(plan, available).map(([id, text, canWork, build, check]) => {
      const proof = event ? records[event][id] : undefined;
      const verified = proof === 'check-in' || proof === 'remote';
      const tier = canWork ? Number(build) + Number(check) : null;
      return Object.freeze({ id, text, canWork, build, check, tier, priority: canWork && verified });
    });
    // Stable sort retains the published A–G fixture order for remaining ties.
    const eligible = results.filter(row => row.canWork).sort((a, b) =>
      b.tier - a.tier || Number(b.priority) - Number(a.priority));
    return Object.freeze([...eligible, ...results.filter(row => !row.canWork)]);
  }

  function session() {
    let draft, policy, ranking, confirmed = false;
    return Object.freeze({
      fund(role, prefer = false, event = null) {
        if (role !== 'sponsor' || draft) throw new Error('Only the sponsor can fund once.');
        if (typeof prefer !== 'boolean' || (prefer && (typeof event !== 'string' || !Object.hasOwn(events, event))))
          throw new Error('Choose a related event.');
        draft = Object.freeze({ event: prefer ? event : null, pay, mode: 'organizer' });
        return draft;
      },
      publish(role) {
        if (role !== 'organizer' || !draft || policy) throw new Error('Organizer must publish once after funding.');
        policy = draft;
        return policy;
      },
      review(role, plan, available) {
        if (role !== 'organizer') throw new Error('Only the organizer can review.');
        if (!policy || ranking) throw new Error('Publish once before reviewing applications.');
        if (![0, 1].includes(plan) || typeof available !== 'boolean') throw new Error('Choose a plan and availability.');
        ranking = rank(policy.event, plan, available);
        return ranking;
      },
      confirm(role, id) {
        if (!ranking || confirmed) throw new Error('Review first and confirm only once.');
        const [selected, waiting] = ranking.filter(row => row.canWork);
        if (role !== 'organizer' || selected?.id !== id) throw new Error('Organizer must confirm the ranked nominee.');
        confirmed = true;
        return { selected: selected.id, waitlist: waiting?.id, pay };
      },
    });
  }
  return { session, events, plans, pay };
})();

if (typeof module !== 'undefined') module.exports = applications;
