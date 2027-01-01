# Homepage frontend audit

Branch `homepage-frontend-audit-fixes`, 1 January 2027. Theme files only. Nothing was committed, pushed or published. No order, upload, newsletter sign-up or contact form was sent.

**Result:** every homepage check passes on desktop and mobile, and prices are unchanged. The owner still has decisions to make, mainly about claims on other pages and the company contact details (sections 6 and 10).

## 1. Preview

- Local preview: http://127.0.0.1:9292/?country=US (works while `shopify theme dev` is running on this computer)
- The live site, https://www.fineysttransfers.com/, does not have these changes.

## 2. Desktop results

Tested in Chrome at 1920, 1440, 1366, 1280 and 1024 px.

| Area | Result |
|---|---|
| Layout at all five widths | Pass, no sideways scrolling |
| Three drop-down menus, by mouse and keyboard | Pass |
| Fixed header, search, cart drawer, account link | Pass |
| Hero wording and links, one main heading | Pass |
| Six ordering cards, one per product | Pass |
| Calculator at 1440 px: prices, presets, limits, invalid values, links | Pass |
| FAQ by mouse and keyboard | Pass |
| Images, scripts and structured data | Pass |
| About 85 internal links | All opened |

## 3. Mobile and tablet results

Tested in Chrome phone emulation at 430, 414, 390, 375, 360 and 320 px, at tablet width (768 px), and in landscape (844×390, 780×360, 667×375). **No physical phone was used, and Safari was not tested.**

| Area | Result |
|---|---|
| Layout at all widths | Pass, no sideways scrolling |
| Menu at 390 and 320 px: open, submenus, last link, close | Pass |
| Header hides on scroll down and returns on scroll up | Pass |
| Mobile cart | Pass |
| Landscape header at 844 px | Pass (the cart icon was cut off before) |
| Calculator at 390 px, same checks as desktop | Pass |
| FAQ, process slider, footer menus | Pass |

**Calculator to product page:** gang sheet length and quantity arrive on all four gang sheet pages. On both by-size pages, 8 × 6 in, quantity 4 is applied when artwork is added. These hand-over checks ran at desktop width.

**Not tested:** a real newsletter sign-up, a real checkout, a physical phone, Safari or Firefox, a screen reader, and a page speed score.

## 4. Before and after screenshots

Side-by-side images are in `tests/homepage-audit/compare/`. The originals are in `before/` and `after/` next to it.

| View | Files |
|---|---|
| First screen | `hero-1440`, `hero-768`, `hero-430`, `hero-390`, `hero-375`, `hero-320` |
| Whole page | `full-1440`, `full-768`, `full-430`, `full-390`, `full-375`, `full-320` |
| Product cards | `products-1440`, `products-390` |
| Calculator, four modes | `calc-dtf`, `calc-uv`, `calc-gang`, `calc-uvgang`, each at 1440 and 390 |
| Menus | `mega1-1440`, `mega2-1440`, `mega3-1440`, `nav-390`, `nav-sub-390` |
| FAQ and footer | `faq-1440`, `faq-390`, `footer-1440`, `footer-390` |

The 844 px landscape view has an "after" image only.

## 5. Issues found and fixed

**Claims and wording**
- Removed from the homepage: "100+ washes", "lab-tested", the general "printed and shipped in 24 hours", "unlimited reprints", "4.9 from 1,582 reviews" and the typed-in "Verified buyer" reviews.
- The approved hero sentence is in place. Shipping wording now says gang sheets ship within 24 hours, and free local delivery applies to eligible orders of $75+ within 10 miles.
- "No heat press?" now leads to the contact page as a question, not a promise.
- Pressing advice now reads 300–320°F, medium pressure, 10–15 seconds, with a link to the pressing instructions.

**Products**
- Six ordering cards (three DTF, three UV DTF) now come straight after the hero. UV DTF gang sheets had no card before.
- DTF and UV products no longer appear twice. The second grid shows specialty transfers only.
- Specialty prices that disagreed with the product pages were removed.
- Videos showing Pokémon-style, Porsche and Mets designs were replaced with other videos already in the theme.

**Calculator**
- Added the missing 30 ft and 40 ft sizes.
- "Build" buttons open the right builder page. A second link serves customers who already have a print-ready sheet.
- Size and quantity travel to the product page. Invalid values block the button and show a message.

**Header, footer and accessibility**
- Removed a dark strip along the left edge of every page, caused by the closed mobile menu.
- Corrected UV and DTF menu images and links. Added Free Samples and Account to the mobile menu.
- Menus, search and FAQ work by keyboard, and hidden menus can no longer receive focus.
- The newsletter form did nothing before. It now uses Shopify's customer form.

**Speed**
- Showcase videos load only when they come into view, and respect the "reduce motion" setting.

## 6. Remaining issues

**High**
1. Company details disagree. The contact page shows 122 Henderson Rd, Sandy Creek NY, 1-888-499-7708, Monday to Sunday. The footer shows Timonium MD, +1 (443) 473-4243, Monday to Saturday. The mobile menu also says Monday to Sunday.
2. Unverified claims are still on other pages. All of these were seen in the local preview:
   - **DTF by Size and Puff product pages:** "4.9, based on 22,860 reviews". The number is typed into the theme (`sections/pdp-reviews.liquid`, `templates/product.dtf-transfer.json`), and the old homepage said 1,582.
   - **DTF by Size:** "100+ wash durability".
   - **FAQs:** "certified for 100+ washes", and "printed and shipped in 24 hours" for every order.
   - **About Us:** "100+ certified washes", "24 hrs printed & shipped".
   - **Free Samples:** 4.9 rating, "trusted by 500,000+ print shops", "1,972 packs shipped this week", 100+ washes.
