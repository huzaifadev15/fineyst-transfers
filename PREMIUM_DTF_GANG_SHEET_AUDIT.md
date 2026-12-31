# DTF Gang Sheet - Upload: frontend audit

- Page: `/products/premium-dtf-gang-sheets`
- Local preview: http://127.0.0.1:9292/products/premium-dtf-gang-sheets?country=US
- Date: 31 December 2026, updated 1 January 2027. Branch `dtfgangsheetyestupdate`. Nothing committed, pushed or published.
- Scope: Shopify theme only. No Admin data, prices, builder app, backend or checkout changes.
- Uploads and cart calls were answered by the tests. No artwork file, cart line, order or draft order was created.

## Summary

The theme no longer adds a gang sheet without uploaded artwork or with an invalid quantity, on any path tested. All 45 film and size choices show the approved price and open the matching sheet in the real builder.

**The server still has to enforce the same rules.** The product's Shopify variant has a price of $0, and theme code cannot stop a request sent straight to Shopify or the app.

## Results

| Area | Status | Evidence |
| --- | --- | --- |
| Empty artwork blocked | PASS | 13 cart tests |
| Quantity validation | PASS | 6 tests, including 9,999 accepted and 10,000 refused |
| Prices, totals and cart lines | PASS | 540 orders: 45 choices x 12 quantities, 0 differences |
| Design Studio sheet size | PASS | 9 tests, all nine sheets |
| Design Studio 300 DPI export | PASS | 9 lengths, plus 8 tests for seams, size limit, low-resolution pictures, cancel and formats |
| File type wording consistent | PASS | 2 tests, one per product on this template |
| Online Builder link | PASS | 45 links, and 45 of 45 opened in the real builder |
| File checks | PASS | 8 accepted and 21 rejected files, plus 8 preview, replace and drag tests |
| Content, gallery, links, accordions | PASS | 9 tests |
| Ten widths, 1440 to 320 | PASS | 25 tests |
| Theme Check | PASS | 0 errors. 75 warnings, 72 before. The 3 new ones are the `BlockIdUsage` notice for the preselected film |
| Safari, Firefox, real phones | NOT TESTED | Chrome only. Phones were emulated |
| Real upload, real cart, checkout | BLOCKED | Production writes were not allowed |
| Quantity inside the builder | NOT VERIFIED | The link sends `qty`, but the builder shows no quantity field to compare |

Page suite: 123 of 123. Shared-page suite: 6 of 6.

## What was wrong and what changed

| Problem | Fix |
| --- | --- |
| Add to Cart without artwork added a $16.99 line with "Images: 1" | The cart code asks the page for its order state first. No artwork, checking, uploading and failed all stop with a message beside the button. The image count is the real number of files |
| -1 showed $-16.99. 0, 1.5 and blank showed $16.99 | One check for whole numbers from 1 to 9,999. Invalid input shows a message, no total, and cannot be added |
| The remove-artwork button sat behind the site header and could not be clicked | It is now on the preview |
| No film was selected, so the cart said "DTF" | RGB + CMYK is preselected |
| Design Studio always opened at 22 x 22 and cropped the export to the artwork | It opens at the selected sheet size and exports the whole sheet |
| "Use Design" had no effect on the order on this page | The design is uploaded and becomes the order's artwork. Layers stay editable when it is reopened |
| Online Builder opened on DTF, 2 ft | The link sends length, film, price and quantity in the Build Your Own format |
| "Save Up To 62%" while the size table reaches 68% | The figure is calculated from the size table |
| Automatic discounts at 5, 10, 25 and 50 sheets | Removed. No such rule exists in the theme, and totals are price x quantity |
| Non-image files gave no feedback; nothing was validated | Each file is checked before upload, with a specific message |
| Price, quantity and total had no labels on phones | Labels added |

### Design Studio print quality

**Causes of the 67 DPI file.** The sheet was exported from one browser canvas, limited to 60 million pixels. A 40 ft sheet at 300 DPI has 950 million and would need about 3.8 GB. Separately, the drawing library draws text and shapes through a copy limited to about 2 million pixels, which softens large artwork.

