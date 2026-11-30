# Accel Biz: buy business connectivity in 10 minutes

**Team Nebula · Vellore Institute of Technology · Airtel Sync 2026, Digital Track (Grand Finale)**

A small business owner is **advised, priced, verified and tracked on their phone in about 10 minutes**, with a person from Accel stepping in only when needed. Accel's team sees every journey live on a company console.

> All data is synthetic (the case pack's "Accel Telecom"). Payments (UPI) and WhatsApp messages are simulated in the demo. Staff and owner sign-in are designed but not built yet.

## Try it

| What | Link |
|---|---|
| Customer app (web link) | https://wonderful-sea-09c2e5900.5.azurestaticapps.net/ |
| Company console | https://wonderful-sea-09c2e5900.5.azurestaticapps.net/console/ |
| Android app (APK) | [apk/AccelBiz.apk](apk/AccelBiz.apk) · [direct download](https://github.com/Harshio1/Accel-biz/raw/main/apk/AccelBiz.apk) |
| Backend health check | https://accelbiz-api.agreeabletree-7a91b142.centralindia.azurecontainerapps.io/api/health |

**Android:** download the APK, open it on the phone and allow "install unknown apps" when asked. The app opens the live site, so it always has the latest version. The backend wakes up on the first request; open the link a moment before a demo.

**Quick demo:** pick **K03 Ganesh Woodcraft**, answer the five questions (or type *"I run a bakery with 8 outlets and 40 staff, 3 phone numbers, we have GST"*), see the recommendation, upload the four documents, choose an installation slot and pay. Tap **"Need a person? Talk to us"** and watch the case appear on the console.

## The problem

In the case data's 5,000 small-business leads, only **368 became customers (7.4%)**. It took **17.6 days** and about **3 chase calls**, and cost about **₹15,000** to win a customer who pays about ₹2,500 a month. Of the 4,632 lost leads, **59% said "not now"** (could not be reached, no time for a visit, slow quote, paperwork, install or payment slips) and only **13% left over price**. The problem is a salesperson-led process that costs too much for the size of the deal.

## The solution

Every step of the app removes one "not now" moment:

1. **Advise:** five quick questions or one typed sentence; the app recommends a bundle and explains why, personalised to the owner's answers.
2. **Price:** one clear monthly price, the one-time setup shown separately, and add-ons with a "how this helps you" line each.
3. **Agree:** consent first, recorded with purpose, notice version and language (DPDP Act 2023).
4. **Verify:** four document photos read on the phone; 8 checks; the exact fix if something fails.
5. **Pay:** UPI in the same sitting; pick a suggested installation slot or your own date and time.
6. **Track:** live order status and WhatsApp updates.

A person steps in only when needed: documents fail twice, the order stalls, the owner asks, or an office has 16+ staff. The case reaches the console pre-filled with an AI-written brief.

## Features

- **Advisor: AI for language, rules for money.** Gemini reads the owner's sentence in 10 languages (English, Hindi, Marathi, Tamil, Telugu, Kannada, Malayalam, Bengali, Gujarati, Punjabi) and fills in the five answers; a rules engine picks the bundle and price from Accel's catalogue, so the AI never sets a price. If the main Gemini model is busy, two backup models answer; with no AI at all, an offline reader and tap answers still work.
- **Six bundles** built from what real customers in the case data bought (see below and `deck/How_we_built_the_bundles.pdf`).
- **Document checks (KYC):** OCR on the phone (Tesseract.js, self-hosted), sharpness and tilt checks, GSTIN format and registry lookup, Udyam lookup, name match, bill age, signatory ID. If the phone cannot read a sharp photo, Azure AI Document Intelligence reads it as a backup, after a consent check, and stores nothing.
- **Hand-offs with response deadlines (SLA):** owner asked for a person 1 h, order stalled 1 h, repeated document failure 4 h, payment stalled 6 h, specialist call 24 h. Missed deadlines escalate: field agent → city supervisor → regional head.
- **Company console:** Overview against targets, Cases (one live queue with priority, next action and SLA countdown), Funnel & drop-off, Leads (explainable lead score and journey replay), What-if simulator, and the **Ask Accel** assistant.
- **Voice input**, a **back arrow** on every step (the previous screen comes back unchanged), **consent withdrawal** with document deletion, and **deep links** that reopen a journey where it stopped.

## The six bundles

The advisor maps a business like this: **3+ locations → Multi-site Pro**; otherwise **workshop / factory → Factory Connect**; otherwise **shop / retail → Shop Starter**; otherwise an **office** by staff: 1–8 Lite, 9–15 Standard, 16+ Plus. Each price is the catalogue's lowest monthly price × the quantity the answers call for (12-month contract).

| Bundle | For | What's inside | Example price / month |
|---|---|---|---|
| Office Lite | offices, up to 8 staff | Fibre 100 · 2 business SIMs · email for 5 | ₹2,222 |
| Office Standard | offices, 9–15 staff | Fibre 300 · 2 SIMs · email for 10 · antivirus | ₹4,337 |
| Office Plus | offices, 16+ staff | Fibre 1G (Tier 1 cities, else Fibre 300) · 3 SIMs · email for 20 · antivirus · 1 TB backup | ₹10,775 (₹8,275 outside Tier 1) |
| Shop Starter | shops, salons, one location | Fibre 100 · business SIM · POS and UPI billing | ₹1,897 |
| Factory Connect | workshops, small factories | Leased line · 3 premium SIMs · email · antivirus · firewall (leased line and firewall need GST and 10+ staff) | ₹14,036 |
| Multi-site Pro | 3+ locations, priced per outlet | At each outlet: fibre + 4G backup + a line + POS; email for the team | ₹28,068 (8 outlets, 117 staff) |

## Architecture

Seven components, top to bottom:

1. **Users and apps:** the customer app (web link and installable Android app from the same code; every event is saved on the phone first and retried, so nothing is lost or counted twice) and the company console.
2. **Azure edge:** Static Web Apps hosts the app and console; **Web PubSub** pushes each new case to every console in about two seconds. Sign-in (owner OTP, staff Microsoft Entra ID) and Front Door with a firewall are planned.
3. **Core API:** Python FastAPI in Docker on **Azure Container Apps** (scales automatically, one copy always awake). Modules: advise and price, verify and consent, pay and track, hand-offs.
4. **Data in India:** **PostgreSQL** (orders, consent, events), **Blob Storage** (document photos, private, deleted after 90 days), **Service Bus** (event queue: bursts wait, failures retry, then dead-letter) and **Key Vault** (every secret; the API reads them with its own managed identity). Redis is planned for scale.
5. **Integrations:** UPI, WhatsApp, Firebase push, GST and Udyam registries (mock in the demo); DigiLocker planned.
6. **AI:** Gemini (with backup models), the rules engine, OCR on the phone, Document Intelligence as backup, and the lead score.
7. **DevOps:** infrastructure as code (`deploy/main.bicep`), Docker deployments, Log Analytics, automated tests.

At rollout the same design moves to Airtel Cloud, Airtel IQ and Airtel Payments Bank.

## Tech stack

| Layer | Technology |
|---|---|
| Customer app and console | Plain HTML, CSS and JavaScript (no framework, no build step); Tesseract.js (WebAssembly) for OCR; Web Speech API for voice |
| Android app | Installable Android app built from the same code; it opens the live site and uses the phone's own speech recognition and camera |
| Backend | Python 3.11, FastAPI, Pydantic, SQLAlchemy (async), asyncpg; SQLite on a laptop |
| Cloud (Azure) | Static Web Apps, Container Apps, Container Registry, PostgreSQL Flexible Server, Blob Storage, Service Bus, Web PubSub, Key Vault, AI Document Intelligence, Log Analytics |
| AI | Google Gemini (`gemini-3.5-flash-lite`, backups `gemini-flash-lite-latest` and `gemini-3.1-flash-lite`), called only from the server |
| Infrastructure | Bicep, Docker |

## Repository layout

| Path | What it is |
|---|---|
| `index.html`, `js/`, `css/`, `data.js` | Customer app (inside a demo frame with the sample applicants) |
| `console/` | Company console |
| `backend/` | FastAPI backend and its tests |
| `deploy/` | Azure infrastructure (`main.bicep`), web build script and deploy notes |
| `mobile/` | Android app project |
| `apk/AccelBiz.apk` | Ready-to-install Android app |
| `docs/` | Sample applicants' documents (K01–K12) and retakes |
| `demo-docs/` | 40 extra synthetic documents for 10 new businesses |
| `tests/` | Applicant, KYC and advisor test pages |
| `analysis/` | Funnel and lead-score analysis scripts and write-ups |
| `deck/` | Presentation deck, pitch and demo scripts, study guides, bundle explainers |
| `design/` | Architecture diagrams and slide images |

## Run it locally

Requirements: Python 3.11.

1. **Frontend:** in the repo folder, run `python -m http.server 8080` and open `http://localhost:8080/` (app) and `http://localhost:8080/console/` (console). Always use the local server; OCR does not work on `file://`.
2. **Backend (optional):**
   ```
   cd backend
   python -m venv .venv
   .venv\Scripts\pip install -r requirements.txt
   .venv\Scripts\uvicorn app.main:app --port 8000
   ```
   It uses SQLite on a laptop and needs no Azure. Without the backend, the app and console still work in one browser.
3. On Windows, `start_all.bat` starts both.

AI on a laptop: put a Gemini key in `backend/.env` (`AI_PROVIDER=gemini`, `GEMINI_API_KEY=...`); this file is never committed. Without a key the advisor uses its offline reader.

## Tests

Open with the local server running:

- `tests/applicants_test.html`: runs the 12 sample applicants through the whole app (**12/12** match the brief's expected results).
- `tests/kyc_test.html`: reads every document image against the answer key (**50/50**).
- `tests/advisor_test.html`: 16 advisor scenarios and 8 English phrasings (**16/16, 8/8**).
- Backend: `cd backend && .venv\Scripts\python -m pytest -q` (**27 tests**).

## Deploy

See `deploy/README.md`. In short: `python deploy/build_web.py` builds the web files for Static Web Apps; the API is a Docker image on Container Apps; all secrets live in Key Vault. Never commit `deploy/.secrets.env`.

## Privacy and trust

Consent first; only the data needed; ID numbers masked (first 2 and last 3 characters); documents read on the phone; photos deleted after 90 days; consent can be withdrawn (documents are then deleted); only masked text is sent to the AI, and owners are told not to type phone or ID numbers.

## Analysis

- `analysis/FUNNEL.md`: the numbers behind the pitch (drop reasons, where the 17.6 days go, channels). Reproduce with `python analysis/funnel.py path/to/smb_leads.csv`.
- `analysis/PROPENSITY.md`: the lead score (trained on April–May leads, tested on June: AUC about 0.7; the top 20% of leads convert at about 1.9 times the average).
