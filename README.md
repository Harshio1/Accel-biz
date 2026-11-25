# Accel Biz in 10 Minutes

A prototype mobile app where a small office is **advised, priced, verified and tracked in about 10 minutes**, with a person stepping in only when needed.

> All data is synthetic. Registries, payment, billing and consent logging are simulated.

## The problem

Small offices are rarely lost on price. In a sample of 5,000 leads, only 13% left over price or a cheaper rival, while 59% dropped off at five "not now" moments: couldn't be reached, no time for a visit, slow or confusing quote, paperwork delays, and install or payment slips. Today that means about 17.6 days and 3 chase calls from first contact to go-live.

## The solution

One phone app that handles the whole journey:

1. **Advise:** the owner answers 4 quick questions or types a sentence, and the app picks a bundle
2. **Price:** one monthly price in plain words, with add-ons
3. **Agree:** consent is shown and accepted before any document is taken
4. **Verify:** the owner photographs documents; the app checks them and names the exact fix if something fails
5. **Pay:** the owner pays in the same sitting and the install is booked
6. **Track:** live order status, with a person available if the owner is stuck

**Target:** a first order in about 10 minutes.

## Key features

- **Rules-based advisor:** a rules engine picks the bundle from the product catalogue, so every bundle follows catalogue rules
- **Free-text advisor:** the owner can type a sentence instead of tapping; an AI model fills in the same answers, with an offline keyword reader as fallback
- **Automated document checks:** GSTIN lookup, name match, image sharpness, address-proof age and a required-documents checklist
- **Human hand-off:** a field agent takes over when a document fails twice, an order stalls, a GST-only add-on is chosen without GST, or the owner asks for help. The case arrives pre-filled
- **Multilingual:** English, Hindi, Marathi and Tamil
- **Pilot metrics dashboard:** conversion, time to order, hand-offs and cost per customer, computed live

## Bundles

| Bundle | Staff | Price / month |
|---|---|---|
| Office Lite | up to 8 | ₹2,222 |
| Office Standard | 9 to 15 | ₹4,337 |
| Office Plus | 16+ | ₹10,775 |

## Files

- `index.html`: the app
- `css/demo.css`, `js/layout.js`: the demo console around the phone (top bar; applicants on the left; live journey, company side, tools and AI settings on the right). The phone and the customer app are unchanged.
- `data.js`: sample applicants, GST/Udyam registries and the product catalogue

## Document reading (KYC)

Every document is read from its image in the browser. The sample applicants' images in `docs/` are treated as the uploaded files, and the owner can tap any document tile to upload their own photo instead; both go through the same pipeline. Images never leave the browser.

- `js/kyc.js`: the pipeline. Draws the image on a canvas, converts to grey, upscales small images, stretches the contrast, measures sharpness, finds and corrects tilt, runs OCR (Tesseract.js), retries a few degrees either way if the read is poor, identifies the document by its content and pulls out its fields.
- `js/kyc_flow.js`: the eight checks on the KYC screen, the re-upload (`fix`) and the document tiles.
- `vendor/tesseract/`: Tesseract.js 5.1.1, its LSTM core and the English data (`4.0.0_best_int`), served from this repo. No CDN; reading works with no internet. Browsers block the OCR worker on `file://`, so run it through a local server (below).
- `docs/manifest.js`: the list of files in `docs/`, so a missing document (K05 has no Udyam image) is known without a failed request.
- `docs/retakes/`: three synthetic replacement images for the demo, each stamped "SYNTHETIC SAMPLE" and drawn from the same applicant data: a sharp K04 GST certificate, a K05 Udyam certificate (number `UDYAM-KL-00-5521886`, which is Balaji Realty LLP in the mock Udyam registry) and a K11 electricity bill dated 2026-07-08. The KYC screen offers "Use sample retake" when one exists for the failing document.

What is read from each document:

| Document | Fields | Check |
|---|---|---|
| GST certificate | GSTIN, legal name | GSTIN in the mock registry and Active; legal name matches the registry (tolerant: one wrong letter allowed in words of 5+ letters) |
| Udyam certificate | Udyam number (`UDYAM-XX-00-0000000`), enterprise name | Number present and in the mock Udyam registry |
| Signatory ID | Name, business, ID number (masked at once; the full number is never kept) | Name matches the person in the registry's legal name (proprietorships); for an LLP or company, the ID must be for the registered business and the name must match the lead's signatory |
| Electricity bill | Bill date, billed-to name | Bill date no more than 90 days before 2026-07-15 |

**Sharpness.** Variance of the Laplacian, measured on a grey copy scaled to 760 px wide. A page is mostly blank paper, so the page is split into 32 px tiles and the score is the mean of the top 10% of tiles. Measured on all 47 specimen images:

| Image | Score |
|---|---|
| K04 GST certificate (the blurry one) | **196** |
| Lowest of the other 46 images (an ID card) | 9,627 |
| Range of the other 46 images | 9,627 to 15,852 |
| Synthetic retakes | 21,000 to 22,207 |

**Threshold: 1,000.** About 5 times the blurry image and about 10 times below the lowest sharp one. A document below 1,000 fails as "too blurry" and the message shows the real score and the threshold. Tilt: a correction of more than 2° gives a warning, not a failure (K02 is corrected by 7°).