3. It is not confirmed that the builder app uses the quantity sent from the homepage.

**Medium**
1. "Free Reprint Guarantee" is unconditional in the badges, while the refund policy says remedies are reviewed case by case.
2. Specialty product pages say "As low as $0.02", but the old homepage said $0.05 to $0.11.
3. The Mets design video is still used by three product templates (`product.dtf-transfer`, `product.dtf-upload`, `product.premium-dtf`).
4. The newsletter has not been tested with a real sign-up.

5. In the builder app, the size drop-down shows 1 ft for the 6 in UV DTF sheet. The price ($10.99) and order line are correct. This was already reported in `UV_DTF_UPLOAD_BACKEND_REQUIREMENTS.md`.

**Low**
1. Two showcase videos are large (8.6 MB and 6.8 MB).
2. Some remaining showcase videos include customer designs whose usage rights are not confirmed.
3. "Built to Last" was kept as a slogan. It is not backed by a test result.

## 7. Modified files

**New theme file:** `assets/homepage.css` (loaded on the homepage only)

**Changed theme files**
- `layout/theme.liquid`, `assets/theme.css`, `assets/theme.js`, `templates/index.json`
- `sections/`: `affordable-transfers`, `bulk-orders`, `faq`, `feature-tiles`, `fineyst-instant-price`, `footer`, `header`, `hero`, `media-split`, `process`, `product-options`, `things-to-know`

`theme.css`, `theme.js`, `header`, `footer`, `faq` and `bulk-orders` also affect other pages.

**Tests**
- New: `tests/homepage-browser.cjs`, `homepage-shots.cjs`, `homepage-parts.cjs`, `homepage-compare.cjs`, and the `tests/homepage-audit/` folder
- `tests/premium-gang-sheet-browser.cjs` and `tests/uv-upload-browser.cjs`: product name updated to its current Shopify title
- `tests/dtf-browser.cjs`: waits for a font to load instead of a fixed time

**Documents:** this report and `HOMEPAGE_BACKEND_REQUIREMENTS.md`

## 8. Pricing regression

| Check | Expected | Result |
|---|---|---|
| DTF by size, 10 × 10 in | $7.39 | Pass |
| UV DTF by size, 10 × 10 in | $9.99 | Pass |
| UV DTF gang sheet, 22 × 6 in | $10.99 | Pass |
| DTF gang sheets, 1 to 40 ft (9 sizes) | $16.99 to $210.99 | Pass |
| UV DTF gang sheets, 6 in to 40 ft (9 sizes) | $10.99 to $275.99 | Pass |
| By-size price comparison | 420 cases | 0 failures |
| Gang sheet price comparison | 216 cases | 0 failures |
| UV DTF price comparison | 909 cases | 0 failures |

**Product page regression**

| Suite | Result |
|---|---|
| DTF by size | 54 of 54 |
| UV DTF Perma Stickers | No failures |
| DTF gang sheet builder page | No failures |
| UV DTF gang sheet builder page | No failures |
| DTF gang sheet upload | No failures |
| UV DTF gang sheet upload | No failures |
| File formats | 76 of 76 |
| Gang sheet builder opened from the product pages | 72 of 72 (UV DTF 18, DTF upload page 9 with standard film only, DTF builder page 45) |

Shopify Theme Check: 0 errors and 75 warnings, the same number as before. JavaScript syntax: no errors.

Some groups crashed Chrome when many ran together on this low-memory computer. Each was run again alone in a fresh browser and passed. The original homepage crashed in the same way.

The older evidence folders for the product pages were put back to their committed versions, so those results are recorded here only.

## 9. Mobile visual improvements

| Width | Page height before | After |
|---|---|---|
| 430 px | 15,946 px | 12,486 px |
| 390 px | 15,875 px | 12,634 px |
| 375 px | 15,805 px | 12,710 px |
| 320 px | 16,083 px | 13,367 px |
| 768 px | 14,863 px | 12,369 px |

- Six compact product cards, with image and text side by side, take less height than the three old ones.
- Full-width buttons, and touch targets of at least 44 px in the main controls.
- Benefits in two columns, and even spacing between sections.
- Correct word spacing in the main heading, and darker green text that is easier to read.
- The first screen shows both order buttons with more room between the cart and search icons.
- The page no longer extends past the screen at 320 px (it was 331 px wide).

## 10. Shopify Admin and owner tasks

1. Confirm the correct address, phone number and opening hours, so the contact page, footer and mobile menu can be made the same.
2. Supply proof for the claims in section 6, or approve removing them. They are mostly in theme files, so a theme developer can remove them once approved.
3. Confirm the reprint terms, so the badge and the refund policy match.
4. Confirm the starting price for each specialty transfer.
5. Confirm the rights to the customer designs in the showcase videos.
6. Review the mobile menu items, which come from the menu set in Admin.

Items 1 to 4 need an owner decision first. Most of the edits that follow are then made in the theme.

## 11. Senior developer requirements

Full details and acceptance tests are in `HOMEPAGE_BACKEND_REQUIREMENTS.md`:

1. The builder app must use the quantity sent from the homepage.
2. Reviews must come from a verified source before they are shown again.
3. Newsletter sign-up needs a safe live test.
4. The server must calculate every final price.
5. Design rights for showcase videos must be settled, and unused files removed.