**Fix.** The sheet is now drawn in strips of 512 rows, and a background worker joins them into one normal PNG. Text and shapes are redrawn at full resolution in each strip.

| Sheet | Before | Now | Pixels | Test file | Time here |
| --- | --- | --- | --- | --- | --- |
| 1 ft | 300 DPI | 300 DPI | 6,600 x 3,600 | 0.5 MB | 1.5 s |
| 2 ft | 300 | 300 | 6,600 x 7,200 | 0.9 MB | 2.5 s |
| 5 ft | 213 | 300 | 6,600 x 18,000 | 1.3 MB | 8.6 s |
| 7 ft | 180 | 300 | 6,600 x 25,200 | 1.5 MB | 6.2 s |
| 10 ft | 151 | 300 | 6,600 x 36,000 | 1.7 MB | 7.9 s |
| 15 ft | 123 | 300 | 6,600 x 54,000 | 2.2 MB | 7.6 s |
| 20 ft | 107 | 300 | 6,600 x 72,000 | 2.6 MB | 10.8 s |
| 30 ft | 87 | 300 | 6,600 x 108,000 | 3.5 MB | 18.1 s |
| 40 ft | 67 | 300 | 6,600 x 144,000 | 4.4 MB | 22.4 s |

The test sheets held six items: text, shapes and one picture. Dense photos make far larger files. A separate reader checked every checksum and row of each file. The largest Chrome process peaked at 283 MB for 40 ft, and at 392 MB with a dense picture.

**No hidden quality loss:**

- **Over 20 MB:** the customer sees the size and the lower DPI, and chooses. If they decline, the design stays open. Below 150 DPI the export is refused.
- **Low-resolution pictures:** a sheet made only of such pictures is saved at their real DPI, not enlarged to 300. Beside text or shapes, the file is 300 DPI but the page still warns with the picture's real DPI.
- **While editing:** the toolbar shows the selected picture's real DPI. New pictures start at 300 DPI size, or smaller if they would not fit.
- **PDF or AI opened in the Studio:** it becomes a picture at preview resolution, so the warning can appear. Uploading the PDF without editing keeps the original.

**Still limited:** photo-heavy sheets reach the 20 MB limit even at 1 or 2 ft. That needs a backend change.

## Upload validation

| Format | Result |
| --- | --- |
| PNG, JPG, JPEG, WEBP, SVG | Accepted and previewed |
| PDF | Accepted if it has one page and no password |
| AI | Accepted if saved as PDF-compatible |
| EPS, PSD, TIFF | Off for now, until a conversion service exists. The message asks for a PNG or single-page PDF |

The picker, labels, instructions and messages now name the same formats and the 20 MB limit, on both products that use this template. The Design Studio accepts PNG, JPG, JPEG, WEBP and SVG.

The rest of the site was aligned on 1 January 2027: homepage, FAQs, DTF and UV DTF by Size, and the apparel upload panel. `node tests/file-formats.cjs` checks this at 1440 and 390.

Also rejected: empty, damaged, cut short, renamed, fully transparent, over 20 MB, multi-page PDF, SVG with scripts or linked files, and several files at once. A bad replacement keeps the earlier file.

Two problems warn but do not block: artwork longer than the selected sheet, and low resolution. Files above 120 megapixels are accepted after a structure check, without a preview.

## Content

- **Metafields** (`details_json`, `review_json`) were overriding the theme. This page now uses the theme content; the metafields are untouched.
- **Removed:** the duplicate feature line, free US shipping, the delivery countdown, wash-durability and Pantone claims, puff, reflective and UV styles, "press on anything", and the "Download a Template" answer with no link.
- **Accordions:** all eight are specific to uploaded sheets. Pressing steps match Build Your Own.
- **Reviews:** the 1,582 and 22,860 counts, the DTF by Size summary, the testimonials and the photo strip are hidden here. A real Shopify product rating would still show.
- **Gallery:** the Fineyst printed roll is now first. Two images showing mugs and bottles were taken out, because these transfers are for apparel. One existing Fineyst image was added, making five. No competitor branding was found.

