# Project context: Accel Biz (Team Nebula, VIT) — Airtel Sync 2026, Digital Track

Read this first. It summarises everything decided so far, so the user does not have to explain it again.

## Who and when
- Team Nebula, Vellore Institute of Technology: Harshini J S (user) and teammate Manipriyaa.
- Grand Finalists, Airtel Sync 2026 – Digital Track. **Grand Finale: 30 November 2026** at Airtel HQ.
- Competition theme: **"Where ingenuity meets scale"**. Judges want ideas that work for lakhs of MSMEs.
- Mentor: Vivek Kumar Ojha (Airtel). Call booked 24 Nov 2026, 5 PM IST. His advice may change priorities — ask the user what he said.

## The case (Project Udyam Digital)
- Fictional operator **Accel Telecom** / **Accel Business** (stands in for Airtel). All data synthetic.
- Goal: digital-first journey where a small business owner discovers the right bundle, buys it and gets activated on a phone, in their language, with minimal human effort.
- Required build: **Advisor** (GenAI, recommends a bundle from the catalogue, explains why), **Quote & checkout** (one monthly price, toggleable add-ons), **Smart KYC** (document upload, extraction, validation, mock GSTIN/Udyam lookups, consent screen), **Tracker** (order status).
- Stretch: voice/WhatsApp front end, back-office view for leads the advisor could not close, propensity score.
- Judges have a private pack: **15 advisor test scenarios run live during the demo**, a KYC answer key, planted signals in the leads data.
- Case data pack `YTL_TrackA_Udyam_Digital_Data` (smb_leads.csv 5,000 leads; product_catalogue.csv 25 products; mock GSTIN and Udyam registries; 47 KYC images). It is NOT inside this folder — ask the user to attach it if analysis needs it. Use 2026-07-15 as "today" for date checks.
- Funnel: 5,000 → 3,406 → 1,974 → 861 → 588 → 368 activated (7.4%). 17.6 days to activate, ~3 chase calls, ~₹15,000 cost per activated SMB.
- Segments: Micro retail & services 55%, Professional offices 25%, Small multi-site 15%, Small manufacturers 5%.

## This project (the app)
- Frontend: plain HTML, CSS and JavaScript. No framework, no build step.
- Backend (added 25 Nov 2026): `backend/`, Python FastAPI + SQLAlchemy (SQLite locally, PostgreSQL in Docker/Azure), Azurite for Blob. Modules: events (shared journey log + WebSocket live feed), orders (tracking token, status steps), reference (catalogue, GSTIN/Udyam lookups), journey (advisor with server-side AI key, consent register, document upload links refused without consent, funnel). 17 pytest tests: `backend/.venv/Scripts/python -m pytest -q` in `backend/`.
- Frontend ↔ backend: `js/config.js` (API address) + `js/backend.js` (`window.AccelSync`: outbox in localStorage, retries, console merges the live feed). Hooks: `logEvent` in `js/events.js`, `writeEvent` in `console/js/core.js`, `ACT.lvReset`, `askAI` in `index.html`. With no backend, everything works as before (this browser only).
- Agreed plan: Azure (Container Apps, PostgreSQL, Redis, Service Bus, Web PubSub, Blob, Key Vault, Azure OpenAI), Android app via Capacitor (describe it as "installable Android app", not "native"), web link + app from one codebase, Razorpay test mode, WhatsApp Cloud API test number, Firebase push. Azure credits: Microsoft for Startups $200 on Manipriyaa's account (LinkedIn verification pending as of 25 Nov); Azure for Students as backup.
- Customer app: `index.html` (phone-shaped app inside a demo console), `data.js` (12 sample applicants K01–K12, registries, catalogue).
- Key scripts: `js/kyc.js` (OCR pipeline, Tesseract.js self-hosted in `vendor/tesseract/`), `js/kyc_flow.js` (8 KYC checks), `js/events.js` (live events + consent log in localStorage), `js/genai.js` and `js/voice.js` (optional Gemini/Claude key, offline fallbacks), `js/propensity.js` + `js/propensity_model.js` (lead score), `js/i18n.js` + `js/lang/` (10 languages), `js/layout.js` (demo console around the phone), `js/newlead.js`, `js/payment.js`, `js/consent.js`.
- Company console: `console/` (live journeys, hand-offs, lead scoring, funnel, drop-off, win-back, what-if), reads `localStorage.accel_events`.
- Analysis: `analysis/funnel.py`, `analysis/propensity.py` (+ `FUNNEL.md`, `PROPENSITY.md`).
- Docs: `README.md`, `HANDOVER.md`, `REPORT.md`, `GENAI_AND_VOICE.md`.

