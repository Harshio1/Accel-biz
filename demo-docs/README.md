# Demo documents for the judges

40 fake KYC documents for **10 new businesses**, in 4 folders: `gst-certificate`, `udyam-certificate`, `signatory-id`, `electricity-bill`. Every image is stamped **SYNTHETIC SAMPLE**.

None of these businesses is one of the brief's 12 sample applicants (K01–K12), and no names are shared with them. Their GSTIN and Udyam numbers do exist in the case pack's mock registries, so the app can look them up, the same way it would look up a real business.

**How to use:** in the app, pick any applicant or tap **+ New customer**, go to the documents screen, and tap each document tile to upload that business's photo from these folders. The app reads it on the device and checks it.

| # | Business | Owner (signatory) | GSTIN | Udyam number | Bill date | What should happen |
|---|---|---|---|---|---|---|
| 01 | Modern General Store | Amit Nair | 03ARVXM3530L1Z1 | UDYAM-KR-00-8761064 | 2026-07-03 | All 4 documents pass |
| 02 | Amrit Pharma Retail | Abdul Mishra | 03BOMXA7819S1ZX | UDYAM-GJ-00-9882981 | 2026-06-20 | All 4 documents pass |
| 03 | Annapurna Medicals | Rekha Menon | 03CBXXA7553N1ZN | UDYAM-TS-00-5158288 | 2026-06-05 | GST certificate is blurry: fails the image check; upload a clear photo |
| 04 | Lakshmi Boutique | Shalini Pandey | 03DIYXL7482Z1Z3 | UDYAM-MH-00-1081526 | 2026-07-07 | All 4 documents pass |
| 05 | Riddhi Hardware | Naveen Gupta | 03DWZXR2983F1ZD | UDYAM-PB-00-1171639 | 2026-05-21 | All 4 documents pass |
| 06 | Apex Bakers | Anjali Gowda | 03EYMXA1177Z1Z5 | UDYAM-KR-00-2770678 | 2026-02-05 | Electricity bill is 160 days old: fails the 90-day check |
| 07 | Krishna Diagnostics | Rajesh Das | 03FHFXK0912R1ZR | UDYAM-MP-00-5208315 | 2026-06-15 | All 4 documents pass |
| 08 | Sahyadri Stationers | Deepak Gupta | 03LAQXS2648P1Z7 | UDYAM-PB-00-0917941 | 2026-06-27 | GST certificate is tilted 6 degrees: straightened automatically, shows a warning, passes |
| 09 | Metro Classes | Venkat Gowda | 03ONLXM9635U1Z5 | UDYAM-MH-00-8789884 | 2026-05-06 | All 4 documents pass |
| 10 | Silver Oak Textiles | Sunita Gupta | 07DYIXS5558H1ZC | UDYAM-DL-00-0019302 | 2026-05-31 | Signatory ID is blurry: fails the image check |

Four sets have a deliberate problem, so you can show the checks catching it: **03** (blurry GST certificate), **06** (bill 160 days old), **08** (tilted GST certificate, straightened with a warning), **10** (blurry ID).

Note: the name check compares the documents with the GST registry. If you upload these on one of K01–K12, the GSTIN on the certificate decides which business is checked, so use all four documents of the same business together.

Bill ages are counted from the demo's fixed "today", 15 July 2026.
