# Fineyst DTF by Size • backend handoff

**Status — BLOCKED for server verification.** This repository contains the Shopify theme. The upload proxy, draft-order service, rewards service and Shopify checkout enforcement are outside it. These are contract requirements and risks, not findings from an inspection of server code. No live files, orders or invoices were created by these tests. No successful backend responses were simulated.

The paths below are verified in theme code. Their implementations and production responses were not tested. Use a separate QA shop, isolated app storage, disposable artwork and a test payment configuration. Do not run order or upload tests against production.

## 1. Zero-dollar and artwork-free orders

**Severity — Critical.** The previous frontend could fall through from an empty editor to the generic variant. A base Shopify variant can cost zero. Theme controls cannot enforce checkout validity on every channel.

**Reproduce in staging.** Try an empty DTF line, a line during upload, a deleted file, an unsupported file, a line without a size, a zero price and a fractional quantity. Check direct cart and accelerated checkout as well as the drawer.

**Frontend.** `assets/dtf-by-size.js` → `decode`, `upload`, `summary`, `lines`. `assets/theme.js` → Add to Cart and `cartItemsFor`. `assets/cart-drawer.js` → `itemProperties`, `checkoutCart`, `requestCheckout`.

**Endpoints.** POST `/apps/gang-sheet-builder/upload`, Shopify Ajax POST `/cart/add.js`, POST `/apps/gang-sheet-builder/checkout`.

Old possible cart body, redacted

```json
{"items":[{"id":"<DTF variant>","quantity":1,"properties":{}}]}
```

Expected for this body — reject without creating a purchasable order or invoice. The upload request is multipart with field `file`. A valid upload must return success and a stable, usable HTTPS reference, e.g. `{"url":"<private HTTPS reference>"}`. The client sends one such reference per size line as `_Artwork` and a separate `_Preview` when needed. See the next section for the resulting cart and checkout shapes.

**Required validation.** Enforce the rules at an authoritative checkout boundary, including native Shopify paths that bypass JavaScript. If a zero-price variant cannot be reliably protected, prevent its direct purchase and require the validated order flow. Resolve the product and variant from trusted store data. Require a finished upload belonging to the same shop and session. Verify content and format, size, safe decoded dimensions, visible print content, file availability and processing status. Reject unknown, external or expired references. Reject invalid dimensions, quantity, unit price and zero or unsafe totals. A stale or invalid line must reject the full checkout with an actionable message.

**Acceptance and tests.** No invalid case above creates a payable draft or order. A valid file plus a valid 10 × 10 line at quantity 1 proceeds for $7.39 before tax and shipping. Confirm that native and accelerated routes cannot purchase the unpriced variant.

## 2. Multiple designs, per-line pricing and quantity changes

**Severity — Critical.** The old frontend kept one set of size rows and attached the upload list to each. A server that replaces entries by variant ID, processes only the last line or trusts stale unit properties could still charge $0.37. Server behavior is unverified.

**Reproduce.** Add square A at 10 × 10 and 2:1 B at 4 × 2, quantity 1 each. Give A notes and pre-cut, B distinct notes with no pre-cut. Switch designs. Try reversing the order, deliberately adding a second size, changing quantity, and removing A.

**Frontend and endpoints.** `assets/dtf-by-size.js` → `quote`, `buildLines`. `assets/theme.js` → `cartItemsFor`. `assets/cart-drawer.js` → `addItems`, `changeItem`, `totalCents`, `prepareCheckout`. POST `/cart/add.js`, POST `/cart/change.js`, GET `/cart.js`, POST `/apps/gang-sheet-builder/checkout`.

Current local cart serialization, redacted and abbreviated. Both rows share the same Shopify variant.

```json
{"items":[
  {"id":"<variant>","quantity":1,"properties":{"_Fineyst print id":"<A1>","Size":"10.00\" x 10.00\"","_Fineyst unit price":"7.39","_Fineyst base unit price":"7.390000","_Artwork":"<A>","_Preview":"<preview A>","_Fineyst design notes":"<A notes>","Pre-cut Transfers":"yes","Film":"DTF"}},
  {"id":"<variant>","quantity":1,"properties":{"_Fineyst print id":"<B1>","Size":"4.00\" x 2.00\"","_Fineyst unit price":"0.37","_Fineyst base unit price":"0.370000","_Artwork":"<B>","_Preview":"<preview B>","_Fineyst design notes":"<B notes>","Film":"DTF"}}
]}
```

Current local checkout request and expected two-line input. URLs, product titles and notes are placeholders.

```json
{"lineItems":[
  {"printId":"<A1>","productTitle":"<product>","size":"10.00\" x 10.00\"","quantity":1,"unitPrice":7.39,"film":"DTF","preCut":"yes","designNotes":"<A notes>","imageCount":1,"artworkUrl":"<A>","artworkUrls":["<A>"],"previewUrl":"<preview A>","previewUrls":["<preview A>"]},
  {"printId":"<B1>","productTitle":"<product>","size":"4.00\" x 2.00\"","quantity":1,"unitPrice":0.37,"film":"DTF","designNotes":"<B notes>","imageCount":1,"artworkUrl":"<B>","artworkUrls":["<B>"],"previewUrl":"<preview B>","previewUrls":["<preview B>"]}
]}
```

