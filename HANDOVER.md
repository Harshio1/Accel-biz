# Accel Biz app upgrade: handover report

Team Nebula · Airtel Sync 2026, Digital Track · 15 November 2026

This report covers everything built on the `app-upgrade` branch, following the agent brief. All data is synthetic. The operator and product are called Accel throughout.

## 1. Branch and files

Branch `app-upgrade`, five commits on top of the Task 1 baseline. Nothing is pushed to GitHub.

| File | What it is |
|---|---|
| `index.html` | Small, exact edits only: script tags, new English text keys, hooks into the new files. Hard-coded applicant logic removed. |
| `js/events.js` | Task 1 live events (from the earlier agent), extended: consent record, consent log view, 16+ staff soft hand-off, full reset, lead score in `journey_started` |
| `js/kyc.js` | **New.** The document-reading pipeline (OCR, sharpness, tilt, field extraction) |
| `js/kyc_flow.js` | **New.** The eight KYC checks, re-upload, document tiles |
| `js/consent.js` | **New.** Withdraw consent and delete documents |
| `js/deeplink.js` | **New.** `index.html?lead=K07&step=price` |
| `js/propensity.js`, `js/propensity_model.js` | **New.** Lead score in the demo |
| `vendor/tesseract/` | **New.** Tesseract.js 5.1.1, LSTM core and English data, served locally (no CDN) |
| `docs/manifest.js`, `docs/retakes/` | **New.** List of specimen files; three synthetic retake images |
| `tests/kyc_test.html`, `tests/applicants_test.html` | **New.** Automated tests |
| `analysis/` | **New.** Funnel numbers and the lead-propensity model, with scripts to reproduce them |

## 2. The 12 sample applicants

Run by `tests/applicants_test.html` through the real app. **12 of 12 pass.**

| Applicant | Expected | Actual | Result |
|---|---|---|---|
| K01 Vindhya Tours | Fails; fails again; hand-off | GST Cancelled in registry and Udyam number blank, both read from the images; fails twice; hand-off `failed_twice` | Pass |
| K02 Harmony Dental | Passes with a tilt warning | 7° tilt found and corrected; warning; order placed | Pass |
| K03 Ganesh Woodcraft | Passes (happy path) | All 8 checks pass; order placed | Pass |
| K04 Saffron Dental Care | Fails on blur; passes with retake | Sharpness 196 against 1,000; sharp retake passes; order placed | Pass |
| K05 Balaji Realty | Fails (missing); passes with retake | Udyam certificate missing; retake passes; order placed | Pass |
| K06 Saffron Unisex Salon | Fails; fails again; hand-off | GSTIN read one digit off the registry; fails twice; hand-off | Pass |
| K07 Neelgiri Physio | Fails; fails again; hand-off | "Shri Physio Clinic" against "Neelgiri Physio Clinic"; fails twice; hand-off | Pass |
| K08, K09, K10, K12 | Pass | Pass; orders placed | Pass |
| K11 Trinity Bake House | Fails (bill over 90 days); passes with retake | Bill 257 days old; recent-bill retake passes; order placed | Pass |

Offices with 16 or more staff (K05, K08 to K12) also log a soft hand-off (`staff_16_plus`) and still place their order.

## 3. Document reading (Task 3)

Every document is read from its image in the browser; images never leave it. The stored values in `data.js` (`certGstin`, `certLegal`, `bill`, `udyamBlank`, `hasUdyamDoc`) are now used only as the answer key in `tests/kyc_test.html`.

**Pipeline:** grey, upscale, contrast stretch → sharpness (variance of the Laplacian, top 10% of 32 px tiles, at 760 px wide) → tilt found from the text lines and corrected → OCR → retry a few degrees either way if the read is poor → identify the document by its content → extract fields.

| Document | Fields read | Check |
|---|---|---|
| GST certificate | GSTIN, legal name | In the registry and Active; name matches (tolerant of one-letter OCR slips) |
| Udyam certificate | Udyam number, enterprise name | Present and in the Udyam registry |
| Signatory ID | Name, business, ID number (masked at once) | Name matches the registered person (Task 4) |
| Electricity bill | Bill date | No more than 90 days before 15 July 2026 |

**Sharpness measured on all 47 specimen images:**

| Image | Score |
|---|---|
| K04 GST certificate (blurry) | 196 |
| Lowest of the other 46 | 9,627 |
| Range of the other 46 | 9,627 to 15,852 |
| Synthetic retakes | 21,000 to 22,207 |

**Threshold chosen: 1,000.** Tilt warning above 2°.

**`tests/kyc_test.html`: 50 of 50 images match their answer key** (the 47 specimens plus the 3 retakes).

