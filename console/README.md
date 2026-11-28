# Accel Biz Console (company side)

The company side of the Accel Biz story: what is happening, which leads are lost and why, and which cases need a person. The design and modules are the teammate's console; this version runs on the case pack's real data and is connected live to the customer app.

## How to run

From this folder (`Accel Biz`):

```
python -m http.server 8080
cd backend && .venv/Scripts/uvicorn app.main:app --port 8000   # the FastAPI backend (SQLite locally)
```

- App: `http://localhost:8080/`
- Console: `http://localhost:8080/console/`

The console talks to our FastAPI backend through `../js/config.js` and `../js/backend.js`; `js/sync_bridge.js` maps the console's calls (`AccelSync.start`, `push`, `reset`...) onto them. With the backend running, every event from the app is saved to the database and appears in every open console within about a second, on any device (WebSocket live feed). On the Azure web address it uses the Azure backend.

Without the server (`python -m http.server 8080`), the app and console fall back to sharing localStorage in one browser.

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

Five screens. Each feature lives in exactly one place; other screens link to it instead of repeating it. Old links (`#live`, `#nba`, `#alerts`, `#journey`, `#scoring`, `#funnel`, `#dropoff`, `#winback`) redirect to the new screens.

| Screen | Replaces | What it does |
|---|---|---|
| **Overview** | Overview | Four headline numbers against the pilot targets, what needs attention in the app right now (click a tile to open those cases), three takeaways, weekly trend, channels, segments |
| **Cases** | Live journeys + Next Best Action + Alerts & Escalation | One queue of every case from the app. Each row: priority, step, next best action, **SLA**, owner. One detail panel: SLA deadline and escalation, next action and why, assign / mark resolved, documents, consent, timeline. Demo tools (load demo cases, reset, import) are folded at the bottom |
| **Funnel & drop-off** | Funnel + Why we lose them + Win-back | Three tabs over the same lost leads. **Why we lose them → Win these leads back** opens the win-back tab already filtered to that reason |
| **Leads** | Lead Scoring + Customer Journey Replay | Every lead ranked by win chance, with search. One panel: journey replay plus why it scored that way. Model details are folded at the bottom |
| **What-if simulator** | What-If Simulator | Levers on the real funnel rates |

Clicking a lead anywhere opens it in one place: live cases in **Cases**, case-pack leads in **Leads**.

## SLA (service level agreement)

An SLA is a promise of how fast a person responds to a problem. Each problem a case can raise has a deadline:

| Problem | Respond within |
|---|---|
| Owner asked for a person | 15 min |
| Order stalled | 1 h |
| Repeated document failure | 4 h |
| Payment stalled | 6 h |
| GST needed for chosen add-on, specialist call due | 24 h |

The clock starts when the problem appears in the app (the hand-off) and stops when the case is marked resolved or the order is placed. If the deadline passes first, the SLA is **breached**: the case jumps to Critical and is escalated to the city supervisor, and to the regional head once it is late by another full SLA period. Cases shows breached cases, cases due within 30 minutes, and the share of closed cases that met their SLA.

For a live demo, **Skip ahead 30 min** moves the SLA clock forward so a breach can be shown on stage; **Back to now** resets it. The demo cases include one owner who asked for a person 21 minutes ago, so one breach is visible as soon as they load.

## Payment and cancellation events

The app's UPI hand-off (`js/payment.js`) and Cancel plan (`js/consent.js`) send three events that the console understands:

- `payment_started`: the case shows **Paying** until the owner confirms.
- `payment_confirmed`: the owner tapped “I have paid”. It is not yet confirmed by a payment gateway, and the timeline says so.
- `plan_cancelled`: the case shows **Cancelled** with the owner's reason and a suggested retention step. Cancelled cases have their own filter in Cases and their own tile on the Overview.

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

- Without the server, the live link works only between tabs of one browser. With the backend running, it works across any devices.
- The case pack has no document-check detail for historical leads. Their failed checks come only from the recorded drop reason.
- Monthly values for dropped leads are estimates from team size, using the app's three bundles.
- The win-back messages in Hindi, Marathi and Tamil need a native speaker's review before real use.