**Required implementation.** Preserve every line, keyed by its distinct print identity and validated against the authoritative cart or a signed quote. The current custom-line request has no trusted variant identity. Bind the upload and line to trusted product data server-side. If a new token or product ID is required, coordinate the contract with the theme before release. Never infer prices from a title or trust client metadata. Apply the approved manual area bands to actual dimensions in inches, each from 0.25 to 22 with at most two decimal places. Round area up to the next whole square inch. Use positive integer quantities. Apply 0%, 20%, 30%, 40% or 50% at 1, 15, 50, 100 or 250 respectively per line. Round each discounted unit up to a cent before multiplying by quantity. Recalculate after cart edits. Keep renderer and server rates in sync. Sum all lines in integer cents. Reject partial failures and make retries idempotent.

**Expected output and tests.** A successful response currently needs `{"invoiceUrl":"<validated checkout URL>"}`. Verify the resulting draft has two lines totaling $7.76, independent of order. A × 15 plus B costs $89.17. Adding an extra 3 × 3 at quantity 1 makes $89.54. Removing A leaves $0.37. Compare every boundary in `tests/pricing.csv` and the examples in `tests/dtf-audit/payloads.json` with the draft and checkout. No discount pooling across rows.

## 3. Private artwork, print metadata and notes

**Severity — High.** The prior by-size path computed sheet feet from transfer dimensions. An external mapper could also add a default length or expose raw URLs in public custom attributes. No backend code was available to confirm this.

**Reproduce.** In staging, inspect customer checkout, order confirmation, admin production metadata and fulfillment output for the two-line example above and a genuine gang sheet. Include a legacy by-size cart with `_Fineyst sheet ft` set to 1.

**Frontend and endpoint.** `assets/theme.js` → `cartItemsFor`. `assets/cart-drawer.js` → `normalizeCartArtworkProperties`, `itemProperties`, `prepareCheckout`. POST `/apps/gang-sheet-builder/checkout`.

**Current and expected.** The old by-size fragment could contain `{"size":"10.00\" x 10.00\"","sheetFt":1}`. Current DTF checkout fields are shown in section 2. Keep `size`, `designNotes`, `preCut`, `printId` and the private file associations. Only genuine gang products should carry `sheetFt`. Production should resolve the original file even when the visible preview is a rasterized PDF.

**Required validation.** Identify products from trusted records. Store references and notes as private production metadata, escape user text, enforce access controls, and never copy URLs into public line labels, descriptions or customer-facing errors. A leading underscore is not storage access control. Confirm retention and cleanup of orphaned uploads after replacement or cancellation.

**Acceptance and tests.** Match both original files, previews, notes, and pre-cut choices to the right line after quantity edits. No raw URL or sheet length on by-size checkout. A real 5 ft gang sheet retains its length and builder flow. Confirm the same behavior for legacy carts and customer emails.

## 4. Rewards eligibility and calculation

**Severity — Medium.** No verified DTF loyalty rate, rule source or eligibility endpoint was found. The old amount relied on an unissued total event and a hard-coded percentage. The theme now suppresses the unsupported estimate.

**Reproduce.** Compare a qualifying and non-qualifying account, edit quantities, and compare with the actual loyalty ledger in staging.

**Frontend.** `sections/main-product-dtf-transfer.liquid` and `assets/dtf-by-size.js` → `summary`, `refresh`. No confirmed rewards endpoint or current request payload.

**Required contract.** Provide an authoritative provider integration and documented eligibility, net subtotal, exclusions and rounding rules. Example proposed contract only — request `{"printIds":["<A1>","<B1>"],"currency":"USD"}` bound to the authenticated cart. Return `{"eligible":true,"amountCents":"<provider-computed integer>","currency":"USD"}` with a numeric amount in production. Recompute from trusted account and cart state. Do not accept a client-provided rate.

**Acceptance and tests.** Match the provider for eligible accounts, update on every price or quantity change, and hide the estimate while missing, stale or ineligible. No invented rate or stale $0.00 placeholder.

## 5. Artwork formats and preview service

**Severity — High if native production files are promised.** Chrome cannot directly preview native EPS, PSD, non-PDF Illustrator files or most TIFFs. The legacy file picker listed formats without a reliable print-size or preview path. The current editor blocks unreadable files and supports browser-decodable raster formats, self-contained SVG and one-page PDF or PDF-compatible AI through PDF.js.

**Reproduce.** Try each source format, a corrupt file, a blank transparent design, a multi-page PDF and a 20 MB limit violation. Check a PDF with distinct original and preview.

**Frontend and endpoint.** `assets/dtf-by-size.js` → `decode`, `pdfPreview`, `load`, `upload`. POST `/apps/gang-sheet-builder/upload`, multipart `file`. Current expected response `{"url":"<original>"}`. Files that do not decode locally are rejected before sending.

**Required contract.** If native support is required, provide an isolated converter, original-file verification, print bounds and a private preview. Proposed response `{"url":"<original>","previewUrl":"<preview>","widthPx":1200,"heightPx":600,"status":"ready"}`. Validate type and content, dimensions, resource limits, safe rendering and ownership. Coordinate theme support for the new contract. No automatic paid processing.

**Acceptance and tests.** A supported file produces the correct visible aspect and print-ready original. A failed or pending conversion cannot be purchased. Retest replacements, preview access, PDF page count and cancellation without leaving stale files on a line.

