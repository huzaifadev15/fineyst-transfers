# UV DTF Gang Sheet Builder: frontend audit

Page: `/products/uv-dtf-gang-sheet-builder`. Date: 31 December 2026. Branch: `dtfgangsheetyestupdate`.

All eight requested fixes are in the local theme. Nothing was committed, pushed or published, and no Shopify Admin data was changed. Prices, discounts and builder links are the same as before.

**Local preview:** http://127.0.0.1:9292/products/uv-dtf-gang-sheet-builder?country=US
(`?country=US` is needed because the preview otherwise picks a market where the products are unavailable.)

## Needs attention before launch

1. **Replace the product photo in Shopify Admin.** It carries another company's branding ("Ninja's Automatic Gang Sheet Builder", "UV Ninja Peel"). The gallery on this page does not show it, but link previews, search data and any product card using the featured image still do.
2. **The builder's own Size list has no 6-inch option.** It opens the 6-inch sheet correctly at $10.99, but its Size list reads "1 ft". This is for the app developer.

## What was fixed

| # | Item | Before | Now |
|---|---|---|---|
| 1 | Description | General garment DTF text, 9-color ink claims | UV DTF gang sheets: multiple designs, 22-inch width, glass, metal and suitable plastics, no heat press |
| 2 | Instructions | "Pressing Instructions" at 300-320°F | "Application Instructions" with the five approved steps, plus a five-step section lower on the page |
| 3 | Features and promo sections | 100+ washes, cotton, "Scratch-Resistant", wood, fabric tiles, pressing video, 5-color comparison | UV features and hard-surface photos. The comparison and garment photo sections are off. T-shirt and washing-machine icons were replaced |
| 4 | Pricing text | Per-piece pricing with quantity tiers | Price list for all nine sheet lengths |
| 5 | Shipping and returns | "Most orders" in 24 hours, a delivery-date countdown, "Ships in 24 Hours" on hard goods | 24 hours for eligible gang sheets only, rates at checkout, local delivery terms. Matches the store's Shipping and Refund Policy pages |
| 6 | Rewards | "Up to 10%" and "$2.00 back" | Hidden, with no gap. No verified rewards configuration was found |
| 7 | Gallery | Two of four images showed T-shirts, one claimed "In 30 Seconds" | Four existing UV product images with correct alt text and sizes |
| 8 | Reviews | 1,582 and 22,860 reviews, five T-shirt testimonials marked "Verified Buyer" | Hidden. No verified review source was found |

Also fixed: at 1024px, "No Minimums, Setup or Art Fees" ran off the right side of the screen. It now wraps.

The Q&A keeps the two UV questions, with answers corrected for gang sheets. The three garment and patch questions are off, and so are the "Verified User" badges. The "Shop More" row now shows related UV and gang sheet products.

## Where the content came from

Every wrong text on this page came from the theme template `templates/product.uv-gang-sheet.json`, not from Admin. The rendered page showed no product description or metafield replacing it.

- **1,582:** the `rating_count` setting in the main section.
- **22,860:** the `total_reviews` and `breakdown` settings in the reviews section.
- **Testimonials:** typed into the same reviews section. They are not connected to a review app.
- **Cashback:** typed into the main section. It was never calculated.
- **Gallery:** listed by product handle in `sections/main-product-dtf-upload.liquid`.

If someone later fills the `custom.details_json` metafield for this product, it will replace the new Product Details text.

## Test results

| Check | Result | Detail |
|---|---|---|
| Target page, desktop groups | PASS | Content, nine sizes, gallery, accordions, carousels, links, images |
| Widths 1440, 1366, 1280, 1024, 768, 430, 390, 375, 360, 320 | PASS | Overflow, fonts, button sizes, touch use |
| Target page total | **PASS 37/37** | `tests/uv-gang-sheet-browser.cjs` |
| Nine builder links | PASS | Identical to the links saved before editing |
| 6 inches | PASS | `ft=0.5`, `$10.99` and `film=uv-dtf` in the link |
| Keyboard use | PASS | Sizes, builder button, gallery and accordions |
| Layout shift | PASS | 0.010 |
| Real builder, nine sizes: UV DTF, price, sheet length | PASS 9/9 | `tests/uv-gang-sheet-builder.cjs` |
| Real builder, Size list matches the sheet | **FAIL 1 of 9** | 6 inches shows "1 ft" (app issue) |
| DTF Transfers by Size, including cart | PASS 54/54 | |
| UV DTF Perma Stickers | PASS 83/83 | Plus 909 pricing cases, including cart |
| Build Your Own Gang Sheet | PASS 30/30 | Plus 45/45 in the real builder |
| Homepage calculators and Premium DTF Gang Sheets pricing | PASS | 636 cases |
| Premium DTF, homepage and cart page load | PASS | 1440 and 390 |
| Theme Check | PASS | 0 errors, 72 warnings, same as before |
| JavaScript syntax and whitespace | PASS | |
| Upload, save and add to cart in the builder | BLOCKED | Would create live files or orders |
| Checkout, real shipping rates | BLOCKED | Outside the allowed scope |
| Safari, Firefox and real phones | NOT TESTED | Tests used desktop Chrome with phone sizes and touch |

