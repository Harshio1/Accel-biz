# GenAI and voice: what was built

15 November 2026 · branch `app-upgrade`, commit "GenAI features and voice input"

## The principle

**GenAI where language matters, rules where money and compliance matter.** The AI never decides whether a document passes, what a price is or which bundle fits. Those stay with the rules engine and the catalogue. The AI explains, answers and writes. Every feature:

- uses the AI key and provider set in Settings (⚙ in the top bar) (Gemini or Claude);
- has an offline fallback, so the app works with no key and no internet;
- labels its output as "AI-written", "rule-based" or "not AI";
- never sends document images, ID numbers, phone numbers, the owner's name or the key.

## The five features

### 1. Voice on the advisor

- **Where:** the advisor screen, a 🎤 button next to "tell me about your office".
- **What it does:** listens in the owner's chosen language (English, Hindi, Marathi or Tamil), puts the words in the box, and asks the advisor automatically when they stop speaking.
- **Honest label on screen:** the browser's speech service (Google in Chrome) does the recognition and needs internet. Accel does not record or keep the audio.
- **Fallback:** no button in browsers without speech recognition. Without an AI key, only English speech is understood (the offline keyword reader is English-only).

### 2. Fix explainer

- **Where:** the documents screen, when a check fails.
- **What it does:** explains the failure in the owner's language, in plain words, and ends with one next step.
- **Example (K07, Hindi):** in effect, "Your certificate says Shri Physio Clinic, but the government record says Neelgiri Physio Clinic. Next step: upload the certificate with the registered name."
- **Why it matters:** paperwork loses 31.7% of owners who had already accepted a quote. It also covers check messages that are not yet translated.
- **Fallback:** a grey line says the explainer is off; the normal check messages stay.

### 3. Agent brief

- **Where:** the "Company side" tab in the operator's right column (never on the owner's phone), and sent to the company console as an `agent_brief` event.
- **What it does:** three lines for the agent: what happened, what to say first, and the next step.
- **Why it matters:** the agent calls without re-asking anything. In the case data, customers who chased once churned at 6%, and those who chased five times at 28%.
- **Fallback:** a rule-based brief from the failed check and the hand-off reason.

### 4. Ask about this plan

- **Where:** the price screen.
- **What it does:** answers the owner's question in their language and gives practical advice. It can explain what a product is generally for (for example, that a static IP is mainly for viewing CCTV from outside or running a server) and whether that fits an office like theirs. Every price, product and rule comes only from the catalogue, the chosen bundle and the add-ons. It offers "Talk to a person" only when the answer depends on their own site, contract or account.
- **Guardrails:** it never offers discounts and never changes a price or bundle. Long digit runs (phone or ID numbers) are removed from the question before sending.
- **Fallback:** an offline catalogue lookup, labelled "not AI".

### 5. Come-back message with resume link

- **Where:** the "Company side" box when an order stalls (never on the owner's phone); the console gets a `nudge_drafted` event.
- **What it does:** writes a short, warm WhatsApp message in the owner's language with a **resume link** that reopens the journey at the same step with the owner's own four answers, for example `index.html?lead=K07&step=kyc&a=0010`. It has "Send on WhatsApp" and "Copy" buttons.
- **Privacy:** the AI writes `{NAME}` and `{LINK}`; the owner's first name and the link are filled in on the device. Consent still comes first when the link opens, and documents are never in the link.
- **Why it matters:** "couldn't be reached" is the biggest leak in the funnel, at 24% of all drops.
- **Fallback:** a fixed English template.

## What each AI call sends

| Feature | Sent to the AI service | Never sent |
|---|---|---|
| Fix explainer | Failed check results in English, with names swapped for tokens like {1} and IDs already masked; the owner's language | Images, ID numbers, names |
| Ask about this plan | The question (long digit runs removed); catalogue, bundle and add-on data | Owner's name, contact, documents |
| Agent brief | Hand-off reason; masked journey events without business name, city or contact; tokenised check results; bundle; lead score | Images, ID numbers, names |
| Come-back message | Step reached, bundle name, owner's language | Name (added on the device), link (added on the device) |
| Advisor (existing) | The typed or spoken sentence | Everything else |

**How names stay on the phone:** before a call, every quoted value (for example “Shri Physio Clinic”) is replaced by {1}, {2} and so on. The AI is told to keep the tokens. When the answer comes back, the app puts the real values back in, on the device.

## How it was tested

| Test | Result |
|---|---|
| All four GenAI features with no key (offline fallbacks) | All work: explainer-off line, catalogue lookup, rule-based brief, template message with a working resume link |
| All four with a stand-in AI that recorded every request | Answers shown in Hindi with names filled back in; events `agent_brief`, `nudge_drafted`, `plan_question` logged |
| Privacy check on every recorded request | No owner name, phone number, full GSTIN, business name or API key was sent |
| Resume link | Opens the right applicant and step with the owner's own answers |
| Microphone button | Appears on the advisor screen |
| 12-applicant regression (`tests/applicants_test.html`) | 12 of 12 still pass |

**Not tested yet:** a live Gemini or Claude model (only the stand-in), and real speech through a microphone.

## Files

| File | Change |
|---|---|
| `js/genai.js` | **New.** The four GenAI features, the shared AI call, the token swap, the fallbacks |
| `js/voice.js` | **New.** The microphone button and speech recognition |
| `js/deeplink.js` | Reads `a=XXXX` so a resume link restores the owner's own answers |
| `index.html` | Two script tags, and one hook that adds the AI cards to the screen |
| `README.md`, `HANDOVER.md` | New "GenAI and voice" section; new text keys; privacy-note line |

## New events for the company console

| Event | When | Data |
|---|---|---|
| `agent_brief` | A case reaches a person | trigger, source (ai or rules), what, say, next |
| `nudge_drafted` | An order stalls | step, source, language, message with {NAME} and {LINK} unfilled |
| `plan_question` | The owner asks about the plan | mode (ai or offline) |

## Before Tuesday

1. **Test with a real Gemini key** (free from aistudio.google.com; paste it in Settings (⚙ in the top bar)). The real wording will differ from the stand-in.
2. **Test voice in Chrome or Edge** with internet and a microphone. Hindi, Marathi and Tamil speech needs the AI key.
3. **Add a line to the privacy note**, for example: "With an AI key set, masked check results, plan questions and masked journey events also go to the AI service to write explanations and agent briefs; names and ID numbers are replaced before sending. Voice input uses the browser's speech service."
4. **Tell the console teammate** about the three new events above.
5. **Translate 15 new labels:** `aiex`, `aiexl`, `aiexw`, `qah`, `qaph`, `qab`, `qal`, `qaoff`, `qaho`, `qahint`, `mic`, `micon`, `micl`, `micerr`, `micno`. The AI answers themselves already come in the owner's language.

**Line for the panel:** "GenAI where language matters, rules where money and compliance matter. Names never leave the phone, and everything works offline without a key."