### How to run
- Static site: `python -m http.server 8080` in this folder, then open `http://localhost:8080/` (app) and `http://localhost:8080/console/`.
- OCR worker does not run on `file://`, so always use the server.
- Tests: `http://localhost:8080/tests/applicants_test.html` (expect 12/12), `http://localhost:8080/tests/kyc_test.html` (expect 50/50) and `http://localhost:8080/tests/advisor_test.html` (expect 15/15). **Keep both passing after every change.** Add `?v=N` to the test URL after editing a test page: the browser caches it.
- Backend: `cd backend && docker compose up -d` (API on :8000, docs at /docs; Postgres on :5433; Azurite on :10000). Or without Docker: `backend/.venv/Scripts/uvicorn app.main:app --port 8000` (SQLite).
- **Laptop froze once when Docker started (25 Nov).** `C:\Users\Harsh\.wslconfig` now caps the Docker/WSL VM at 4 GB RAM, 4 CPUs, 2 GB swap; containers have mem limits in docker-compose.yml. Docker Desktop does not auto-start. Prefer the no-Docker run for quick work; stop Docker when done (`docker desktop stop`).

## Weaknesses found (analysis done in the previous session)

### 1. Advisor — DONE 26 Nov 2026
Now `js/advisor.js` (rules engine) + `js/catalogue.js` (all 25 products with every rule, generated from the case CSV). Five questions (new q4: number of locations). Families: Shop Starter (micro), Office Lite/Standard/Plus (offices, unchanged prices), Factory Connect (leased line + firewall when 10+ staff and GST), Multi-site Pro (per location; 8-outlet bakery = ₹28,068 vs real median ₹28,080). Owner's words also switch on add-ons they ask for (CCTV, WhatsApp...). Test: `tests/advisor_test.html` (expect 15/15). Web redeployed. The API image was NOT rebuilt (ACR Tasks blocked on free trial; needs local Docker) — the app uses its own reader when the server has no AI, so nothing is lost.

### 1 (old notes). Advisor (highest priority — judges test it live)
`plan()` in `index.html` (around line 234) picks Office Lite / Standard / Plus almost only by staff count (≤8, 9–15, 16+). It ignores segment, number of sites, `products_of_interest`, and most catalogue rules. Compared with what activated customers in smb_leads.csv actually bought:

| Segment | Activated | Median monthly bundle | What they actually bought (share of customers) |
|---|---|---|---|
| Micro retail & services | 110 | ₹2,480 | P07 SIM 100%, P01 Fibre 100 92%, P19 POS 34%, P22 Wi-Fi 31%, P23 CCTV 30%, P15 WhatsApp 25% |
| Professional offices | 138 | ₹6,580 | P16 Email 100%, P08 52%, P20 Endpoint 49%, P07 48%, P02 44%, P17 Backup 41% |
| Small manufacturers | 37 | ₹15,910 | P08 100%, P16 100%, P05 Leased line 51%, P20 43%, P21 Firewall 38%, P23 35%, P24 IoT 32% |
| Small multi-site | 83 | ₹28,080 | P08 100%, P09 Failover 57%, P01 52%, P19 POS 52%, P02 48%, P23 46%, P10 SD-WAN 46% |

Today: multi-site (K11 8 sites, K12 11 sites) get one single-site Office Plus (~₹10,775); micro retail gets email + antivirus but no POS/CCTV/WhatsApp; manufacturers get office bundles. Suggested fix: segment-aware, per-site, catalogue-rule-driven bundles (respect available_city_tiers, min_employees, min_sites, requires_gstin, requires_one_of), using products_of_interest, still with one clear monthly price. Keep the rule: **AI for language, rules for money and compliance.**
Open decision for the user: may multi-site/manufacturer bundles go beyond the three fixed tiers? (If yes, deck slide 4 needs updating.)

### 2. Lead score in the app (secondary)
- Full model (analysis/propensity.py): AUC 0.705 on June leads, top 20% convert 1.9× average. Fine.
- App model (fields in data.js only): AUC 0.667, l2=300 so weights are near zero; its top 10% converts worse than its top 20% (10.6% vs 11.7%). It lacks `lead_source`, one of the strongest signals — the "+ New customer" form could collect it.

