# Order card images and claim clean-up

Branch `homepage-frontend-audit-fixes`, 1 January 2027. Theme files only. Nothing was committed, pushed or published. Every write request was blocked during testing, so no order, upload or form was sent. This report follows on from `HOMEPAGE_FRONTEND_AUDIT.md`.

## 1. Order card images

The first five pictures in "Choose How to Order Your Transfers" now come from the `Shopify` folder in `Fineyst-Selected.zip`. The sixth picture, and all titles, prices, descriptions, buttons and links, are unchanged.

| Card | New file | Image description (alt text) |
|---|---|---|
| DTF Transfers by Size | `custom-dtf-transfers-by-size.webp` | Custom DTF transfer by size with a red car and Redline lettering, held over a black T-shirt above a tape measure |
| Build Your Own Gang Sheet | `dtf-gang-sheet-builder.webp` | Arranging tiger, wave and poppy designs on a DTF gang sheet in an online builder on a laptop |
| Upload a DTF Gang Sheet | `dtf-gang-sheet-upload.webp` | Roll of DTF gang sheet film printed with Wild Camp bear, mountain and campfire designs |
| UV DTF Perma Stickers | `uv-dtf-perma-stickers.webp` | Tiger UV DTF sticker on a white tumbler beside wave and poppy stickers on clear film |
| Build a UV DTF Gang Sheet | `uv-dtf-gang-sheet-builder.webp` | Poppy, butterfly and wave stickers laid out on a UV DTF gang sheet on a laptop, next to a green tumbler |

- **Loading:** each picture has 360, 540, 720 and 1080 px versions, and the browser picks the smallest sharp one. On a typical phone each picture is about 61 to 85 KB, down from 172 to 232 KB for the full file. Pictures load only when the shopper gets near them, and their space is reserved so the page does not jump.
- **Phone crop:** the frame on phones is narrow. Cards 2 to 5 have a set focal point so the main design stays in view. On card 1, the word "REDLINE" is wider than the frame, so its ends are cut off.
- The sixth card's picture is the same file. It now has alt text too.

## 2. Claims removed

| Page | Removed | Now shows |
|---|---|---|
| DTF by Size | "1,582 Store Reviews", "4.9, based on 22,860 reviews", star chart, "Verified Buyer" and "Verified User" badges, 100-wash lab test note, "100+ wash durability" | Customer comments with a store-wide note, and "Durable, flexible prints designed for repeated washing" |
| Puff | The same review numbers and badges, "Ships in 24 Hours" on blank tees, "Fastest Delivery (tomorrow's date)" countdown | "Delivery options at checkout" |
| FAQs | 24-hour shipping for all orders, "certified for 100+ washes" | Gang sheets ship within 24 hours; print life depends on fabric, pressing and care |
| About Us | 24-hour shipping for all orders, "100+ certified washes", "Trusted Worldwide", "trusted by brands" | Gang sheets ship within 24 hours, 1 piece minimum order |
| Free Samples | 1,972 packs this week, 4.9 rating, 500,000+ shops, 24-hour shipping, "best" claims | Free sample pack, no card, 9-color printing, no minimum |

**Also on Free Samples:**
- Four comparison table rows were removed because they had no source: wash counts, competitor prices, "any material" and "any location".
- The two banner pictures have "100+ Washes", "Waterproof" and "Scratch Resistant" drawn into them. That strip is now cropped off. The original files are unchanged.

**Shared pages.** Puff uses the same template as 10 other specialty transfers (glitter, foil, reflective, sublimation, glow, spangle, names and numbers, and similar), so all 11 were corrected.

**Customer comments.** The written comments on DTF by Size and the specialty pages are still shown, without totals or badges. They come from a typed store-wide field, not a review app, so **they could not be confirmed as genuine**. If a real review app adds a count to a product, that count will show.

## 3. The 24-hour promise

It now appears only beside the words "gang sheets". To follow that rule, these pages also changed:

- **Blank apparel product and collection pages:** "Ships in 24 Hours — Order by 5PM EST" became "Delivery Options at Checkout".
- **Apparel descriptions:** 1,653 products say "transfers ship in 24 hours" in Shopify Admin. The theme now displays "gang sheets ship within 24 hours" instead. The Admin text was not changed, so it can still appear outside the theme, for example in product feeds.
- **Specialty transfers:** the text now says standard DTF gang sheets ship within 24 hours, and delivery options for specialty finishes are shown at checkout.