## Regression

| Page | Result |
| --- | --- |
| DTF Transfers by Size | 54 of 54 |
| UV DTF Perma Stickers | 83 of 83 |
| Build Your Own Gang Sheet | 30 of 30 |
| UV DTF Gang Sheet Builder | 37 of 37 |
| Homepage calculators and product prices | 636 cases, 0 failures |
| UV sticker prices | 909 cases, 0 failures |
| Homepage and cart page at 1440 and 390 | PASS |
| Blank apparel add to cart | PASS |
| Design Studio on DTF by Size | PASS, sizes and trimmed export unchanged |

Earlier DTF, UV DTF and gang sheet fixes are still in place, including the uncommitted UV gang sheet work.

**Shared page:** `/products/uv-dtf-gang-sheet-upload` uses the same template. It gets the artwork, quantity, file and Design Studio fixes. Its file type wording is corrected. The rest of its content is unchanged and still has the 62%, volume-discount and delivery-date claims.

## Files changed

| File | Change |
| --- | --- |
| `assets/gang-upload.js` (new) | File checks, upload, preview, warnings, order state, gallery swipe |
| `sections/main-product-premium-dtf.liquid` | Form, quantity, builder link, gallery, page wording |
| `assets/theme.js` | Cart path for gang sheets; real image counts |
| `assets/cart-drawer.js` | Second check on add and checkout for sheets without artwork |
| `assets/design-studio.js` | Sheet size, scaled canvas, full-sheet export at 300 DPI, picture DPI, progress and cancel |
| `assets/sheet-png.js` (new) | Writes a long sheet as one PNG, strip by strip |
| `templates/product.premium-dtf.json` | Content for this product |
| `snippets/product-scope.liquid` (new) | Shows a section for one product on a shared template |
| `pdp-details`, `pdp-qa`, `pdp-related`, `pdp-reviews`, `pdp-ugc`, `feature-tiles`, `media-split` | "Only for product" setting. Blank keeps the old behavior |
| `assets/theme.css`, `sections/footer.liquid`, `snippets/pdp-upsell.liquid` | Info strip wrap, footer and upsell wording for this page |
| `tests/pricing.cjs` | Supplies artwork, now that lines without it are refused |
| `tests/premium-gang-sheet-*.cjs` (new) | Page, real-builder and shared-page tests |

## Admin tasks

1. Replace the `custom_feature_4` metafield, which duplicates `custom_feature_3`.
2. Correct `details_json` and the product description. The description still feeds search engine data and mentions VIVID+ and "We Print for You".
3. Add alt text to the two product images.
4. Correct the content of `uv-dtf-gang-sheet-upload`, ideally on its own template.
5. Confirm that the names and dates in Questions & Answers are real. Only the answers were edited.
6. Confirm the comparison block claims ("Muted / Dull Prints"). They were left as on Build Your Own.
7. Supply a real photo of an uploaded gang sheet if one exists.

## Senior developer requirements

These are in `PREMIUM_GANG_SHEET_BACKEND_REQUIREMENTS.md`. Items 1 to 4 there should be settled before this goes live.

## Decisions

- Approved: EPS, PSD and TIFF off for now. Maximum quantity 9,999 for now.
- To confirm: old cart lines without artwork are refused at checkout, with a message to remove them and upload again.

## Evidence

Everything is in `tests/premium-gang-sheet-audit/`: `before-1440.png`, `before-390.png`, `after-1440.png`, `after-390.png`, cart, upload and studio screenshots, `pricing.csv` (540 orders), `builder-45.csv`, `builder-urls.json`, `export-300dpi.json` and `results-*.json`.

To repeat with the preview running and playwright-core on `NODE_PATH`: `node tests/premium-gang-sheet-browser.cjs cart quantity`. Other groups are `builder`, `uploads`, `rejects`, `artwork`, `studio`, `content`, `pricing`, `export`, `lengths`, `formats`, `wide`, `middle` and `narrow`. `SIZES=8` limits `lengths` to one sheet. Run at most two at a time on an 8 GB computer.
