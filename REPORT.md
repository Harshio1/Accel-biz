# Accel Biz: everything built in this session

Team Nebula · Airtel Sync 2026, Digital Track · 15–16 November 2026

This report covers all the work done with Claude on the Accel Biz app, from Task 3 of the agent brief to the final demo console. The app is a phone-shaped web prototype for "Project Udyam Digital": a small office goes from interest to a placed order in one sitting. All data is synthetic; the operator and product are called **Accel** throughout.

**Final deliverables**

| File | What it is |
|---|---|
| `Accel-Final-Final.zip` | The complete app, 84 files, ready to run or upload to GitHub |
| `Accel_Biz_Final_Report.pdf` | This report |
| `Nebula_VelloreInstituteOfTechnology_updated.pptx` | The deck, with 9 small text edits so it matches the app |
| Earlier PDFs | Handover report, funnel numbers, lead propensity, GenAI and voice, README |

**Final test results:** `tests/applicants_test.html` passes **12 of 12** applicants; `tests/kyc_test.html` matches **50 of 50** document images.

---

## 1. Starting point

The previous agent had finished **Task 1** (live events to `localStorage.accel_events` for the company console). The brief listed Tasks 2 to 8 still to do. The app is plain HTML, CSS and JavaScript: no framework, no build step, no backend.

## 2. Task 3: reading documents from the images (the core work)

**Before:** the app decided results by applicant id (K04 "blurry", K05 "missing", K02 "tilted") and used values the team had typed in by eye. Re-uploads were scripted. Only the GST certificate was read, using a CDN.

**After:** every document is read from its image, in the browser, offline.

- **Self-hosted OCR:** Tesseract.js 5.1.1, its LSTM core and English data in `vendor/tesseract/`. No CDN; works with no internet.
- **One pipeline for all four documents** (`js/kyc.js`): grey → upscale → contrast stretch → **sharpness** (variance of the Laplacian) → **tilt** found from the text lines and corrected → OCR → retry a few degrees either way if the read is poor → identify the document by its content → extract fields.
- **Fields read:** GSTIN and legal name (GST certificate); Udyam number (Udyam certificate); name and masked ID number (signatory ID); bill date (electricity bill).
- **Checks** (`js/kyc_flow.js`): GSTIN in the mock registry and Active; legal name matches (tolerant of one-letter OCR slips); Udyam number in the registry; bill under 90 days; ID name matches the registered person (**Task 4**, no longer always passing).
- **Sharpness threshold:** measured on all 47 specimen images. The blurry K04 GST certificate scores **196**; the other 46 score **9,627 to 15,852**. Threshold set at **1,000**. The blur message now shows the real score.
- **Re-upload reads the new file.** A failure counts only when the new file really fails; two real failures hand off to a person.
- **Synthetic retakes** in `docs/retakes/` (sharp K04 GST, K05 Udyam, recent K11 bill), each stamped "SYNTHETIC SAMPLE", with a "Use sample retake" button.
- **Upload your own:** tap any document tile to upload a photo; it goes through the same pipeline.
- OCR fixes found while testing: the title "GST Registration" being read as a GSTIN; "Z" read as "7"; a stray extra character in a GSTIN.

**Result:** 50 of 50 images match their answer key; all 12 applicants behave as the brief's expected-results table says.

## 3. Tasks 2, 5, 6, 7 and 8

- **Task 2, consent record:** "I agree" saves `{caseId, purpose, noticeVersion v1, language, time}`; a **Consent log** view lists them.
- **Task 5, 16+ staff:** offices on Office Plus log a soft hand-off (`staff_16_plus`); the order still goes through.
- **Task 6, internet and keys:** no outside requests without an AI key; keys stay in the browser tab; none committed; only the typed sentence went to the AI.
- **Task 7, tests:** `tests/kyc_test.html` (all images) and `tests/applicants_test.html` (all 12 applicants through the real app, logs restored afterwards).
- **Task 8:** deep link `index.html?lead=K07&step=price` (consent still comes first); Reset demo also clears pilot metrics.

## 4. Withdraw consent

The privacy note promised owners could withdraw consent and erase their data from inside the app; the app could not. Now a link on the documents, payment and tracker screens **deletes the photos and everything read from them**, records "withdrawn" in the consent log, and sends `consent_withdrawn` to the console. Before payment the owner returns to an unticked consent screen; after payment the order stays.

## 5. Funnel analysis (`analysis/FUNNEL.md`, `analysis/funnel.py`)

From the case pack's 5,000 leads, reproducible with one command:

