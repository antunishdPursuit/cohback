# Cohback · First Mile

From the checkout on this Mac, open the offline demo in one command.

```sh
open first-mile/index.html
```

## Paid project applications

Open [paid applications](first-mile/applications/index.html). The sponsor
proposes a mode and an optional event preference before funding. The organizer
publishes those fixed terms before applications appear. Pick a beginner plan,
set availability and review as organizer. Restart to change the published rules.

- **Organizer decides** is the default. The sponsor sees the result without a
  vote. Only the organizer confirms the top recommendation.
- **Shared decision** requires separate organizer and sponsor approvals of
  the same nominee, in either order. Switch roles with **Act as**. Disagreement
  pauses the decision. Revisiting clears both votes. Choose the plan with a test
  to try switching between A and B, who then tie for first. The next eligible
  waitlist candidate updates when the nominee changes.

The single opening pays 80 test units. Availability by Friday is required.
The fixture reviewer awards one point each for a build step and a specific
test case. Verified participation in the chosen event breaks ties within a
tier only. Remaining ties use the fixed sample order A–G for the initial
recommendation. A shared nomination can change only within that leading tie.

With the first plan and availability checked, A leads. The next eligible
student is B by default, C for the forms workshop and D for the testing lab.
In the forms example C checked in, D participated remotely, E only RSVP’d and
F has an unfinished check-in. In the testing example F only self-reported.
These are synthetic organizer records. The browser simulates roles and the
policy lock. No real verification, offer, message or payment occurs.

Run `node --test first-mile/applications/selection.test.cjs` for the ranking,
eligibility, locking and confirmation tests.

## Sponsor Fare Planner

Open [the travel planner](first-mile/planner/index.html) directly or use the
**Sponsor Fare Planner** link in First Mile. It opens a separate tab and has
no access to grant funds. A trip includes travel to the event and back for
one student. Venue and date are optional labels.

The default uses fictional round trips of 5 center units or 6 outer units.
With a budget of 100, center only covers 20 students. Outer only covers 16
and leaves 4. Set the outer minimum to 5 to cover 5 outer and 14 center
students. If the minimum is unaffordable, the planner shows the shortfall
and allocates nothing. Otherwise it fills only whole center trips after the
requested outer trips. The sponsor keeps every unused unit.

Choose **Published local fares** for fixed adult fare examples checked
December 13, 2026 UTC. Enter a budget in the displayed currency. The planner
clears the amount when the currency changes and calculates in integer minor
units. Each route links to its source. Verify actual travel dates, routes,
transfers and card fees separately. No live quotes, exchange rates or payouts.

Choose **Direct fare bands** to compare two known, independent return routes.
Both directions must use the same adult fare. Select **Transfer or missing fare**
to stop the calculation if the journey is unsupported. No stop pairs are inferred.

- Lisbon compares one [Metro ticket](https://www.metrolisboa.pt/en/buy/) each
  way with the selected [CP urban train band](https://www.cp.pt/info/documents/d/cp/precos-comboios-urbanos-lisboa-1)
  in EUR. [Network coverage](https://go.tmlmobilidade.pt/hub/docs/coverage)
  does not establish prices. Four CP zones cost EUR 5.10 return.
- Buenos Aires compares two Subte rides in the first 20 monthly journeys
  with two direct rail rides in a chosen section. Select the actual
  [SUBE registration rate](https://www.argentina.gob.ar/redsube/tarifas-de-transporte-publico-amba)
  in ARS. Section 3 costs ARS 1,580 registered or 3,160 unregistered return.
  [BA Data](https://data.buenosaires.gob.ar/es_AR/dataset/subte-gtfs) reports
  suspended API and GTFS datasets. Use the dated comparison for other cities.

Run `node --test first-mile/planner/fares.test.cjs` to check allocations,
rounding, minimums, invalid input and the four pairs of fares.