## 4. What is real and what is simulated

| Real (computed by the app) | Simulated (labelled on screen) |
|---|---|
| OCR and field extraction for all four documents | GST and Udyam registries (the case pack's mock files) |
| GSTIN format, checksum, registry status, name match | Payment (UPI) |
| Bill age, Udyam number, ID name match | Billing and install booking |
| Sharpness and tilt from the pixels | The consent log (kept in the browser only) |
| Live events, consent records, withdrawal | Encryption, audit log and automatic deletion (rollout commitments, not built) |
| Lead-propensity score (model trained on the case data) | |

All tiers of Task 3 (A to D) are done; nothing is left labelled "simulated" in the KYC step.

## 5. Other tasks

- **Task 2, consent record:** "I agree" saves `{caseId, action, purpose, noticeVersion v1, language, ts}` to `accel_consents`. The "Consent log" button in the top bar lists them.
- **Withdraw consent (from the privacy note):** a link on the documents, payment and tracker screens deletes the documents and everything read from them, records the withdrawal and sends `consent_withdrawn` to the console.
- **Task 5, 16+ staff:** soft hand-off `staff_16_plus`; the order continues.
- **Task 6, internet and keys:** with no AI key there are no outside requests. Keys stay in `sessionStorage`; none is committed. Only the typed sentence goes to the AI service. The "AI advisor is off" line shows when there is no key.
- **Task 7, tests:** see sections 2 and 3.
- **GenAI and voice:** fix explainer, ask about this plan, agent brief, come-back message with resume link, and a voice button on the advisor. Each has an offline fallback and is labelled. A test with a stand-in AI confirmed that no owner name, phone number, full GSTIN, business name or key is sent. See the README's "GenAI and voice" section.
- **Task 8:** deep link (consent still comes first, so `step=kyc` opens the consent screen); "Reset demo" also clears the pilot metrics.

## 6. Languages

All ten languages on the welcome screen work: English, Hindi, Marathi, Tamil, Kannada, Gujarati, Telugu, Bengali, Punjabi and Malayalam.

- The original Hindi, Marathi and Tamil text stays in `index.html` (`K`, as `English|Hindi|Marathi|Tamil`).
- `js/lang/kn.js`, `gu.js`, `te.js`, `bn.js`, `pa.js`, `ml.js` hold the six new languages (all 205 phrases each); `js/lang/extra.js` holds Hindi, Marathi and Tamil for the 33 phrases that were added in English only.
- `js/i18n.js` merges them into `K` at start-up and registers each language for dates, the AI advisor and voice. A translation missing a `{0}` placeholder is skipped (English shows instead). In the browser console, `accelI18nGaps()` lists any phrase still in English for each language.
- `js/lang/form.js` holds the "+ New customer" form in all ten languages; the form has its own language buttons and passes the choice on to the journey.
- When you add new on-screen text, add it to each `js/lang/*.js` file too; until then it shows in English.
- These translations were machine-written in this session. Have a native speaker of each language read them before the demo.

In `k2m` (the blur message) only the numbers were replaced with the real score and threshold, in all four languages; the wording is unchanged.

## 7. Confirmations

- No API key is committed (checked across all tracked files).
- With no key, the app makes no requests to other sites (checked in the browser).
- No full GSTIN, Udyam or ID number appears in any stored event (checked by the tests).

## 8. Open points before the presentation

1. **The consent screen says IDs are "encrypted".** The demo does not encrypt, and the privacy note calls encryption a rollout commitment. The brief said not to change the consent wording, so it is unchanged. Reword it in all four languages, or be ready to explain.
2. **The deck's 11.1% conversion** matches professional offices only (138 of 1,247 leads). All leads convert at 7.4%; micro retail at 4.1%. State the base on slide 8.
3. Test with a real phone photo of a printed specimen before Tuesday, to confirm the blur threshold holds for camera photos.
4. Translate the keys in section 6.
5. **Add one line to the privacy note** for the new AI and voice features, for example: "With an AI key set, masked check results, plan questions and masked journey events also go to the AI service to write explanations and agent briefs; names and ID numbers are replaced before sending. Voice input uses the browser's speech service." Right now the note only mentions the typed sentence.
6. Test voice in Chrome or Edge with internet and a microphone, and the AI features with a real Gemini key, before Tuesday. They were tested here with a stand-in AI, not a real one.

## 9. How to run

From the repo folder: `python -m http.server 8000`, then open:

- the app: `http://localhost:8000/`
- the document test: `http://localhost:8000/tests/kyc_test.html`
- the applicant test: `http://localhost:8000/tests/applicants_test.html`

Browsers block the OCR worker on `file://`, so always use the local server.
