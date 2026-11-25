# Funnel numbers for the pitch

Computed from the case pack's `smb_leads.csv` (5,000 synthetic leads, April to June 2026) by `analysis/funnel.py`. Run `python analysis/funnel.py path/to/smb_leads.csv` to reproduce every number below.

## 1. The leak is "not now", not price

| Why leads dropped | Leads | Share of 4,632 drops |
|---|---|---|
| Couldn't be reached (unreachable, wrong number) | 1,124 | 24.3% |
| No time for a visit (or visit never scheduled) | 827 | 17.9% |
| Slow or confusing quote | 385 | 8.3% |
| Paperwork delays | 273 | 5.9% |
| Install or payment slips | 126 | 2.7% |
| **Five "not now" moments** | **2,735** | **59.0%** |
| Price or a cheaper rival | 621 | 13.4% |

**Line for the slide:** "Six in ten lost leads said *not now*. Only 1 in 8 said *too expensive*."

**Paperwork hurts the most per lead.** 273 of the 861 owners who had already accepted a quote (31.7%) were then lost at paperwork, after the hard work of winning them.

## 2. Where the 17.6 days go

| Step | Days (average, activated customers) |
|---|---|
| Lead to first contact | 2.0 |
| Contact to needs assessed | 3.0 |
| Needs assessed to quote accepted | 4.1 |
| Quote accepted to KYC complete | 3.8 |
| KYC complete to live | 4.8 |

**12.8 of the 17.6 days are lead to KYC complete: the part the app does in one sitting.** What is left is installation, which the app books in the same sitting.

## 3. Every chase call costs loyalty

| Follow-up calls | Customers | NPS | Churn within 6 months |
|---|---|---|---|
| 1 | 34 | 7.5 | 6% |
| 2 | 84 | 7.2 | 14% |
| 3 | 137 | 6.9 | 12% |
| 4 | 70 | 6.7 | 20% |
| 5 | 43 | 6.0 | 28% |

**Line for the slide:** "Customers who chased us 5 times churned at 28%; those who called once churned at 6%." This is a correlation in the data, not proof of cause. Say it that way if asked.

## 4. Referral is the best channel by far

| Channel | Conversion | Cost per activated customer |
|---|---|---|
| Referral | 14.8% | ₹4,099 |
| Inbound call | 9.5% | ₹5,113 |
| Channel partner | 8.0% | ₹20,851 |
| Field sales | 7.3% | ₹24,335 |
| Website form | 4.3% | ₹6,352 |
| WhatsApp campaign | 2.8% | ₹4,026 |
| **Blended** | **7.4%** | **₹15,053** |

Referral converts twice as well as field sales at one sixth of the cost. The app's share-your-link loop on the order tracker feeds exactly this channel.

## 5. What winning back the "not now" leads is worth

The app removes three moments directly: no visit is needed, the quote is instant, and documents are checked on the spot. If a lead lost at one of these moments had carried on, it would convert from the next stage at today's rate:

| Moment the app removes | Lost | Today's conversion from the next stage | Activations if all were won back |
|---|---|---|---|
| No time for a visit | 827 | 18.6% | 154 |
| Slow or confusing quote | 385 | 42.7% | 165 |
| Paperwork delays | 273 | 62.6% | 171 |
| **Total** | | | **+490 per 5,000 leads** |

These are scenarios, not forecasts:

| Share won back | Extra activations | vs today's 368 | First-year revenue at the median bundle (₹6,900/month) |
|---|---|---|---|
| 25% | +122 | +33% | ₹1.01 crore per quarter of leads |
| 33% | +163 | +44% | ₹1.35 crore |
| 50% | +245 | +67% | ₹2.03 crore |

**The deck's pilot target (conversion 11.1% to 15.7%, +41%) is the same as winning back about a third of these leads.** It is ambitious but in range, and it does not count the "couldn't be reached" group, which the referral and WhatsApp links also reach.

## Notes and caveats

- Activations: lead to activated is 7.4%; first contact to activated is 10.8%. **The deck's 11.1% could not be reproduced from this file.** Check which base slide 8 uses and state it, because the panel may ask.
- Revenue uses the median bundle (₹6,900 a month) for 12 months, so it is conservative. The mean bundle is ₹12,351, skewed by multi-site customers.
- "Won back" assumes recovered leads convert like today's leads at the next stage. That is a modelling assumption; the pilot is how to measure it.
