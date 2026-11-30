# Mentor meeting script: Accel Biz deck (8 slides, about 7 minutes)

Speak naturally; the bold lines are the must-say points. Timings are a guide.

---

## Slide 1 · Cover (15 sec)
> "We're Team Nebula from VIT. Our project is **Accel Biz: a small business gets advised, priced, verified and tracked on their phone in about 10 minutes, with a person stepping in only when needed.** I'll walk you through the case, the problem we found, our solution, the architecture, and then I'd like your feedback."

## Slide 2 · The case (60 sec)
> "Accel is strong with big companies but weak with small ones: it has a small share of India's 6 crore+ small businesses. **Its real problem is that every step needs a salesperson, so it's too slow for owners and too expensive for Accel.**
>
> At the top are the customers: 55% are micro shops, 25% offices, 15% multi-site, 5% manufacturers.
>
> We analysed the 5,000 leads from the case data. Only **368 became customers: 7.4%**. The biggest drop, in red, is at the quote: **only 44% accept it**, because today it's a 3-to-5-day PDF full of product codes.
>
> The key numbers: **17.6 days to go live, about 3 chase calls, ₹15,000 to win a customer** against ₹2,500 a month a small shop pays. And businesses with a GST number buy almost five times as often, 9.6% vs 2%."

## Slide 3 · The real problem (60 sec)
> "Here's why 4,632 leads were lost. The red bars are five 'not now' moments: **can't reach them, no time for a visit, slow quote, paperwork, install or payment slips. Together they're 59% of losses. Price, in grey, is only 13%.** So the problem isn't price; it's the process.
>
> It's too slow for owners: 17.6 days and three chase calls. And too expensive for Accel: ₹15,000 to win a shop paying ₹2,500 a month is **about 6 months just to earn it back, and 23% of micro shops leave within 6 months. So today Accel can't profitably serve 55% of the market.**"

## Slide 4 · Our solution (60 sec)
> "**So we remove the salesperson from the default path. Each app step fixes one of those moments.**
>
> The owner starts from a link: a friend's referral, an agent's WhatsApp, or Accel's site. Referral leads buy at 22% vs 4% for WhatsApp campaigns.
>
> Then six steps on the phone: **Advise** replaces the visit. **Price** gives one clear monthly price. **Agree** is consent first, required by the DPDP Act. **Verify** reads the documents on the phone and names the exact fix. **Pay** is UPI in the same sitting. **Track** gives live status and WhatsApp updates.
>
> **Our target is a first order in about 10 minutes instead of 17.6 days.** If a check fails, the owner sees the exact fix. And a person steps in only when needed: documents fail twice, a GST-only add-on without GST, a stalled order, or the owner asks. The case arrives pre-filled."

## Slide 5 · Architecture (75 sec)
> "Read it top to bottom; the numbers show the order.
>
> **1:** the customer app, as an Android app and a web link from the same code, and the company console for Accel staff.
> **2:** the Azure edge: hosting, sign-in (OTP for owners, Microsoft sign-in for staff), and live updates to the console.
> **3: the core API, the brain.** Python FastAPI in containers on Azure Container Apps, which scales automatically.
> **4:** data stays in India: PostgreSQL for orders and consent, and private storage where document photos auto-delete after 90 days.
> **5:** integrations: UPI payments, WhatsApp, push, and GST and Udyam lookups.
> On the side: **AI reads the owner's words, but the rules engine sets every price.** Documents are read on the phone. DevOps covers deployment and monitoring.
>
> **Everything without a star runs on Azure today. The starred parts (Front Door, Redis, DigiLocker) are added at scale.** At rollout the same design runs on Airtel Cloud, Airtel IQ and Airtel Payments Bank."

## Slide 6 · The advisor (45 sec)
> "The advisor sells with **five questions or one typed sentence**: type of business, staff, phone numbers, GST, and **number of locations, which we just added.** City already comes from the lead record. Or the owner types one sentence in any of 10 languages; Gemini fills the same answers, and **the rules engine still picks the bundle.**
>
> People step in only where they add value. Field agents take flagged cases with an AI brief; channel partners share the link and get a ready WhatsApp message to bring owners back. That matters because a customer won through a partner costs ₹11,100, field sales ₹4,000, and a referral ₹1,100."

## Slide 7 · Bundles (30 sec)
> "**Every business gets one clear monthly price on one bill.** For offices, three tiers from ₹2,222 to ₹10,775. The same rules engine builds Shop Starter for shops, Factory Connect for workshops, and Multi-site Pro for chains, priced per location. Every bundle passes the catalogue rules: city, staff, GST and dependencies."

## Slide 8 · Competition (30 sec)
> "Bundles are common: Jio and Vi already have business plans. But they still start with an enquiry form and a follow-up call. **The gap we aim at is finishing the whole purchase in one sitting**: quote in minutes, documents auto-checked with a specific fix. The code and project details are at the link at the bottom."

## Close and ask for feedback (15 sec)
> "That's Accel Biz. We'd really value your feedback, especially on three things."

**Ask the mentor:**
1. Is the problem-to-solution story clear in the first four slides?
2. Is the architecture slide the right level of detail for the judges?
3. We removed the impact and targets slide: should we bring back a few success metrics?

---

## Questions he may ask (short answers)

| Question | Answer |
|---|---|
| Why will owners trust an app over a salesperson? | Consent first, IDs masked, documents read on the phone, and a person is one tap away at every step. |
| What if the AI gets it wrong? | AI only reads words. Prices and bundles come from the rules engine and the catalogue; owners can also just tap the five answers. |
| Is this working or just slides? | It's live on Azure, with a web link and an Android app. The 12 sample applicants, 16 advisor scenarios and 50 KYC documents all pass our tests. |
| What's not built yet? | The starred parts: Front Door, Redis, DigiLocker. Payments and WhatsApp messages are simulated in the demo. |
| Why Azure, not Airtel Cloud? | We prototyped on Azure; the design moves to Airtel Cloud, Airtel IQ and Airtel Payments Bank at rollout. |
| Does this replace salespeople? | No. They stop chasing every lead and focus on stuck cases, big accounts and high-score leads. |
| How do you measure success? | Lead-to-customer conversion (today 7.4%), days to go live (17.6), chase calls (about 3), cost per customer (₹15,000), and 6-month churn. |

---

## Small things to fix in the deck after the meeting
- **Slide 1:** says "a small office". We now serve shops, workshops and chains too, so "a small business" would be more accurate.
- **Slide 4:** the "Trust" box is grey while the others are red. Fine if deliberate (it's the one step without a lost-customer count), but be ready to explain.
- **Slide 8:** the last column says "by office size"; it's now by business type, size and locations.
- **Speaker notes on slides 4, 5 and 7** still mention four questions, GitHub Actions and "added before the finale". Update them if you'll read from the notes.
- **No metrics slide now.** The brief asks for 3–5 success metrics; the answer in the table above covers it out loud.
