# DTF Gang Sheet Builder • frontend audit

Local preview: [DTF Gang Sheet Builder](http://127.0.0.1:9292/products/build-your-own-gang-sheet?country=US) (needs a running `shopify theme dev`). Branch `Uvgangsheetbulder`. Nothing was published. Prices, the external builder and backend services were not changed. The builder link gained back its film value; its other values are unchanged.

## Release decision

**Ready for review. The film selection problem is fixed in this code, but the live store still has it until this code is published** (live checked 31 December 2026: Gold Foil selected, link sent only `ft`, `price` and `sizes`).

### Film selection

- **Cause:** commit `d95a449` (31 Dec 2026) removed the line that sent the chosen film to the builder. Every specialty film opened as plain DTF.
- **Fix:** the page sends the film again, next to the existing `ft`, `price` and `sizes` values, which are unchanged.
- **Standard RGB + CMYK sends no film value.** The real builder opened on DTF both without a value and with the old `vivid-af`, so `vivid-af` was removed from this page.
- **Check:** for all 45 combinations, a test clicked the page's own button and read the real builder. Length, film and initial price were right every time: [builder-45.csv](tests/gang-sheet-audit/builder-45.csv).
- The temporary text asking shoppers to check the Type menu was removed.

| Page choice | Sent | Builder opens on |
|---|---|---|
| RGB + CMYK | nothing | DTF |
| Glitter | `glitter` | Glitter |
| Glow in the Dark | `glow-in-dark` | Glow in the Dark |
| Gold Foil | `gold-foil` | Gold Foil |
| Silver Foil | `silver-foil` | Silver Foil |

Builder screenshots: [10 ft Gold Foil](tests/gang-sheet-audit/builder-10ft-gold-foil.png), [40 ft Glitter](tests/gang-sheet-audit/builder-40ft-glitter.png), [1 ft standard](tests/gang-sheet-audit/builder-1ft-dtf.png).

## Root causes and fixes

| Area | Before, and why | After |
|---|---|---|
| Accordion text | Came from the metafield `custom.details_json`, which overrides the theme. It listed Puff, Reflective and UV DTF, live pricing updates, and builder features that could not be confirmed. | Eight corrected rows in the theme editor. A new setting makes this page use them. |
| Product description | Generic DTF transfer text. | Describes building a gang sheet. |
| Shipping | "Free shipping on qualifying US orders", a calculated "Fastest Delivery" date, "Ships in 24 Hours" on blank apparel and in the footer. | Approved shipping copy. The 24-hour promise appears for gang sheets only. Return and reprint terms kept. |
| Cashback | "Earn up to $2.00" and "10%" were typed into the page settings, so every size showed the same amount. No verified rate exists. | Rewards box hidden, with no gap left behind. |
| Gallery | The first image was a real UV sticker photo (`uv img.jpg`) hard-coded in the theme. The alt text was right; the image was wrong. | Replaced with an existing Fineyst gang sheet photo (`t3.webp`). Four images, each with its own alt text. |
| Header review count | "1,582" was typed into the page settings. | Removed. |
| Reviews section | 22,860 came from `custom.review_json`, shared with other products. The summary described DTF Transfers by Size. Every review was labelled "Verified Buyer" automatically. | All 10 reviews kept and labelled as store-wide feedback. Totals, average, summary, topics and automatic badges hidden. |
| **Review pages** (found in testing) | Page buttons changed, but all 10 reviews stayed visible because a style rule overrode the hiding. | Five reviews per page. This also fixes other product pages that use the section. |
| Recommendations | "Complete your order with blank tees" above woven shirts and tunics. | "Complete Your Order With Blank Apparel" and "No Minimums \| Explore Our Blank Apparel". Same 12 products. |
| **Carousel arrows** (found in testing) | The arrow with nowhere to go stayed visible, for the same reason as the review pages. | Hidden at each end. Applies to every page with this carousel. |
| Questions | Three questions about patches, tumblers and UV stickers. | Those three are disabled, not deleted. One store answer now refers to gang sheets. Automatic "Verified User" badges hidden. |
| Other claims | "Works on Any Fabric", "press on anything", "13 seconds", "100+ wash", "VIVID+", automatic sheet quantity discounts. | Replaced with the fabrics and pressing times already published, or removed. |

## Before and after wording

| Place | Before | After |
|---|---|---|
| Film styles | Choose puff, glitter, glow-in-the-dark, reflective, metallic foil or UV DTF | RGB + CMYK, Glitter, Glow in the Dark, Gold Foil, Silver Foil |
| Pricing | Live pricing updates in the builder as you change sheet size | Choose your size on this page before you open the builder. Your order total is confirmed at checkout |
| Shipping | …print and ship within 24 hours. Free shipping on qualifying US orders | Eligible gang sheets are printed and shipped within 24 hours. Shipping rates are calculated at checkout. Free local delivery is available on eligible orders of $75 or more within 10 miles of our Timonium, Maryland location |
| Below the title | Save More with Bulk Orders · Fastest Delivery Jan. 2 | Save More on Larger Sheets · Eligible gang sheets ship within 24 hours |

## Test results

| Test | Status | Detail |
|---|---|---|
| 45 size and film selections: size, film, price, summary | PASS | 45 of 45: [selection-45.csv](tests/gang-sheet-audit/selection-45.csv) |
| Existing `ft`, `price` and `sizes` values unchanged | PASS | 45 of 45, compared with [the earlier links](tests/gang-sheet-audit/builder-urls.before.json) |
| Real builder opens with the right film, length and initial price | PASS | 45 of 45: [builder-45.csv](tests/gang-sheet-audit/builder-45.csv) |
| All 9 prices | PASS | $16.99, $19.99, $49.99, $69.99, $89.99, $109.99, $129.99, $179.99, $210.99 |
| Page wording, shipping, cashback, review counts | PASS | |
| Eight accordions | PASS | |
| Gallery navigation, alt text, proportions, loading | PASS | |
| 12 recommendations: image, title, price, link, arrows, touch scrolling | PASS | Prices match Shopify's current product data |
| Review pages | PASS | |
| Structured data | PASS | No rating or review count |
| Broken images and links | PASS | |
| 1440, 1366, 1280, 768, 390, 375, 360 px | PASS | Selection, builder button, gallery, accordions, carousel, reviews, no sideways overflow. Emulated touch |
| Console | PASS | No theme script errors. Messages from blocked trackers and Shopify Pay were excluded |
| Shared pricing regression | PASS | 636 cases, 0 failures |
| UV pricing regression | PASS | 909 cases, 0 failures |
| Previous UV browser suite | PASS | 83 of 83 |
| Previous DTF browser suite | PASS | 54 of 54, three runs in a row. An earlier run alongside other test suites had one failure, "Studio undo/redo pixel changes". That test uses fixed 750 ms waits, and the Studio code was not changed |
| Shopify Theme Check | PASS | 0 errors, 72 warnings, same as before |
| JavaScript syntax and whitespace | PASS | |
| Building, saving or ordering a sheet, and whether the film reaches the cart and production order | NOT TESTED | The builder was only opened and read. It shows "Priced at checkout" |
| Real checkout and shipping rates | BLOCKED | Needs a test store |
| Physical phones, Safari, Firefox | NOT TESTED | |

## Screenshots

| View | Before | After |
|---|---|---|
| Desktop product | [1440](tests/gang-sheet-audit/before-product-1440.png) | [1440](tests/gang-sheet-audit/product-1440.png) |
| Desktop cashback area | [1440](tests/gang-sheet-audit/before-cashback-1440.png) | [1440](tests/gang-sheet-audit/cta-1440.png) |
| Desktop details | [1440](tests/gang-sheet-audit/before-details-1440.png) | [1440](tests/gang-sheet-audit/details-1440.png) |
| Desktop reviews | [1440](tests/gang-sheet-audit/before-reviews-1440.png) | [1440](tests/gang-sheet-audit/reviews-1440.png) |
| Mobile product | [390](tests/gang-sheet-audit/before-product-390.png) | [390](tests/gang-sheet-audit/product-390.png) |
| Mobile details | [390](tests/gang-sheet-audit/before-details-390.png) | [390](tests/gang-sheet-audit/details-390.png) |
| Mobile reviews | [390](tests/gang-sheet-audit/before-reviews-390.png) | [390](tests/gang-sheet-audit/reviews-390.png) |

## Modified files

| File | Change | Affects other pages? |
|---|---|---|
| `templates/product.dtf-upload.json` | Page content and settings | No other product checked uses it |
| `sections/main-product-dtf-upload.liquid` | Film value in the builder link, gallery image, shipping line, no default cashback amount | Image and shipping line: this product only. The UV gang sheet page uses the same section but has no film choices, so its link is unchanged |
| `sections/pdp-details.liquid` | "Always use the text below" setting | Off by default |
| `sections/pdp-reviews.liquid` | "Show reviews only" and note settings | Off by default |
| `sections/pdp-qa.liquid` | "Hide Verified User badges" setting | Off by default |
| `snippets/pdp-upsell.liquid` | Heading and subheading for this product | No |
| `sections/footer.liquid` | 24-hour tagline removed on this product | No |
| `assets/theme.css` | Review pages, carousel arrows, list markers | Yes: the first two are fixes on every page that uses them |
| `tests/gang-sheet-browser.cjs`, `tests/gang-sheet-builder.cjs` | New tests: the page, and the real builder | No |

## Remaining dependencies

- Shopify Admin changes, including product images with a competitor's branding: [GANG_SHEET_ADMIN_REQUIRED.md](GANG_SHEET_ADMIN_REQUIRED.md).
- Publishing, to fix film selection on the live store.
- A verified review source and a verified rewards source.
- The UV gang sheet builder page still shows the fixed $2.00 cashback and the 1,582 count. The other gang sheet and specialty pages, and DTF Transfers by Size, still show review counts. They were outside this task.

## Rerun

`node tests/gang-sheet-browser.cjs` and `node tests/gang-sheet-builder.cjs` (about 3 minutes) with `playwright-core` on `NODE_PATH`, Chrome installed, and the preview running on port 9292.
