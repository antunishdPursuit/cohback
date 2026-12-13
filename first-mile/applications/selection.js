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
    let draft, policy, ranking, nominee, confirmed = false;
    const votes = new Map();
    const roles = ['organizer', 'sponsor'];
    function eligible() {
      return ranking.filter(row => row.canWork);
    }
    function tied() {
      const [top] = eligible();
      return eligible().filter(row => row.tier === top.tier && row.priority === top.priority).map(row => row.id);
    }
    function waitlist() {
      return eligible().find(row => row.id !== nominee)?.id;
    }
    function status() {
      const disputed = [...votes.values()].some(id => id !== nominee);
      return { nominee, candidates: tied(), waitlist: waitlist(), selected: null, disputed,
        pending: roles.filter(role => !votes.has(role)), votes: Object.fromEntries(votes) };
    }
    function requireShared(role) {
      if (!ranking || confirmed || policy.mode !== 'shared' || !roles.includes(role))
        throw new Error('Only active shared reviewers can revisit a decision.');
    }
    return Object.freeze({
      fund(role, prefer = false, event = null, mode = 'organizer') {
        if (!['organizer', 'shared'].includes(mode)) throw new Error('Unknown decision mode.');
        if (role !== 'sponsor' || draft) throw new Error('Only the sponsor can fund once.');
        if (typeof prefer !== 'boolean' || (prefer && (typeof event !== 'string' || !Object.hasOwn(events, event))))
          throw new Error('Choose a related event.');
        draft = Object.freeze({ event: prefer ? event : null, pay, mode });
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
        nominee = eligible()[0]?.id;
        return ranking;
      },
      sharedStatus() {
        if (!ranking || confirmed || policy.mode !== 'shared') throw new Error('No active shared decision.');
        return status();
      },
      revisit(role, id) {
        requireShared(role);
        if (!tied().includes(id)) throw new Error('Choose a tied, eligible nominee.');
        nominee = id;
        votes.clear();
        return status();
      },
      confirm(role, id) {
        if (!ranking || confirmed) throw new Error('Review first and confirm only once.');
        if (policy.mode === 'shared') {
          requireShared(role);
          if (votes.has(role) || status().disputed) throw new Error('Revisit to reset both votes.');
          if (id !== 'disagree' && !tied().includes(id)) throw new Error('Invalid candidate.');
          votes.set(role, id);
          const current = status();
          if (current.disputed || current.pending.length) return current;
        } else if (role !== 'organizer' || id !== nominee) {
          throw new Error('Organizer must confirm the ranked nominee.');
        }
        confirmed = true;
        return { selected: nominee, waitlist: waitlist(), pay };
      },
    });
  }
  return { session, events, plans, pay };
})();

if (typeof module !== 'undefined') module.exports = applications;
