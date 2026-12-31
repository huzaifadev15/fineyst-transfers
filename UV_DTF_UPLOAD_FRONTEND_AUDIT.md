# UV DTF Gang Sheet - Upload: frontend audit

Date: January 1, 2027. Branch: `uv-dtf-gang-sheet-upload-fixes`.

The UV upload page now has its own prices, film, content, images and builder link. The normal DTF upload page passed its full regression. Nothing was committed, pushed or published. No artwork, cart or order was created in the store, and no Shopify Admin data was changed.

**Not ready to sell yet:** checkout pricing depends on server work that could not be tested here. See `UV_DTF_UPLOAD_BACKEND_REQUIREMENTS.md`.

## Preview

The preview needs the Shopify CLI server running on this computer.

- UV: http://127.0.0.1:9292/products/uv-dtf-gang-sheet-upload
- DTF: http://127.0.0.1:9292/products/premium-dtf-gang-sheets

## What changed on the UV page

| Area | Before | Now |
| --- | --- | --- |
| Prices | DTF prices from $16.99, with a 7 ft sheet | Nine UV prices. Default is 6 Inches, 0.5 ft, $10.99. No 7 ft |
| Film | RGB + CMYK, Glitter, Glow, Gold Foil, Silver Foil | One fixed "UV DTF" label. The cart gets `Film: UV DTF` |
| Builder link | No options sent | Sends `film=uv-dtf`, length, price, quantity and the UV sizes |
| Features | "Ready-to-Press" twice, T-shirt icons | The six requested UV features |
| Lowest price | $0.02/sq in | $0.03/sq in, worked out from the sizes (40 ft is $0.0261, rounded up) |
| Savings | "Save Up To 62%" | "Save More on Longer Sheets", as on the UV Builder page |
| Shipping | Delivery date countdown | "Gang sheets ship within 24 hours", plus the $75, 10 mile local delivery text |
| Reviews | 1,582 and 22,860 reviews, customer photos | Removed |
| Details | Garment, pressing, wash and Names & Numbers content | Seven UV sections, including the application guide and artwork setup |
| Application | DTF pressing guide and video | The six requested steps. The guide button links to them |
| Gallery | Gang sheet photo plus two DTF images | Gang sheet photo plus four UV photos already used on the UV Builder page |
| Hard goods | Included Sublimation Kitchen Towel and "Ships in 24 Hours" | 12 hard goods. No shipping claim |
| Questions | Tea towels, DTF patches | Five UV questions, with no names or "Verified" badges |
| Search data | Garment description, $16.99 | UV description, $10.99 |

Upload checks, Design Studio, quantity limits and file formats still use the same shared code.

## Results

| Check | Status | Result |
| --- | --- | --- |
| UV price, total and mocked cart line | PASS | 108 of 108: `tests/uv-upload-audit/pricing-108.csv` |
| UV sizes and prices match the UV Builder page | PASS | All nine, read from both pages |
| Real builder, film, price and sheet | PASS | 9 of 9, for example 6 Inches opens as UV DTF, 0.5 ft, $10.99 |
| Real builder, length menu | FAIL | 8 of 9. The app has no 0.5 ft menu entry, so 6 Inches shows "1 ft" there. App-side |
| Builder uses the quantity | BLOCKED | The link sends it, but the builder does not show it |
| Artwork, duplicate click and cart safety | PASS | 12 of 12 |
| Quantity 1 to 9,999, and calculator links | PASS | 2 of 2 |
| Accepted files | PASS | 7 of 7 |
| Rejected files, including EPS, PSD and TIFF | PASS | 21 of 21 |
| Design Studio sizes, empty design, Use Design | PASS | 3 of 3. All nine canvases match. 6 Inches is 22 x 6 in |
| Studio export at 300 DPI | PASS | 9 of 9. 6 Inches is 6600 x 1800 px, 40 Feet is 6600 x 144000 px |
| Content, hard goods and search data | PASS | 7 of 7 |
| Images, links and layout shift | PASS | 3 of 3. Shift score is 0.011 |
| Desktop: 1440, 1366, 1280, 1024 | PASS | 8 of 8 |
| Mobile and tablet: 768, 430, 390, 375, 360, 320 | PASS | 17 of 17, with swipe on phones |
| Theme Check and JavaScript syntax | PASS | 0 errors. The 75 warnings are the same number as before |
| Real upload, cart and checkout | BLOCKED | Not run, to avoid creating store data |
| Safari, Firefox and real phones | BLOCKED | Not available here. Chrome only |

