# Homepage: requirements for the senior developer

These items came out of the homepage audit. None of them can be finished in the theme. No backend, builder app or Shopify Admin change was made.

## 1. Gang sheet builder: use the quantity sent from the homepage

- **Now:** the homepage calculator opens the builder product page with `?lengthIn=<inches>&qty=<n>`. The page selects the matching sheet and adds `qty` to the builder app link. The product page has no quantity field of its own, so the customer does not see the quantity until the app opens.
- **Not verified:** whether the builder app reads `qty` and applies it to the cart line.
- **Needed:** the app reads `qty` (a whole number, 1 to 9,999), shows it, and adds that many sheets.
- **Accept when:** choosing 22 × 60 in, quantity 3 on the homepage leads to a cart line of 3 sheets at $49.99 each for DTF, and $69.99 each for UV DTF.

## 2. Verified review data

- **Now:** the homepage had a typed-in "4.9 from 1,582 reviews" line and 20 typed-in reviews labelled "Verified buyer". No review source is connected to them. Both are hidden.
- **Needed:** a review app or Shopify product review data with real order verification, exposed to the theme as metafields or an app block.
- **Accept when:** the rating, the count and each review can be traced to the source, and the numbers update without a theme edit.

## 3. Newsletter sign-up

- **Now:** the footer form had no working submit handler. It now uses Shopify's standard customer form with the tag `newsletter`. The form markup was checked. It was not submitted, because that would create a real customer record.
- **Needed:** one test sign-up in a safe environment, and a check of spam protection, marketing consent and any email platform sync.
- **Accept when:** a test address appears as a subscribed customer with the `newsletter` tag and the page shows "Thanks for subscribing."

## 4. Checkout must confirm every price

- **Now:** the calculator shows an estimate. Gang sheet prices are read from the product pages.
- **Needed:** the server must calculate the final price from size, sheet and quantity, and ignore any price sent by the browser. See the existing product page requirement documents for the full rules.
- **Accept when:** a changed price in the browser has no effect on the amount charged.

## 5. Design rights for showcase videos

- **Now:** homepage videos showing Pokémon-style, Porsche and "Mets" designs were replaced with other videos already in the theme. The original files are still in `assets/` and may be used elsewhere.
- **Needed:** decide which files may stay. Remove the rest from the theme once nothing uses them.