## Decisions and direction so far
- User has not yet chosen which model to improve first; recommended order: advisor, then lead score.
- Do not rebuild in Flutter/React Native before the finale. Optional: wrap the existing web app as an Android APK with Capacitor (voice needs a speech plugin; camera via file input capture).
- Phone ↔ console live sync needs a small backend (today they only share one browser's localStorage). Options: small Azure VM backend (user has used Azure) or Firebase. Never ship an AI key in code.
- Present **Airtel Cloud** (Xtelify, sovereign, Nxtra data centres) as the production platform on the architecture slide; demo can run on Azure/free hosting.
- User does NOT want the site deployed online right now — only run locally.

## Other open points (from HANDOVER.md / REPORT.md)
- Consent screen says IDs are "encrypted"; the demo does not encrypt (rollout commitment).
- Deck's 11.1% conversion is the professional-offices base, not all leads (7.4%).
- Test voice in Chrome and AI features with a real key before the finale.

## Working style the user wants
- Do the work directly; avoid asking the user to run commands unless absolutely necessary.
- Small, careful changes; re-run both tests after edits; explain results in simple words.
- First task in a new session: start the local server and open the app in the preview.

## Azure deployment (26 Nov 2026)
- Subscription: "Azure subscription 1" on Manipriyaa's account, **Free Trial, spending limit On** (checked via API: quotaId FreeTrial_2014-09-01). Expires ~25 Dec 2026. Never click "Upgrade". Budget `accelbiz-budget` alerts at ₹500/₹2,000/₹5,000.
- Resource group `rg-accelbiz` (Central India). PostgreSQL B1ms is NOT allowed in Central India on this trial (SkuNotAvailable), so the DB is `accelbiz-db-indiasouthcentral` in India South Central (Hyderabad). Pass `pgLocation=indiasouthcentral pgName=accelbiz-db-indiasouthcentral` on every redeploy.
- Web app + console: https://wonderful-sea-09c2e5900.5.azurestaticapps.net (Static Web Apps Free, East Asia). API: https://accelbiz-api.agreeabletree-7a91b142.centralindia.azurecontainerapps.io (Container Apps, min 0 / max 1 replica: live hub is in memory until Web PubSub).
- Infra as code: `deploy/main.bicep`; steps in `deploy/README.md`; web build `python deploy/build_web.py`; DB password in `deploy/.secrets.env` (git-ignored). Azure CLI: `C:\Program Files\Microsoft SDKs\Azure\CLI2\wbin\az.cmd`, signed in as Manipriyaa.
- **Gemini on (26 Nov):** Container App secret `gemini-key`, env AI_PROVIDER=gemini, GEMINI_MODEL=gemini-3.5-flash-lite (2.5 models are retired for new users), revision `accelbiz-api--gemini1`. `main.bicep` now has a secure `geminiKey` param: pass it on every redeploy or the advisor goes back to offline. Never print the key. The app retries once if Gemini has a passing error, then falls back to the offline reader. API image is now **v3** (27 Nov, revision `accelbiz-api--v3`): advisor prompt with locations, exact staff and needs, enforced by a Gemini response schema; bands are computed from the exact numbers on the server. New route `POST /api/ai/write` (tasks fix / qa / brief / nudge, prompts kept on the server, 30 calls/min per caller) powers "Ask about this plan", the fix explainer, agent brief and come-back message when no key is typed in the app (`js/genai.js` → server). To redeploy the API: start Docker (`docker desktop start`), `docker build -t accel-api:vN backend`, push to the ACR, `az containerapp update --image ... --revision-suffix vN`, then `docker desktop stop`. ACR cloud builds are blocked on the free trial.
- **28 Nov 2026: Key Vault, Web PubSub and Service Bus are live** (API image v5, revision v5b, max 3 copies). `kv-accelbiz-quzp54` holds all six API secrets; the Container App has a system identity and only Key Vault references. `wps-accelbiz-quzp54` (Free_F1, hub `accel`): consoles get a listen-only address from `GET /api/events/negotiate`, else fall back to `/api/events/stream`. `sb-accelbiz-quzp54` (Basic), queue `journey-events`, SAS rule `api` (Send+Listen): `app/realtime.py` EventBus sends saved events to the queue, a background worker broadcasts them, and if the queue is down the request broadcasts directly. Health shows `realtime` and `queue`. `main.bicep` has all of this (with a user-assigned identity). Never run a laptop API with the live queue's connection string: it would take events meant for Azure.
- **29 Nov 2026: Document Intelligence is live as the backup reader** (API image v6). `di-accelbiz-quzp54` (FormRecognizer F0, free: 500 pages a month, 20 calls a minute), key `docintel-key` in Key Vault. `POST /api/kyc/read?caseId=&slot=` (raw image body) checks consent first, calls prebuilt-read, stores nothing (`app/docread.py`). `js/kyc.js` calls it only when the phone read a sharp, right-type photo without the key field, or the phone reader failed to start; blurry photos are never sent. The `doc_checked` event carries `cloudRead: true`, which the console shows. Tests with it on: applicants 12/12, KYC 50/50, advisor 16/16, backend 25.
- Not deployed yet: Redis, Front Door, Azure OpenAI.
- Main folder is now `C:\Users\Harsh\Downloads\Accel Biz` (teammate's console merged 28 Nov); `accel_changed_2/Accel-Final-Final` is the older copy.
- Staff endpoints are open (no AGENT_API_KEY) and demo reset is on: anyone with the API URL can read masked journey events or reset the demo. Entra ID login is the planned fix.