- **59.0%** of lost leads dropped at the five "not now" moments; only **13.4%** over price.
- **31.7%** of owners who had accepted a quote were lost at paperwork.
- **12.8 of the 17.6 days** are lead to KYC complete: the part the app does in one sitting.
- **Chase calls track churn:** 1 call → 6% churn in 6 months; 5 calls → 28% (a correlation).
- **Referral** converts at 14.8% for ₹4,099 per customer; field sales at 7.3% for ₹24,335.
- Winning back a third of the "not now" leads ≈ **+163 customers per 5,000 leads, ₹1.35 crore first-year revenue** per quarter of leads (scenario, median bundle).
- The deck's 11.1% conversion is the professional-offices segment (correctly labelled on slide 8).

## 6. Lead-propensity score (`analysis/PROPENSITY.md`, `analysis/propensity.py`)

- Logistic regression in plain Python, using only facts known when a lead arrives (no leakage).
- **Honest test:** fit on April, tune on May, test once on June leads it never saw.
- **AUC 0.705** (best single-field rule 0.632); the top 20% of leads convert at **1.9×** the average; the bottom 40% hold only 14% of customers.
- Routing tiers: High (person first), Medium (self-serve, person when stuck), Low (self-serve plus referral and resume link).
- A smaller model (AUC 0.667, fields in `data.js` only) shows a score on each sample applicant, company side only.

## 7. GenAI and voice (`js/genai.js`, `js/voice.js`)

Rule: **GenAI where language matters, rules where money and compliance matter.** Every feature has an offline fallback and is labelled.

1. **Voice:** a 🎤 button on the advisor (English, Hindi, Marathi, Tamil).
2. **Fix explainer:** a failed check explained in the owner's language, addressed to them as "you".
3. **Agent brief:** what happened, what to say first, next step, for the agent at hand-off.
4. **Ask about this plan:** practical answers; prices and products only from the catalogue.
5. **Come-back message:** a WhatsApp nudge with a **resume link** that keeps the owner's answers.

**Privacy:** names and quoted values are swapped for tokens like {1} before sending and filled back in on the device. A test with a stand-in AI confirmed no owner name, phone number, full GSTIN, business name or key is sent.

## 8. The slide deck

Nine small text edits on slides 3, 4, 6, 7 and 9 so the deck matches the app (documents read on the phone, voice, consent withdrawable, encryption and audit log described as rollout commitments, AI-written agent brief, annexure footnote). Every edited slide was rendered in PowerPoint and checked. Not changeable: the slide 6 diagram is a picture that still says "Airtel" in two boxes.

## 9. Local deployment and bugs found by testing

The app runs at `http://localhost:8080` from `Downloads\Accel-biz-FINAL`. Testing it like a user found and fixed:

- **Blank first screen** on page load (a script order problem the tests had hidden).
- **Agent brief and come-back message shown on the customer's phone:** moved to the company side.
- Plan-question box not clearing; the page jumping to the top after each question.
- AI plan answers too cautious; the fix explainer writing as the owner ("my bill") instead of to them.
- The app now **opens in English** for every applicant (other languages one tap away).
- The test page's frame was too small and could test an old cached copy: now full-width and always fresh.

## 10. The demo console (`css/demo.css`, `js/layout.js`)

Everything outside the phone was redesigned; the phone and the customer app are unchanged.

- **Red and white** (console red `#C40000`; the phone keeps `#E40000`, matching the deck).
- **One screen, no scrolling** at 1366×768, 1536×864 and 1920×1080; uses the full width.
- **Red top bar:** brand, status pills (synthetic data, OCR on device, AI on/off) and the tools: Pilot metrics, Consent log, Simulate stall, ⚙ Settings (AI key, model, stall timer in a pop-up), Reset demo.
- **Left:** the 12 applicants with scenario tags, lead scores and a filter (All / With issues / Clean).
- **Right:** Live journey (current applicant, a 7-step tracker, four stats) and two tabs: **Activity**, a live timeline from first step to last with arrows and time since start; and **Company side**, which opens on its own at a hand-off.

## 11. "+ New customer" (included)

A flow found in the working copy during this session (`js/newlead.js`, not written in this chat): someone without a lead link answers a few questions (name, mobile, business, type, staff, city, spend) and then starts the normal journey with their own document uploads. It was checked to open correctly with no errors, and the 12-applicant test passes with it included.

## 12. What is real and what is simulated

