# Accel Biz: 5-minute finale pitch script

**Who speaks:** You: slides 1–3. Teammate: slide 4. You: slides 5–6 (teammate explains the company console inside slide 5). Teammate: slides 7–8.
**Pace:** about 140 words a minute. **Bold** = stress the word. `/` = short pause. `//` = full pause.

| Slide | Speaker | Time | Ends at |
|---|---|---|---|
| 1. Cover | You | 0:15 | 0:15 |
| 2. The case | You | 0:35 | 0:50 |
| 3. The real problem | You | 0:40 | 1:30 |
| 4. Our solution | Teammate | 0:30 | 2:00 |
| 5. Architecture | You, teammate 0:25 on the console, you | 2:00 | 4:00 |
| 6. The advisor | You | 0:20 | 4:20 |
| 7. Bundles | Teammate | 0:15 | 4:35 |
| 8. Competition and close | Teammate | 0:15 | 4:50 |
| Buffer for pauses | | 0:10 | 5:00 |

---

## Slide 1: Cover (You, 0:15)

> Good afternoon. We're Team Nebula from VIT. //
> Out of every 100 small businesses that ask Accel for a connection, **93 never become customers**. /
> And it's **not** because of the price. //
> We spent this case finding out why.

## Slide 2: The case (You, 0:35)

> Look at **who** these customers are. **55%** are micro shops: kirana stores, salons, small clinics. /
> Yet Accel sells to them **exactly** like a large corporate: a sales visit, a 3-to-5-day quote, paper KYC, two weeks to install. //
> We traced all **5,000** leads. **368** became customers. **7.4%.** /
> The biggest leak, in red, is the quote: **fewer than half** accept it. It's a PDF of product codes that arrives days later. //
> And the economics: **₹15,000** to win a shop that pays **₹2,500** a month.

## Slide 3: The real problem (You, 0:40)

> So why did **4,632** leads walk away? We read every drop reason. //
> Only **13%** left over price. /
> **59%**, six in ten, said **"not now"**: couldn't be reached, no time for a visit, a slow quote, paperwork, a slipped install. //
> That is the real problem: **a salesperson at every step.** /
> **Too slow** for the owner: 17.6 days, three chase calls. /
> **Too expensive** for Accel: six months to earn back one shop, while **23%** of micro shops leave within six months. //
> So Accel cannot profitably serve **55% of its market**. /
> The problem isn't the price. **It's the process.** //
> *(turn to teammate)* Here's how we fixed it.

## Slide 4: Our solution (Teammate, 0:30)

> We took the salesperson **out of the default path**, and gave **each "not now" moment its own fix.** /
> **Advise** replaces the visit. **Price**: one clear number in seconds. **Agree**: consent first, as the DPDP Act requires. **Verify**: documents read on the phone, with the exact fix. **Pay** by UPI in the same sitting. **Track**, live. //
> **17.6 days becomes a first order in about 10 minutes.** /
> A person steps in **only when needed**, with the whole case pre-filled. //
> *(turn back)* And this isn't a mock-up. It runs.

## Slide 5: Architecture (You, 2:00)

**You (0:10):**
> This is live on Azure today. Top to bottom. //
> **One: the users.** The owner gets an installable Android app and a web link, from the same code. /
> And Accel's team gets the **company console**. *(turn to teammate)*

**Teammate (0:25):**
> The console is where Accel's team works. **Every journey shows up live.** /
> Anyone who needs a person lands in **one queue**, with a priority and a deadline: **15 minutes** if the owner asks, **one hour** if an order stalls. /
> Miss it, and it **escalates automatically**. /
> Every case arrives **pre-filled with an AI brief**, so nobody asks the owner twice. //
> *(turn back)*

**You (1:25):**
> Every action is saved **on the phone first** and retried until the server confirms, so on a weak signal **nothing is lost, nothing is counted twice.** //
> **Two: the front gate.** **Web PubSub** pushes each case to the console in **about two seconds.** //
> **Three: the brain.** Python FastAPI in containers on Azure Container Apps. No state inside, so it **scales out automatically.** //
> **Four: data stays in India.** PostgreSQL for orders and consent; photos **deleted after 90 days.** /
> A **Service Bus** queue absorbs spikes, so a campaign rush **waits in line instead of breaking anything.** /
> Every secret is in **Key Vault**. //
> **Five: integrations.** UPI, WhatsApp, GST and Udyam. Payments and WhatsApp are simulated today; at rollout they plug into **Airtel Payments Bank and Airtel IQ.** //
> **Six: AI, with one rule. AI for language, rules for money.** /
> Gemini understands the owner in 10 languages; a rules engine sets **every** price. /
> Documents are read **on the phone**; Azure Document Intelligence steps in only when the phone can't. //
> **Seven: DevOps.** Infrastructure as code, tested: **12 of 12** applicants, **50 of 50** documents. //
> Starred parts come at scale, and the same design moves to **Airtel Cloud**.

## Slide 6: The advisor (You, 0:20)

> The advisor sells in **five questions**, now including **locations**, or **one sentence** in any of 10 languages. /
> AI fills the answers; the rules engine picks the bundle. People step in only where they add value. //
> *(turn to teammate)*

## Slide 7: Bundles (Teammate, 0:15)

> **One clear monthly price, one bill.** From ₹1,897 for a shop to ₹14,036 for a workshop. /
> An 8-outlet bakery: **₹28,068**, within **₹12** of what real chains pay.

## Slide 8: Competition and close (Teammate, 0:15)

> Jio and Vi have bundles too, but they still start with **an enquiry form and a callback.** /
> Neither of them lets a small business **finish in one sitting.** That's our gap. //
> **Accel Biz: from "not now" to "done", in ten minutes.** Thank you.

---

## Delivery notes

- **Open strong:** say "93 never become customers" slowly and look at the judges, not the slide. Pause after "not because of the price".
- **Slides 2 and 3 are where we win.** They show we understood the problem better than anyone. Point at the red quote bar on slide 2 and the red "not now" bars on slide 3 as you say them.
- **Architecture:** point at each numbered badge as you say "One", "Two" and so on. If you run short of time, cut the DevOps line, never the "AI for language, rules for money" line.
- **Handovers:** each speaker ends with the bridge line in italics, so there is no silence while switching.
- **Honesty is a strength:** say "payments and WhatsApp are simulated in the demo" yourself, before a judge asks.
- **Practise with a timer:** if slide 5 runs over 2:10, drop the DevOps line first.
