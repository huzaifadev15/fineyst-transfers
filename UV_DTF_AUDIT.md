# Fineyst Transfers • UV DTF Perma Stickers audit

Branch `uvdtftest2`. Local preview: [UV DTF Perma Stickers](http://127.0.0.1:9292/products/uv-dtf-perma-stickers?country=US) (needs a running `shopify theme dev`; keep `?country=US`, see "Shopify Admin dependencies"). Only the unpublished development theme was used. Nothing was published, uploaded or ordered.

## Release decision

**Theme: ready for staging review. Production ordering: BLOCKED until the backend is verified.** Upload, cart and checkout were simulated in memory. The real upload service, Shopify cart, draft order and invoice were not exercised. See [UV_BACKEND_REQUIRED_FIXES.md](UV_BACKEND_REQUIRED_FIXES.md) and [UV_REQUIRED_MEDIA.md](UV_REQUIRED_MEDIA.md).

## Root causes and before/after

| Area | Before, and why | After |
|---|---|---|
| Empty and $0 orders | Add to Cart was enabled with no artwork. The Shopify variant costs $0, so the generic path could add a $0 line. | The button starts disabled. Artwork, upload, size, quantity and price are all checked before a line is built. A UV line without artwork or price is stopped at the drawer's checkout. |
| Multiple designs | All files shared one editor and one set of sizes. | UV uses the same per-design controller as DTF by Size. Each design keeps its own artwork, size, quantity, notes, die-cut choice and price. |
| Popular sizes | Only the width was read, and each choice added another payable row. | Both dimensions are read, the active row is updated, and artwork proportions are kept with a message. |
| Validation | Bad values were silently changed. | Sizes from 0.25 to 22 in, two decimals, whole quantities from 1. Anything else shows a message and blocks ordering. |
| Editing tools and Studio | Edits could change the physical size or replace the wrong file. | Color swap, eraser, filters, crop, text, upscale and Studio keep the size, options and price of the selected design. |
| Page content | Garment content: fabrics, heat settings, pressing guide. | Eight UV accordion rows, five application steps and the "How to Apply UV DTF Stickers" button, which links to those steps. |
| Claims | "Waterproof & Scratch Resistant", "Wood", $0.00 cashback, conflicting review counts (1,582 and 22,860), 24-hour wording. | Unsupported claims and cashback removed. Review count and reviews section hidden. The 24-hour promise appears for gang sheets only. |
| Cart display | Showed a sheet length on by-size stickers. | Hidden for UV and DTF by size. Kept for real gang sheets. |
| **Header spacing on phones and tablets** (found in the final round; shared by all pages) | The header was measured while sliding off screen. After an upload or a resize the page moved up beneath the fixed header, and the design buttons could not be tapped at the top of the page. | Measured from the header's own top edge. Spacing stays constant while the header is hidden, moving or resizing. Fix is in `assets/theme.js`. |

UV rates, quantity discounts and gang sheet prices were not changed.

## The three failures from the interrupted run

| Test | Cause | Type | Now |
|---|---|---|---|
| Cart increase, decrease, tier change, remove | The test changed the simulated cart while the drawer was still open, then clicked a cart icon covered by the overlay. An interim version bypassed this by calling the drawer from script. That bypass is gone: the test uses the × button, the visible cart icon and the Checkout button. | Test | PASS |
| Second design edited independently | The test clicked a toggle twice and closed the panel it needed. | Test | PASS |
| Deleting artwork activates the other design | Knock-on effect of the test above. | Test | PASS |

Two more findings from the same reruns:

- "Product unavailable": the preview resolved the shopper's country as Pakistan, where every product checked was unavailable. The theme was right to block ordering. The tests now shop as US. Environment.
- Design button could not be tapped on phones and tablets: the header spacing bug above. **Real application bug, fixed**, with a new test at all seven widths.

## Test results

| Test | Status | Scope |
|---|---|---|
| UV browser suite | PASS | 83 of 83, installed Chrome |
| Widths 1440, 1366, 1280, 768, 390, 375, 360 | PASS | Overflow, touch upload, sizing, totals, accordion, cart drawer, header spacing. Emulated viewports. |
| PNG (transparent), JPG, WEBP, SVG, single-page PDF, PDF-compatible AI | PASS (simulated upload) | Decoding, size and enablement are real. The upload response is simulated. |
| Rejected files: corrupt, TXT, EPS, AI without PDF content, empty, blank, scripted SVG, renamed PDF, over 20 MB | PASS | Clear message, ordering stays blocked |
| Failed, pending and unsafe upload responses | PASS (simulated) | Ordering stays blocked |
| Replace, remove, drag and drop | PASS | Replace keeps size, quantity and notes |
| 16 popular sizes, custom sizes, invalid input | PASS | |
| Editing tools and Design Studio | PASS | Includes layers, duplicate, delete, undo, redo |
| Two-design subtotal | PASS | 10×10 ($9.99) + 2×2 ($0.74) = **$10.73** in the editor, drawer, cart page and checkout payload |
| Add to Cart payload | PASS (simulated) | One request after three rapid clicks; two lines; private artwork; no sheet length |
| Cart increase, decrease, tier change, remove, checkout | PASS (simulated) | Real buttons, in-memory cart |
| UV pricing | PASS | 101 sizes, 909 cases, 0 failures: [uv-pricing.csv](tests/uv-pricing.csv) |
| Shared pricing: DTF, UV and both gang sheets | PASS | 636 cases, 0 failures (204 + 216 + 216) |
| Previous DTF browser suite | PASS | 54 of 54 |
| Links and images on the UV page | PASS | |
| Shopify Theme Check | PASS | 0 errors, 72 warnings; same total as before this work |
| JavaScript syntax, template JSON | PASS | |
| Whitespace check (`git diff --check`) | FAIL (cosmetic) | One trailing space at `sections/main-cart-items.liquid:327`, from a later commit. No effect on the page; left as is. |
| Real artwork upload and storage | BLOCKED | Needs a test store and the upload service |
| Real Shopify cart, draft order, invoice, checkout display | BLOCKED | Needs a test store and the order service |
| Accelerated checkout with the $0 variant | BLOCKED | Cannot be enforced by the theme |
| Valid TIFF artwork | NOT TESTED | The file picker offers TIFF, but it is not in the accepted list on the page. Only a damaged sample was tried, and Chrome refused it with a message. |
| Background removal and paid AI tools | NOT TESTED | |
| Physical phones, Safari, Firefox | NOT TESTED | |
| Screen reader | NOT TESTED | |

### 10 × 10 totals

| Qty | 1 | 14 | 15 | 49 | 50 | 99 | 100 | 249 | 250 |
|---|---|---|---|---|---|---|---|---|---|
| Total | $9.99 | $139.86 | $120.00 | $392.00 | $350.00 | $693.00 | $600.00 | $1,494.00 | $1,250.00 |

A larger order can cost less in total than one just below a discount threshold. That is the existing pricing rule and was preserved.

## Screenshots

| View | Before (production) | After |
|---|---|---|
| Desktop, product | [1440](tests/uv-dtf-audit/before-product-1440.png) | [1440](tests/uv-dtf-audit/product-1440.png) |
| Desktop, details | [1440](tests/uv-dtf-audit/before-details-1440.png) | [1440](tests/uv-dtf-audit/details-1440.png) |
| Mobile, product | [390](tests/uv-dtf-audit/before-product-390.png) | [390](tests/uv-dtf-audit/product-390.png) |
| Mobile, details | [390](tests/uv-dtf-audit/before-details-390.png) | [390](tests/uv-dtf-audit/details-390.png) |

More: [two designs](tests/uv-dtf-audit/two-designs-1440.png), [subtotal](tests/uv-dtf-audit/subtotal-1440.png), [cart](tests/uv-dtf-audit/cart-1440.png), [mobile cart](tests/uv-dtf-audit/cart-390.png), [mobile editor](tests/uv-dtf-audit/editor-390.png), [tablet editor](tests/uv-dtf-audit/editor-768.png). Blank thumbnails in the cart are expected: simulated artwork has no real image.

## Modified files

| File | Purpose |
|---|---|
| `sections/main-product-uv-dtf-transfer.liquid` | UV order form on the shared controller, claims, labels, icons |
| `templates/product.uv-dtf-transfer.json` | UV content, steps, related products, hidden unverified sections |
| `sections/uv-application.liquid` (new) | Editable application steps with optional photo or video |
| `assets/dtf-by-size.js` | Film and wording read from the page |
| `assets/cart-drawer.js` | UV checkout guard, sheet length hidden |
| `assets/theme.js` | Header spacing fix (all pages) |
| `assets/theme.css` | UV list markers, still-photo height |
| `sections/main-cart-items.liquid`, `header.liquid`, `footer.liquid` | UV shipping text, quantity validation |
| `sections/pdp-details.liquid`, `pdp-related.liquid`, `snippets/dtf-product-copy.liquid` | UV accordion, optional static card image, stray character removed |
| `tests/uv-pricing.cjs`, `tests/uv-dtf-browser.cjs` (new), `tests/pricing.cjs`, `tests/dtf-browser.cjs` | Regression tests |

Later commits to `main-cart-items.liquid` and `main-product-dtf-upload.liquid` by others were kept. Cart page and gang sheet pricing tests pass on top of them. `main-product-dtf-upload.liquid` no longer sends the `film` value to the gang sheet builder. The builder is outside this repository, so its handling of that is NOT TESTED.

## Shopify Admin dependencies

1. **Markets.** In the preview, products were unavailable to a shopper located in Pakistan. Confirm that is intended. Production showed them available for the US.
2. **Product image.** The image on `uv-dtf-gang-sheet-builder` shows a competitor's branding ("Ninja's Automatic Gang Sheet Builder"). Replace it. The UV page already avoids it.
3. **Reviews.** Connect verified review data, then re-enable the reviews section and count.
4. **Media.** Add the items in [UV_REQUIRED_MEDIA.md](UV_REQUIRED_MEDIA.md).

## Needs merchant confirmation

- Application steps, care text and compatible surfaces, against the film supplier's guidance.
- Whether "FREE FINEYST ULTRA UPGRADE" applies to UV stickers.
- The two published Q&A entries marked "Verified User".
- The cart page's local delivery note does not say "subject to checkout eligibility".

## Rerun the tests

Needs `playwright-core`, `liquidjs` and `commander` on `NODE_PATH`, Chrome, and the preview on port 9292 for the browser suites.

```
node tests/uv-pricing.cjs
node tests/pricing.cjs
node tests/uv-dtf-browser.cjs
node tests/dtf-browser.cjs
shopify theme check
```