Some tests timed out when several browsers ran together (three Design Studio tests, the hard goods arrow and the calculator link test). All passed when run again with less running.

The console showed only requests that the tests blocked, mocked artwork links that do not exist, and a Shopify script that the local preview cannot load.

## Regression

| Page | Status | Result |
| --- | --- | --- |
| DTF upload: prices | PASS | 540 of 540, 45 film and size combinations |
| DTF upload: real builder | PASS | 45 of 45 |
| DTF upload: artwork, cart, quantity, content, Studio | PASS | All groups, including ten widths (25 of 25) |
| DTF upload: Studio export by length | PASS | 1 to 10 ft run this time. 15 to 40 ft use the same code and were run on the UV page |
| 11 other products on the shared template | PASS | Films, sizes, first price and sections are unchanged |
| DTF by Size | PASS | 54 of 54 |
| UV Perma Stickers | PASS | 83 checks and 909 prices |
| DTF Gang Sheet Builder | PASS | 29 checks |
| UV Gang Sheet Builder | PASS | 37 checks |
| Homepage calculators | PASS | 636 price comparisons |
| Homepage, cart page, blank apparel | PASS | 6 of 6 |
| File format wording across the site | PASS | 38 of 38 at 1440 and at 390 |

## Modified files

| File | Change |
| --- | --- |
| `sections/main-product-premium-dtf.liquid` | UV-only film label, features, gallery, shipping text, lowest price and builder link. New optional "Length in feet" on each size |
| `templates/product.premium-dtf.json` | Seven UV-only sections. Existing sections are hidden on the UV product. DTF prices and films are untouched |
| `snippets/product-scope.liquid` | Accepts several products, separated by commas |
| `sections/pdp-comparison.liquid`, `sections/uv-application.liquid` | Can be limited to a product. Six steps show as two rows of three |
| `sections/pdp-details.liquid` | List bullets and numbers show on the UV page |
| `snippets/pdp-upsell.liquid` | Skips 11 unsuitable items on this product only. The collection is unchanged |
| `snippets/product-schema.liquid` | Accepts a replacement description |
| `sections/footer.liquid` | Drops the general 24-hour line on this product |
| `assets/theme.js` | Cart sheet length comes from the size's feet, so 6 Inches is 0.5 and not 6. DTF values are the same |
| `tests/uv-upload-browser.cjs`, `tests/uv-upload-builder.cjs` | New UV tests |
| `tests/premium-gang-sheet-browser.cjs` | Shares its helpers with the UV tests. Its UV check now expects UV content instead of the old DTF content |
| `tests/pricing.cjs` | Its offline copy of the page now runs the product scope check |

**One thing to maintain:** Shopify does not let one template read another template's sizes. The UV prices are therefore stored in both UV templates. Change both together. The pricing test fails if they differ.

## Remaining Shopify Admin tasks

1. Replace the garment description of UV DTF Gang Sheet - Upload. The page hides it, but other apps and feeds can still show it.
2. Replace the badge ("RGB + CMYK") and feature metafields, which also describe DTF. The page ignores them.
3. Confirm the crossed-out prices behind the 14% to 64% off labels. They were copied from the UV Builder page and their basis was not checked.
4. If you have a downloadable UV template, supply it. None was found, so the page gives file setup sizes instead.

## Missing assets

- Photos of a finished Fineyst UV DTF gang sheet, and of UV DTF on glass and metal.
- Photos of the six application steps.
- `uv img3.webp` was not used because it shows a "Royalink DTF Transfers" label. `uv img5.webp` was not used because it shows a "MugVerse" box.

## Noticed, not changed

- The menu card for this product uses a garment transfer image. The menu is shared by the whole site.
- A faint shadow shows along the left edge of the screen. It was there before this work.

## Screenshots

In `tests/uv-upload-audit/`:

- Before and after, 1440 and 390: `before-top-*.png`, `before-full-*.png`, `after-top-*.png`, `after-full-*.png`
- Order form and cart: `order-form-1440.png`, `order-form-768.png`, `order-form-390.png`, `cart-drawer-1440.png`, `cart-drawer-390.png`
- Design Studio: `studio-22x6.png`, `studio-22x12.png`, `studio-22x60.png`, `studio-22x480.png`
- Real builder: `builder-0.5ft.png`, `builder-5ft.png`, `builder-40ft.png`
- Page sections: `details-1440.png`, `application-steps-1440.png`, `hard-goods-1440.png`
