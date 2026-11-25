# Accel Biz Console (company side)

The company side of the Accel Biz story: what is happening, which leads are lost and why, and which cases need a person. The design and modules are the teammate's console; this version runs on the case pack's real data and is connected live to the customer app.

## How to run

From the repo root (the folder with the app's `index.html`):

```
python -m http.server 8080
```

- App: `http://localhost:8080/`
- Console: `http://localhost:8080/console/` (or the **Company console ↗** button in the app's top bar)

Open both as two tabs of **one browser** at the same address. A step in the app shows in the console within about a second.

## Where the numbers come from

**History: the case pack's 5,000 leads.** `tools/prepare_data.py` reads `smb_leads.csv` and `product_catalogue.csv` and writes `data/leads.js`. No contact names, no GSTIN or Udyam numbers. Nothing is generated or random. Rebuild with:

```
python console/tools/prepare_data.py path/to/smb_leads.csv path/to/product_catalogue.csv
```

The script prints the brief's check numbers. They all match:

| Check | Value |
|---|---|
| Leads / activated / dropped | 5,000 / 368 (7.4%) / 4,632 |
| Funnel | 5,000 → 3,406 → 1,974 → 861 → 588 → 368 |
| Days to activate / follow-up calls (activated) | 17.6 / 3.0 |
| Professional offices | 1,247 leads, 138 activated, 11.1%, 16.9 days, 3.1 calls |
| Five "not now" groups | 1,124, 827, 385, 273, 126 = 2,735 (59%) |
| Price or a cheaper rival | 621 (13%) |
| Activation by source | Referral 14.8%, Inbound call 9.5%, Channel partner 8.0%, Field sales 7.3%, Website form 4.3%, WhatsApp campaign 2.8% |
| Cost per customer won (professional offices) | Referral ₹1,080, field sales ₹4,030, channel partner ₹11,112 (average acquisition cost of each won customer) |

The cost of a customer can be counted two ways, and the Overview shows both:
- The average cost of each won customer. This gives the deck's figures.
- Every lead's cost, including dropped leads, divided by the customers won. This is the brief's formula and gives higher numbers, for example ₹2,937 / ₹16,393 / ₹14,197 for professional offices.

**Live: the customer app.** The app writes events to `localStorage["accel_events"]`. The console reads them on load and on the browser's `storage` event, with a 3-second safety check. One journey per case is shown: the events from its latest `journey_started`.

The console writes back only two events:
- `case_assigned`, from **Assign to agent**;
- `case_resolved`, from **Mark resolved** or a simulated resolution.

It deletes events only through **Reset demo**. A demo order never changes the history: the Overview's 368 stays 368.

The console's "today" is 15 Jul 2026, the same date the app uses. A live event from 5 minutes ago is placed 5 minutes before that date, so history and live cases share one clock. Live journeys also shows real "x min ago" times.

## Screens

| Screen | Data | What it does |
|---|---|---|
| **Overview** | History + live | The brief's six headline cards against the pilot targets; weekly leads and activations; channels (both cost views); segments; what needs attention in the app; ranked decisions |
| **Funnel** | History | Stepped funnel with the biggest drop in red. Filters: segment, city tier, city, source, language. Click a step to list the leads that stopped there |
| **Why we lose them** | History | The seven groups (five red "not now" moments, price and everything else in grey), the fix for each, the 20 recorded reasons and the leads behind each group |
| **Live journeys** | Live | Every case from the app with status, time since the last event, advisor mode, bundle and price. Case detail: documents with the exact reason, masked IDs, consent record, timeline, hand-off trigger and suggested next step, Assign / Mark resolved. **Load demo events** adds six sample cases; there is also an Import events fallback |
| **Next Best Action** | Live | The cases in progress, ranked by the action they need |
| **Alerts & Escalation** | Live | Hand-offs with deadlines and agent suggestions. Assign and Resolve write events |
| **Customer Journey Replay** | Both | Any case-pack lead (real milestone dates and recorded reason) or any app case (every event) |
| **Lead Scoring** | History | Logistic regression, trained in the page (see below) |
| **Win-back** | History | Dropped leads with a fixable reason, ranked, with a message per reason. Excludes wrong numbers, "not interested", "price too high" and "locked in" |
| **What-If Simulator** | History | Levers on the real funnel rates |

## Lead score

The score is a logistic regression on facts known when a lead arrives:
- source, segment, team size, turnover;
- GST and Udyam status, city tier;
- current provider and connection, telecom spend;
- products asked about, contact role.

It trains on the earliest 70% of leads by created date (1 Apr to 4 Jun) and tests on the latest 30% (4 Jun to 30 Jun). Nothing from later in the journey is used.

On the test leads, AUC is about 0.73, and the top 10% of scores convert at about 19% against 7.9% (2.5× lift). The data is synthetic, so the score is indicative only.

## What is simulated

- Assign, resolve and escalate.
- Win-back sending and campaign results.
- The "check outcome" of a logged action.
- The success rates of the recommended actions. These are stated assumptions; the case pack has no action history.
- The agents' names.

Document images are never shown. A real console would open one only when a case needs it, and log every opening.

## Known limits

- The live link works only between tabs of one browser, at the same address and port. It does not work across a phone and a laptop, incognito windows, or two browsers. A real product would read one shared database through a server.
- The case pack has no document-check detail for historical leads. Their failed checks come only from the recorded drop reason.
- Monthly values for dropped leads are estimates from team size, using the app's three bundles.
- The win-back messages in Hindi, Marathi and Tamil need a native speaker's review before real use.