**Tests.** Run `python -m http.server 8000` in the repo root, then open `http://localhost:8000/tests/kyc_test.html`. It reads every image and compares what it extracts with the values the team read by eye (`certGstin`, `certLegal`, `udyam`, `bill`, `contact` in `data.js`). Those stored values are an answer key for this test only; the app does not use them.

## Console events, consent log and demo tools

- **Live events** (`js/events.js`): each journey writes events to `localStorage.accel_events` (newest last, at most 500) for the company console: journey_started, advisor_answered, bundle_priced, consent_given, doc_checked, verified, handoff_requested, order_placed and stalled. Identifiers are masked (first 2 and last 3 characters).
- **Consent record**: pressing "I agree, continue" saves `{caseId, purpose, noticeVersion, language, ts}` to `localStorage.accel_consents` (notice version `v1`). "Consent log" in the top bar lists them. This log lives only in the browser; it stands in for the audit log a real rollout would have.
- **Withdraw consent**: after consent, the documents, payment and tracker screens show "Withdraw consent and delete my documents". It deletes the photos and everything read from them from the app at once, records `action: "withdrawn"` in the consent log and sends a `consent_withdrawn` event to the console. Before payment the owner goes back to the consent screen; after payment the order stays (billing records follow Accel's legal retention).
- **16+ staff**: the Office Plus bundle adds a soft hand-off (trigger `staff_16_plus`): a specialist call is logged and added to the case, and the order still goes through on the phone.
- **Reset demo** (top bar): clears the event log, the consent log and the pilot metrics. Choosing another applicant never deletes them.
- **Deep link**: `index.html?lead=K07&step=price` opens that applicant at that step (welcome, chat, price, consent). Consent always comes first, so `step=kyc` opens the consent screen; one tick and the owner is on the documents screen.
- **No outside requests** unless an AI key is set (then only the typed sentence goes to the AI service) or the owner taps "Share on WhatsApp". Keys stay in `sessionStorage` for this tab.

## Tests

Run `python -m http.server 8000` in the repo root, then open:

- `http://localhost:8000/tests/kyc_test.html`: reads every document image and compares the result with the answer key (about 1 to 3 minutes).
- `http://localhost:8000/tests/applicants_test.html`: runs K01 to K12 through the full app, including the re-upload and the hand-off after two failures, and checks them against the expected results (about 2 minutes). Your event, consent and metrics logs are restored afterwards.

## Funnel numbers

`analysis/FUNNEL.md` has the numbers behind the pitch (drop reasons, where the 17.6 days go, chase calls against churn, channels, and what winning back the "not now" leads is worth). Reproduce them with `python analysis/funnel.py path/to/smb_leads.csv` (the case pack's file).

## Lead-propensity score

`analysis/PROPENSITY.md`: a score for how likely a new lead is to become a customer, from facts known when the lead arrives. Trained on April–May leads and tested once on June leads it never saw: AUC 0.705, with the top 20% of leads converting at 1.9 times the average. The demo shows a smaller model's score (AUC 0.667, fields in `data.js` only) on each sample applicant in the applicant list and sends it to the console in `journey_started`. The owner never sees it. Reproduce with `python analysis/propensity.py path/to/smb_leads.csv --export js/propensity_model.js`.

## GenAI and voice

**Rule: GenAI where language matters, rules where money and compliance matter.** The AI never decides a pass or fail, a price or a bundle. Every feature uses the key and provider set in Settings (⚙ in the top bar), has an offline fallback, and labels its output as AI-written or not.

| Feature | Where | What is sent to the AI | Without a key |
|---|---|---|---|
| Fix explainer | Documents screen, when a check fails | The failed check results in English, with names swapped for tokens like {1} and IDs already masked; the owner's language | A grey line says the explainer is off; the check messages stay |
| Ask about this plan | Price screen | The owner's question (long digit runs removed) and the catalogue, bundle and add-on data | Offline lookup in the catalogue, labelled "not AI" |
| Agent brief | "Company side" tab in the right column (not on the owner's phone); also sent to the console as `agent_brief` | Hand-off reason, masked journey events (no business name, city or contact), tokenised check results, bundle, lead score | Rule-based brief |
| Come-back message | "Company side" box when an order stalls; console event `nudge_drafted` | The step reached, the bundle name and the owner's language. The name and link are added on the device. | Fixed template |
| Advisor (existing) | Advisor screen | The typed or spoken sentence | Offline keyword reader |

Never sent: document images, ID numbers, phone numbers, the owner's name or contact, the API key.

**Come-back link:** `index.html?lead=K07&step=price&a=0010` reopens the journey with the owner's own four answers (`a`). Consent still comes first, and documents are never in the link.

**Voice:** a microphone button on the advisor screen (English, Hindi, Marathi or Tamil) turns speech into the typed sentence and asks the advisor. It uses the browser's speech service (Google in Chrome), which needs internet; the app says so next to the button and does not record or keep the audio. Browsers without speech recognition show no button. The offline keyword reader understands English only, so Hindi, Marathi and Tamil speech needs an AI key.

## Demo documents for the judges

`demo-docs/` holds 40 extra fake KYC documents for 10 new businesses (not K01–K12), in four folders: `gst-certificate`, `udyam-certificate`, `signatory-id`, `electricity-bill`. Each is stamped "SYNTHETIC SAMPLE". Upload them on the documents screen (tap a tile) to show the app reading documents it has never seen. 38 of the 40 are read exactly; the other 2 are deliberately blurry and are rejected as blurry. `demo-docs/README.md` lists each business and what should happen.
