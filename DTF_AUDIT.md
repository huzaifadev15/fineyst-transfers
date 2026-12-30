# Fineyst Transfers • DTF Transfers by Size

Local Shopify CLI preview on the `DTF-TEST-updates` branch — [open the DTF product](http://127.0.0.1:9292/products/dtf-transfers). The URL requires the running local development session. Only the unpublished development theme was used. No production publish, Shopify Files creation, paid AI processing or order placement.

## Release decision

**BLOCKED for production verification.** The client now prices two designs at $7.76 and prepares both lines. The separate order service must validate uploads and prices and preserve the lines in the actual invoice. See [backend handoff](BACKEND_REQUIRED_FIXES.md). Local tests intentionally abort writes. The editor can still preview artwork and calculate sizes when an upload fails, but Add to Cart stays disabled.

## Journey and root causes

| Step | Previous behavior and cause | Local change |
|---|---|---|
| Upload | The section tried to disable a submit button inside a nonexistent form. Empty size state could fall through to a generic variant. | The actual DTF button starts disabled. Decode, availability, upload, price and complete-line checks run before serialization. Failed or pending designs block the entire submission. |
| Artwork and editing | Files shared one visible editor. Edits removed the first image. Late results could replace an unrelated file. | Designs own separate revisions, previews, rows, notes and pre-cut state. A new revision cancels its earlier upload. Replacement, removal and switching use the selected design. |
| Physical dimensions | Export pixels divided by 300 could turn 10 inches into 15.84 inches. | DPI seeds a new design only. Text, filters, eraser, color edits, local upscale and Studio preserve physical size. Studio contains layers inside the previous aspect. A changed aspect fits inside the earlier bounds, with a notice. |
| Popular sizes | Only width was read. The selected height was ignored and each choice appended another payable row. | Both bounds are read. The active row is updated, including its quantity. Only Add Another Size inserts a new row. Actual dimensions and an explanation appear when ratios differ. |
| Input validation | Independent clamping distorted the aspect and integer parsing truncated quantities. | Use the existing 0.25–22 inch range on both axes, hundredths precision and positive integer quantities. Invalid rows show a reason and prevent checkout. A dimension change updates the proportional edge. |
| Pricing | A single active set of sizes priced the whole file list. A separate popup and text accordion could disagree with the page. | Product, popup and accordion use the same DTF quote function, approved manual area bands and rendered product tiers. Each size line gets its own discount. Sum rounded unit cents multiplied by line quantity. No pricing table changes. |
| Cart | Each row could receive every artwork URL and a computed sheet length. A repeated variant could collapse into one line. | Each row carries one private artwork and preview, its own print identifier, actual size, base and discounted prices, optional private notes and pre-cut choice. Distinct selected rows remain independent. |
| Checkout | By-size metadata could include feet. The external invoice calculation was unavailable. | The theme serializes all lines after validating current quantity, size, price and artwork. It removes legacy sheet length from DTF transfers and preserves genuine sheet metadata. Private references still go to the service for fulfillment. The service controls final display. |
| Rewards | A hard-coded percentage waited for a total event that was never emitted. No verified DTF rule provider was found. | Suppress the unsupported dollar amount and rate. Re-enable with authoritative eligibility and amount data. |
| Shipping | Product details may override template copy with store metafields. The upsell, footer, countdown and cart could imply 24-hour service. | The DTF page scopes the promise to gang sheets and omits unverified delivery estimates. The known live shipping text and the template fallback are both handled. No merchant metafields were edited. |

### Responsibility boundaries

The theme owns the picker, local decoding, swatches, artwork tools, dimensions, line state, pricing display, cart request construction and checkout serialization. Existing Fabric.js runs the studio and text editor. Single-page PDF preview uses PDF.js loaded from a CDN. The original PDF is retained for printing, with a raster preview. The new 2× upscale uses browser resampling, not AI enhancement. Optional background removal is disabled in this template configuration.

Shopify owns cart persistence and the final checkout surface. The app proxy owns file storage and draft-order issuance. Client checks do not protect native checkout bypasses. No successful backend responses were fabricated. Local serialization tests pass reserved example.invalid references directly to the pure line builder. The real upload guard remains active in browser tests.

## Regression evidence

| Test | Status | Scope |
|---|---|---|
| Local Chrome | PASS | 54 checks including transparent PNG, JPG, SVG, PDF, multiple selection, replacement, invalid and pending uploads, touch controls, Studio pixel undo/redo, crop geometry, swaps, eraser, filters, text, zoom, gallery, recommendations, calculator and reviews. No uncaught theme-script errors in the final run. |
| DTF pricing | PASS | 17 sizes across the homepage and product controls × 12 quantities = 204 comparisons. All 16 product dropdown choices were also exercised on square art. |
| UV by size | PASS | 204 selectable comparisons. No UV price table or product section edits. |
| UV 1 × 1 button comparison | NOT TESTED | No button exists. 12 rows marked N/A in the CSV. Manual, initial, popup and serialization checks still run. |
| DTF and UV gang sheets | PASS | 108 comparisons each. Product selection and URL parameters checked. UV builder totals use client unit prices × requested quantity. |
| Custom dimensions | PASS | 0.25 × 0.25, 4.18 × 4.18 and 10.01 × 10.01 outside the selectable-size matrix. Custom fit and oversize sheet guards also tested. |
| Cart and checkout construction | PASS | Six isolated line combinations, invalid-line rejection and legacy sheet metadata checks. Actual add, increase, minimum, remove and checkout request bodies captured locally, then aborted. |
| Shopify persistence and actual draft totals | BLOCKED | Local tests prohibit writes to the live services. No successful upload or invoice response assumed. |
| Console free of external errors | FAIL | Local Shopify scripts reported blocked requests, origin-trial script CORS and Shop Pay framing or HTTP 403 errors. Analytics, accelerated checkout and uploads were intentionally blocked for writes. See the browser log for the observed failures. |
| Provider cashback | BLOCKED | No authoritative eligibility or amount integration in this workspace. |
| Native EPS, PSD, TIFF and non-PDF AI production | BLOCKED | No verified converter. Use PNG, JPEG, WebP, self-contained SVG or a single-page PDF. Browser TIFF support varies. |
| Paid AI, optional background removal and real-device hardware | NOT TESTED | No paid calls. Screen widths and touch were tested in Chrome emulation. |
| Shopify Theme Check | PASS | 0 errors, 72 warnings. 55 hardcoded routes, 12 HTML branch warnings in FAQs and reviews, 3 block ID uses, one remote asset and one settings-count warning. |
| Additional Liquid skill validator | BLOCKED | The 14-file cached validation reported valid with warnings. The documentation refresh was denied network access and the command exited nonzero. The separate Shopify Theme Check completed successfully. |
| JavaScript syntax and whitespace | PASS | Node syntax checks for theme and test scripts and git diff whitespace check. |

**10 × 10 manual and matching popular totals**

| Quantity | 1 | 14 | 15 | 49 | 50 | 99 | 100 | 249 | 250 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| USD | 7.39 | 103.46 | 88.80 | 290.08 | 259.00 | 512.82 | 444.00 | 1,105.56 | 925.00 |

Other tested quantities are 5, 10 and 25. The [comparison CSV](tests/pricing.csv) reports USD line totals. [Payload evidence](tests/dtf-audit/payloads.json) is in cents. [Browser log](tests/dtf-audit/browser.json) contains individual checks and request failures.

### Visual review and reproduction

Chrome tested widths 1440, 1366, 1280, 768, 390, 375 and 360. Product and editor overflow plus multi-design quantity controls were tested at each width. Manual screenshot review covered desktop and mobile gallery, preview and size controls, and the tablet size layout. The upload failure shown in test screenshots is deliberate. No placeholder success was injected.

| View | Desktop | Tablet | Mobile |
|---|---|---|---|
| Product | [1440](tests/dtf-audit/product-1440.png) | [768](tests/dtf-audit/product-768.png) | [390](tests/dtf-audit/product-390.png) |
| Artwork | [1440](tests/dtf-audit/editor-1440.png) | [768](tests/dtf-audit/editor-768.png) | [390](tests/dtf-audit/editor-390.png) |
| Print sizes | [1440](tests/dtf-audit/sizes-1440.png) | [768](tests/dtf-audit/sizes-768.png) | [390](tests/dtf-audit/sizes-390.png) |
| Subtotal and upload guard | [1440](tests/dtf-audit/subtotal-1440.png) | — | [390](tests/dtf-audit/subtotal-390.png) |

Run from the theme root with Chrome installed. The test dependencies were installed in a temporary directory, outside the theme. With Shopify CLI serving the development preview, run the following in PowerShell.

```powershell
$env:NODE_PATH = "$env:TEMP\fycalcqa\node_modules"
node tests/pricing.cjs
node tests/dtf-browser.cjs
shopify.cmd theme check
git diff --check
```

On another machine install liquidjs 10 and playwright-core 1.66 in the test environment. The pricing runner uses local Liquid rendering and a fully intercepted browser context. The browser runner visits only the localhost product as its entry point, permits page resources and aborts writes. A normal browser session does not have these test guards. Do not submit sample files from a normal preview if the proxy points to the live service.

## File inventory

| Files | Change |
|---|---|
| `sections/main-product-dtf-transfer.liquid`, `assets/dtf-by-size.js`, `assets/theme.css` | DTF controller, state, validation, file controls, subtotal, scoped styles and rewards fallback. |
| `assets/theme.js`, `assets/cart-drawer.js`, `sections/main-cart-items.liquid` | DTF cart path, private fields, previews, validation and DTF-specific cart copy. |
| `assets/design-studio.js`, `assets/design-tools.js` | Physical size preservation and export locking. |
| `sections/pdp-details.liquid`, `snippets/dtf-product-copy.liquid`, `snippets/pdp-price-calc.liquid` | Calculator accordion, metafield handling and shared product quotes. |
| `templates/product.dtf-transfer.json`, `sections/header.liquid`, `sections/footer.liquid` | Shipping scope. The DTF main section supplies a scoped recommendation subtitle. |
| `tests/pricing.cjs`, `tests/pricing.csv`, `tests/dtf-browser.cjs`, `tests/dtf-audit/` | Local tests, totals, logs and screenshots. |
| `DTF_AUDIT.md`, `BACKEND_REQUIRED_FIXES.md` | Technical report and external dependency handoff. |

Other inspected components include `layout/theme.liquid`, `sections/fineyst-instant-price.liquid`, `snippets/cart-drawer.liquid`, `snippets/pdp-upsell.liquid`, `assets/pdp-upsell.js`, `sections/pdp-related.liquid`, `sections/pdp-reviews.liquid`, product templates, settings and the UV and gang product sections.