The first Build Your Own Gang Sheet run failed five checks because the local preview had dropped two settings from that page's template. The template file was correct and unchanged. After the preview re-synced it, all 30 passed. The same thing can happen when publishing: if that page shows "Price Calculator" instead of "Sheet Pricing", save its template again.

The browser console had no theme errors. The remaining messages come from Shopify scripts that the tests or the local address block.

## Screenshots

All in `tests/uv-gang-sheet-audit/`.

- **Before and after:** `compare-desktop.png`, `compare-details-desktop.png`, `compare-mobile.png`
- **Desktop:** `product-1440.png`, `details-1440.png`, `application-1440.png`, `recommendations-1440.png`, `related-1440.png`, `qa-1440.png`
- **Mobile:** `product-390.png`, `selector-390.png`, `details-390.png`, `application-390.png`, `after-width-320.png`
- **Builder:** `builder-0.5ft.png`, `builder-1ft.png`, `builder-40ft.png`

## Modified files

| File | Change |
|---|---|
| `templates/product.uv-gang-sheet.json` | All page text, promo sections, related products, Q&A; hidden rewards, ratings and reviews. Size blocks and builder link untouched |
| `sections/main-product-dtf-upload.liquid` | UV gallery images, UV icons, shipping text instead of the countdown, real image dimensions |
| `sections/pdp-details.liquid` | Visible bullets and step numbers for this product |
| `sections/footer.liquid` | Hides the general "Shipped in 24 Hours" tagline on this product |
| `snippets/pdp-upsell.liquid` | Removes "Ships in 24 Hours" from hard goods on this product |
| `snippets/asset-alt.liquid` | Alt text for the mug image |
| `assets/theme.css` | Info strip wraps between 769 and 1279px on this product |
| `tests/uv-gang-sheet-browser.cjs`, `tests/uv-gang-sheet-builder.cjs` | New tests |

## Shopify Admin tasks

1. **Products > UV DTF Gang Sheet Builder > Media:** replace `UV-DTG-gangsheet.avif` with a Fineyst image and add alt text.
2. **Supply photos that do not exist yet:** a finished Fineyst UV DTF gang sheet, a design on glass, a design on metal, and a screenshot of the Fineyst builder. Square, at least 1254 x 1254. None of the current images shows a complete gang sheet.
3. **Collections, handle `drinkware-hard-goods`:** review "Sublimation Kitchen Towel". It is fabric, so UV DTF is not suitable for it, but it appears in this page's hard goods row.
4. **Reviews:** connect a verified review app before showing ratings again.
5. **Rewards:** supply the confirmed rate and rules before showing cashback again.

## App developer issues

1. **6-inch sheet missing from the Size list.** Open the builder with `film=uv-dtf&ft=0.5&price=$10.99`. The header shows "$10.99, 0.5 ft selected" and the canvas is 6 inches long, but the Size list shows "1 ft" and has no 0.5 option. A customer who changes size cannot choose 6 inches again. Please add 0.5 ft for UV DTF.
2. **Size list includes 7 ft for UV DTF.** This product does not sell a 7 ft UV sheet and the page sends no price for it. Please limit the list to the sizes passed in the `sizes` parameter.
3. **Please confirm the 6-inch order path.** Check that a 6-inch UV sheet reaches the cart and production order as UV DTF, 0.5 ft, $10.99. This could not be tested without creating a live file.

## Seen on other pages, not changed

- `uv img3.webp`, used on UV DTF Perma Stickers, shows a "Royalink DTF Transfers" label. That is another transfer brand, so it was not used here.
- Build Your Own Gang Sheet has the same cut-off info strip at 1024px.
- UV DTF Gang Sheet Upload still says "Ships in 24 Hours" above hard goods.
- A faint grey shadow shows along the left edge of the screen, and the Affirm logo is slightly clipped. Both were there before this work, in shared theme parts.
