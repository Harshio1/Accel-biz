# Lead-propensity score

**Question:** when a new lead arrives, how likely is it to become a paying customer? We use the answer to decide where a person's time is worth spending.

Reproduce everything below with:
`python analysis/propensity.py path/to/smb_leads.csv --export js/propensity_model.js`
It uses plain Python with no packages and takes about a minute.

## How we kept it honest

- **Only facts known when the lead arrives:** lead source, business type, segment, city tier, state, language, turnover band, GST and Udyam status, current internet and provider, monthly telecom spend, staff, sites, contact role and products asked about. **Never** anything from later in the funnel (stage dates, drop reason, bundle bought, follow-up calls, acquisition cost), because those give the answer away (leakage).
- **Split by time, like real use:**
  - April leads fit the model and May leads validate it, to choose the regularisation strength.
  - Then the model is refit on April and May together, and **tested once on June** (1,704 leads, 127 customers), which it never saw.
- **Model:** L2-regularised logistic regression. It is simple, readable, and its weights run in the browser.
- **Compared with simple rules.** Each rule uses one field only, such as "referral leads first".

## Result on June leads (full model)

| | AUC on June |
|---|---|
| **Our model** | **0.705** |
| Segment only | 0.632 |
| Lead source only | 0.625 |
| GST yes/no only | 0.617 |
| City tier only | 0.562 |
| Coin flip | 0.500 |

| Leads ranked by score | Conversion | Lift over average (7.5%) | Share of all June customers |
|---|---|---|---|
| Top 10% | 16.5% | 2.2× | 22% |
| Top 20% | 14.1% | 1.9× | 38% |
| Top 30% | 13.5% | 1.8× | 54% |
| Top 50% | 11.6% | 1.6× | 78% |

**Calibration** (the predicted percentages roughly match reality), by fifth from highest to lowest score:

| Fifth | Predicted | Actual |
|---|---|---|
| 1 | 13.8% | 14.1% |
| 2 | 9.8% | 11.1% |
| 3 | 6.8% | 6.7% |
| 4 | 4.6% | 3.8% |
| 5 | 3.0% | 1.5% |

## How we would use it: routing

Cut-offs are set on April–May leads (top 20%, middle 40%, bottom 40%), then measured on June:

| Tier | What happens | June leads | Conversion | Share of June customers |
|---|---|---|---|---|
| **High** | A person calls within the hour; the app link is sent too | 307 | 14.3% | 35% |
| **Medium** | Self-serve app; a person steps in only when stuck | 684 | 9.5% | 51% |
| **Low** | Self-serve app, plus the referral and resume links | 713 | 2.5% | 14% |

The lowest 40% of leads hold only 14% of customers. They convert at 2.5%, so a ₹4,000 field visit for each of them costs about ₹160,000 per customer won. The app serves them for almost nothing. The top 20% hold over a third of customers, and that is where people pay off.

## What drives the score (full model, strongest weights)

Lowers the chance: no GST (−0.51), micro retail & services (−0.43), tier-2 city (−0.36), no Udyam (−0.33), website-form lead (−0.30), turnover under ₹40 lakh (−0.29), local ISP today (−0.26), mobile hotspot today (−0.21).
Raises it: referral lead (+0.25).

Each of these makes business sense, which is a good sign that the model learned real patterns, not noise.

## In the demo app

The app's sample applicants (K01–K12 in `data.js`) do not have every field, for example turnover band and current provider. The demo therefore uses a **smaller model trained only on the fields they have**. It went through the same April–May / June test and reached **AUC 0.667**, a little weaker than the full model, as expected. It is exported to `js/propensity_model.js`.

- The score shows on each sample applicant in the left panel (operator view). For example, K10 Kaveri Stays is 12.4% (High) and K06 Saffron Unisex Salon is 6.6% (Low).
- It goes to the company console in the `journey_started` event as `leadScore` and `leadTier`.
- **The owner never sees it, and it does not change their journey.** It is a routing hint for the company side.

## Caveats (say these before the panel asks)

- The data is synthetic, so these numbers show the method, not Accel's real lift. The pilot is where we would measure it.
- One quarter of data and one test month. With more months we would re-test on each new month and watch for drift.
- AUC 0.70 is a useful ranking, not a crystal ball: half the customers come from the top 30% of leads, and the rest are spread lower. That is why every lead still gets the self-serve app.
- Fairness check before any real use: make sure that "low score" does not simply mean "small or tier-2 business gets worse service". In our design, low-score leads get the same app, so no one is denied anything.

**In one line:** "Trained on April and May, tested on June leads it never saw: AUC 0.70, nearly double the conversion in the top fifth, and the bottom 40% of leads hold only 14% of customers."
