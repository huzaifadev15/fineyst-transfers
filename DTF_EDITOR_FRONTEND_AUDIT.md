# DTF Transfers by Size: post-upload editor audit

Date: 1 January 2027. Branch: `dtf-advanced-editor`. Local work only: nothing committed, pushed, published or ordered.

- Reference: https://ninjatransfers.com/products/dtf-transfers
- Local preview: http://127.0.0.1:9292/products/dtf-transfers?country=US

## How the reference was compared

The reference's upload page was opened read-only at 1440 and 390 px. Its editor only opens after a real upload to its servers, so no artwork was sent. Everything about the reference after upload comes from the three desktop screenshots supplied with the task.

Not independently verified on the reference: its phone and tablet editor, the contents of its full size list, its exact scroll offsets, and how its cumulative discounts are calculated.

## Before and after

| Area | Before | Reference | Now |
|---|---|---|---|
| Desktop layout | Three uneven columns for step 1 only; sizes, cart and products stacked below | Side cards pinned, center scrolls | 25/50/25 grid, 1392 px wide. Both side panels pinned under the header, center scrolls with the page |
| Cart | At the bottom of the page | Price card always in view | Add to Cart sits in the pinned right panel |
| Size guide | Fixed 6 garments, size captions, hover | Hover, garment detail, order this size | Six garments, hover (mouse) or tap, large preview, Use This Size |
| All sizes | None | "View all print sizes and locations" | Dialog with 23 entries in 5 categories and 9 locations |
| Tall artwork | Captions could show a height above the 22″ limit | Not verified | Every caption is a size that can actually be ordered |
| Canvas | Ruler lines spanned the canvas, one zoom level | Lines match the artwork | Lines match the artwork edges; zoom to 400%, drag, Fit |
| Background preview | None | Checker, black, white, color | Checker, black, white, custom |
| Steps | 1 and 2 | 1 and 2 | 1 Customize, 2 Sizes, 3 Options and Quantity |
| Phone | One long column, size guide first | Not verified | Your Image / Size Guide tabs, full-screen size list, bottom subtotal bar |

The page shown before upload was compared pixel by pixel at four widths. The only difference was a thumbnail still loading in the gallery.

## Behavior worth knowing

- **Pricing is unchanged.** All sizes and prices come from the existing engine in `dtf-by-size.js`. The discount still applies to each line separately, and the panel says so. The reference advertises cumulative discounts; Fineyst has no approved rule for that, so none was added.
- **Use This Size** fits the artwork inside the recommended size without stretching it, and keeps quantity, notes and pre-cut. If the design already has that size, the existing row is selected instead of adding a duplicate. Shapes too thin to print at that size are refused.
- **Garment color and background preview** never change the artwork or the print file.
- **Below 1100 px** the editor becomes one column. The bottom bar hides while typing, next to the real Add to Cart button, and outside the editor.
- **"Edit with AI"** only ever opened the Design Studio, which has no AI in it. It is now one button named Design Studio.
- **Garment swatches** were reduced from nine to White, Black, Grey, Red, Blue and custom, as requested.

## Settings in the theme editor

- **Size preview** blocks: the garment photos, maximum print size, artwork position, and whether the garment shows in the six-item guide.
- **Print size** blocks: one per entry in the full list, with category, location, size, photo, note and artwork position.

The recommended sizes reuse the existing Popular Size list and size guide where possible. These are starting values that Fineyst should confirm before launch: every Toddler size, Youth Left Chest and Sleeve, and the Full Back sizes.

## Missing garment photos

Only six transparent Fineyst blanks exist: T-shirt, cap, polo, tote, hoodie and apron. No competitor image was used or downloaded into the project.

| Missing photo | What is shown now |
|---|---|
| Youth T-shirt | Adult T-shirt photo |
| Toddler T-shirt | Adult T-shirt photo, labeled as such |
| T-shirt back (adult, youth, toddler) | Front view, labeled |
| Hoodie back | Front view, labeled |
| Sleeve close-up (T-shirt, hoodie) | Small print on the sleeve of the front view |
| T-shirt with a chest pocket | Polo, labeled |

Use neutral white photos with transparent backgrounds, at least 800 px wide. Each can be added in its Print size block without code.

## Tests

Uploads were mocked and every other write request was blocked.

| Check | Result |
|---|---|
| New editor checks: order logic, dialogs, pinned panels, 12 widths from 1920 to 320 px, three artwork shapes | 120 of 120 |
| 10×10 at 1 / 15 / 50 / 100 / 250 | $7.39 / $88.80 / $259.00 / $444.00 / $925.00 |
| Manual, Popular and Size Guide at the same size | Same price |
| Existing pricing suites | 636 and 909 cases, 0 failures |
| Existing DTF by Size suite | 54 of 54 |
| UV DTF by Size (Perma Stickers) | 83 of 83 |
| DTF gang sheet pages | 30 of 30 |
| File formats; shared gang sheet code | 76 of 76; 6 of 6 |
| UV builder, premium and UV upload gang sheet suites | Pass, except two outdated checks (below) |
| Theme Check | 0 errors, 75 warnings (same as before) |

Two gang sheet checks fail because the live product title is "UV DTF Gang Sheet - Upload" while the checks expect "Upload Your UV DTF Gang Sheet". The title comes from Shopify Admin, the handle is unchanged, and the same checks fail on `main`. They were left as they are. Gang sheet pages do not load any file changed here.

The heavy suites crashed the test browser when several ran at once on this PC. Every affected group was run again alone, and the results above are from those runs.

Limits of these tests: Chrome only. Phone sizes were emulated, so the on-screen keyboard, the iOS safe area and Safari still need a check on a real phone. No real upload, cart or checkout was completed.

## Files

| File | Change |
|---|---|
| `sections/main-product-dtf-transfer.liquid` | New editor structure, dialogs, settings |
| `assets/dtf-editor.css`, `assets/dtf-editor.js` | New. Load on this product only |
| `snippets/dtf-editor-close-icon.liquid` | New |
| `assets/dtf-by-size.js` | Adds functions that read the order and set a size or quantity. Price calculation unchanged. Shared with UV DTF by Size |
| `templates/product.dtf-transfer.json` | Garment and print size entries, swatches, guide title |
| `tests/dtf-editor-browser.cjs`, `tests/dtf-editor-lib.cjs` | New checks |
| `tests/dtf-browser.cjs` | One step follows the renamed Design Studio button |

Screenshots: `tests/dtf-editor-audit/before` and `tests/dtf-editor-audit/after` (`editor-*`, `guide-*`, `size-modal-*`, `garment-preview-*`, `hover-*`, `scroll-*`).
