# UV DTF Perma Stickers • backend requirements

**Status: BLOCKED for server verification.** The upload service, draft-order service and rewards provider are outside this theme repository. These are requirements and risks, not findings from server code. No backend was changed. UV uses the same endpoints as DTF by Size, so [BACKEND_REQUIRED_FIXES.md](BACKEND_REQUIRED_FIXES.md) also applies.

Test in a separate store with disposable artwork and test payments.

Product `uv-dtf-perma-stickers` (8123821391971), variant 44522159505507, Shopify price **$0.00**.

## 1. Block $0 and artwork-free orders (critical)

The theme blocks these on its own buttons only. A direct cart request, an old cart, accelerated checkout or another sales channel can still use the $0 variant.

- Refuse the variant at checkout unless it comes from a validated draft order. For example, use a Shopify Function for cart and checkout validation, and turn off accelerated checkout for this product.
- **Accept when:** no route can complete an order for this variant at $0 or without artwork.

## 2. Recalculate the price on the server (critical)

`POST /apps/gang-sheet-builder/checkout` receives `unitPrice` from the browser, which can be edited.

- Validate width and height (0.25–22 in, two decimals) and quantity (whole number, at least 1).
- Calculate: width × height, rounded up to the next whole square inch → UV rate band → discount of 0/20/30/40/50% at 1/15/50/100/250 pieces, per line → unit price rounded up to the cent → times quantity.
- Use the UV rates, chosen from the variant and not from the `film` text. Reject a mismatch.
- **Accept when:** every row in [uv-pricing.csv](tests/uv-pricing.csv) matches, and an edited price is refused.

## 3. Keep every line separate (critical)

- Create one invoice line per `lineItems` entry, identified by `printId`, with its own size, quantity, artwork, notes and die-cut choice.
- **Accept when:** 10×10 ($9.99) and 2×2 ($0.74) produce two lines totalling **$10.73** before shipping and tax.
- Sample payloads: [payloads.json](tests/uv-dtf-audit/payloads.json).

## 4. Validate and protect artwork (critical)

`POST /apps/gang-sheet-builder/upload`

- Check the real file content, size limit (20 MB in the theme) and page count. Refuse scripted SVG.
- Accept only artwork references that this service issued, so another URL cannot be substituted.
- Keep raw artwork URLs out of customer-visible checkout, invoice and email. Store them privately for production staff.
- **Accept when:** a customer sees size, film and quantity but no file URL, and staff can open the original file.

## 5. No sheet length on UV stickers

By-size lines have no sheet length. Do not infer or display one. Keep it for real gang sheets.

## 6. Prevent duplicate orders

The theme sends one request after repeated clicks. The server should also treat a repeated `printId` set as the same order, including after a timeout (the theme gives up after 45 seconds).

## 7. Shipping and local delivery

- UV stickers must not receive the 24-hour gang sheet promise.
- Checkout must decide free local delivery: $75 or more, within 10 miles.

## 8. Reviews and rewards

- Reviews: provide verified count, rating and review text for this product. Until then they stay hidden.
- Rewards: provide eligibility and amount for UV. The theme shows no cashback until it receives a real figure.

## 9. Unsupported formats

The page accepts PNG, JPG, WEBP, SVG, single-page PDF and PDF-compatible AI. EPS is refused, and PSD and TIFF generally cannot be previewed by the browser. Supporting them needs server-side conversion.

## Verification checklist

| Check | Status |
|---|---|
| Real upload for each accepted format | BLOCKED |
| $0 variant refused on every route | BLOCKED |
| Edited price refused | BLOCKED |
| Two lines, $10.73 on the invoice | BLOCKED |
| No artwork URL visible to the customer | BLOCKED |
| Staff can retrieve the original artwork | BLOCKED |
| Repeated request creates one order | BLOCKED |
| Quantity change in Shopify's cart keeps line data | BLOCKED |