Contact details were not changed.

## 4. Test results

Tested in Chrome, with phone emulation for 430 px and below.

| Check | Result |
|---|---|
| Layout of the homepage, DTF by Size, Puff, FAQs, About Us and Free Samples at 1440, 1280, 768, 430, 390, 375, 360 and 320 px | Pass at all eight widths |
| Card pictures: right file, sharp, not oversized, with alt text | 5 of 5 screen types |
| No unverified claims, and 24 hours only beside gang sheets, on 10 pages | 10 of 10 |
| Comments still shown without totals or badges; samples form works (not sent) | 2 of 2 |
| Homepage suite | 89 of 89 |
| DTF and UV DTF by-size prices | 420 cases, 0 failures |
| DTF and UV DTF gang sheet prices | 216 cases, 0 failures |
| UV DTF price comparison | 909 cases, 0 failures |
| DTF by Size | 54 of 54 |
| DTF gang sheet upload (8 groups) | 61 of 61 |
| UV DTF gang sheet upload (8 groups) | 57 of 57 |
| File formats | 76 of 76 |
| Shared pages (homepage, cart, blank apparel, design studio) | 6 of 6 |
| UV DTF Perma Stickers and both gang sheet builder pages, content checks only | 30 of 30 |
| Shopify Theme Check | 0 errors, 75 warnings (same as before) |

Some browser runs crashed or stopped loading partway on this low-memory computer. Each was run again in a fresh browser and passed.

**Not tested:** a physical phone, Safari, Firefox, a real order or form, and live page speed.

## 5. Before and after screenshots

Side-by-side pictures are in `tests/claims-audit/compare/`, with the originals in `before/` and `after/`.

| View | Widths |
|---|---|
| Order cards (`cards`) | 1440, 1280, 768, 430, 390, 375, 360, 320 |
| DTF by Size (`dtf`, `dtf-reviews`) | 1440, 768, 390 |
| Puff (`puff`, `puff-reviews`) | 1440, 768, 390 |
| `faqs`, `about`, `samples` | 1440, 768, 390 |
| Blank apparel (`blank`) | 1440, 390 |

## 6. Still needs a decision

1. **Reviews page:** it shows reviews from names such as "John Doe", "Jane Wick" and "Adam Smith" with "Verified Buyer" badges, under the heading "Verified customer feedback". This page was not in the request, so it was left alone.
2. **Free Samples:** "Free US Shipping" and "Delivered in 3–5 Days" are still shown, and the banner says "any apparel or fabric". Please confirm them.
3. **DTF by Size:** "Works on Any Fabric or Color" comes from a product field in Shopify Admin.
4. **UV DTF Perma Stickers:** its questions still have "Verified User" badges.
5. **Blank apparel:** pages still show a "DTF Certified" badge.
6. **Shipping times on related product cards:** puff says 3 business days and spangle 6. Please confirm.
7. **Contact details:** waiting for your confirmation.

## 7. Modified files in this round

- **New images:** 20 files in `assets/` (five pictures, four sizes each)
- **Styles:** `assets/homepage.css`, `assets/theme.css`
- **Sections:** `product-options`, `pdp-reviews`, `pdp-details`, `main-product-dtf-transfer`, `main-product-premium-dtf`, `main-page-free-samples`, `about-us`, `faqs`, `main-product-tshirts`, `main-product-hats`, `main-product-hoodies`, `main-collection-tshirts`, `main-collection-hats`, `main-collection-hoodies`
- **Default text only:** `header`, `faq`, `features`, `feature-tiles`, `affordable-transfers`
- **Snippets:** `asset-srcset`, `dtf-product-copy`, `pdp-upsell`, `product-schema`
- **Templates:** `index`, `product.dtf-transfer`, `product.premium-dtf`, `page.about-us`, `page.faqs`, and the four blank apparel product and four collection templates
- **Tests:** `tests/claims-browser.cjs`, `tests/claims-shots.cjs`, `tests/homepage-compare.cjs`, `tests/claims-audit/`