| Real (computed by the app) | Simulated (labelled) |
|---|---|
| OCR and field extraction for all four documents, offline | GST and Udyam registries (the case pack's mock files) |
| GSTIN format, checksum, registry status, name match, bill age, Udyam number, ID name | Payment (UPI), billing and install booking |
| Sharpness and tilt from the pixels | The consent log and events (kept in the browser) |
| Live events, consent records, withdrawal and deletion | Encryption, audit log and automatic deletion (rollout commitments) |
| Lead-propensity score; funnel analysis | The CRM behind a lead link |
| GenAI features (with a key) and their offline fallbacks | |

## 13. Open points before the presentation

1. Test with a **real Gemini key** and the **voice button in Chrome** (both were tested with stand-ins here).
2. ~~Translate the English-only labels~~ Done: all ten languages are complete (see section 16). A native speaker should still read through each one before the demo.
3. **Privacy note:** add one line about the new AI features and voice (suggested wording in `HANDOVER.md`).
4. **Consent screen** says IDs are "encrypted": reword, or explain it as a rollout commitment.
5. **Slide 6 diagram** still shows "Airtel" in two boxes.
6. Tell the console teammate about the new events: `consent_withdrawn`, `agent_brief`, `nudge_drafted`, `plan_question`, and `leadScore` in `journey_started`.
7. Record a **backup demo video**; press **Ctrl+Shift+R** after any update.

## 14. How to run

Unzip `Accel-Final-Final.zip`, open a terminal in that folder and run `python -m http.server 8080`, then open:

- the app: `http://localhost:8080/`
- the applicant test: `http://localhost:8080/tests/applicants_test.html` (about 2 minutes, expect 12 of 12)
- the document test: `http://localhost:8080/tests/kyc_test.html` (about 2 minutes, expect 50 of 50)

Browsers block the OCR worker on `file://`, so always use the local server.

## 15. Files in the final build

| Area | Files |
|---|---|
| App | `index.html`, `data.js` |
| Scripts | `js/events.js`, `js/metrics.js`, `js/i18n.js`, `js/lang/` (6 languages + Hindi/Marathi/Tamil additions), `js/kyc.js`, `js/kyc_flow.js`, `js/consent.js`, `js/genai.js`, `js/voice.js`, `js/propensity.js`, `js/propensity_model.js`, `js/deeplink.js`, `js/layout.js`, `js/newlead.js` |
| Styles | `css/demo.css` |
| Documents | `docs/` (47 specimens, `manifest.js`, 3 retakes) |
| OCR engine | `vendor/tesseract/` |
| Tests | `tests/kyc_test.html`, `tests/applicants_test.html` |
| Analysis | `analysis/funnel.py`, `FUNNEL.md`, `propensity.py`, `PROPENSITY.md` |
| Docs | `README.md`, `HANDOVER.md`, `GENAI_AND_VOICE.md`, `REPORT.md` |

## 16. Latest additions

- **"Need a person? Talk to us"** on every phone screen (not repeated where the screen already offers a person).
- **`demo-docs/`**: 40 fake documents for 10 new businesses (not K01–K12), 4 folders by type, for showing judges the app reading unseen documents. 38 of 40 read exactly; the 2 deliberately blurry ones are rejected as blurry; the deliberately tilted one is straightened with a warning; the 160-day-old bill fails the 90-day check.
- **Reader fix found while testing these:** the tilt warning now comes only from the measured tilt of the photo, not from the small rotations the reader tries to improve a poor read. The 50-image test still passes 50 of 50 and K02's 7° tilt is still caught.
- **Console tidy-up:** the top bar keeps only the brand, the three demo tools in one group (Pilot metrics, Consent log, Simulate stall), the AI status (opens Settings), Settings and Reset. The applicant list has a labelled **Lead score** column. On the test page the phone comes first.
- **Pilot metrics, redesigned** (`js/metrics.js`): four headline tiles (conversion, time to order, follow-up calls, cost per customer), each with the deck's "today" and target; a funnel bar chart; a short list of other measures; and the journeys table. The numbers and formulas are the same as before.
- **All ten languages work** (`js/i18n.js`, `js/lang/`): Kannada, Gujarati, Telugu, Bengali, Punjabi and Malayalam are no longer "coming soon". Every one of the 205 on-screen phrases is translated, and Hindi, Marathi and Tamil now also cover the 33 phrases that had been English only (document reading, withdraw consent, AI explainer, plan questions, voice). Dates, the AI advisor's reply language and the voice button follow the chosen language. Product names from the catalogue stay as they are. A phrase whose translation lost a {0} placeholder falls back to English automatically.
- **"+ New customer" form in all ten languages** (`js/lang/form.js`): the form now has the language buttons at its top, every label, hint and error message is translated, and the language chosen there carries on into the advisor and the rest of the journey.
- **Company console (`console/`), connected:** the teammate's console design now runs on the case pack's 5,000 real leads (`console/tools/prepare_data.py` → `console/data/leads.js`) instead of generated data, and every check number in the console brief matches. It reads the app's `accel_events` live, so a journey in the app shows in the console within about a second. It writes back only `case_assigned` and `case_resolved`. New screens: Live journeys and Funnel. Open it with **Company console ↗** in the app's top bar. Details in `console/README.md`.
