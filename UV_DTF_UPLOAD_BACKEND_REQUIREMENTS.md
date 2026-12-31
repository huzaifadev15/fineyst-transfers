# UV DTF Gang Sheet - Upload: senior developer requirements

These cannot be done in the theme. The shared upload and checkout requirements in `PREMIUM_GANG_SHEET_BACKEND_REQUIREMENTS.md` also apply to this product.

## Before launch

1. **Server-side UV pricing.** The Shopify variant (44522176708707) costs $0. The theme sends the price as a cart property, so checkout must look it up itself from size and quantity and ignore the price the browser sends. The UV prices are different from the DTF prices.

   | Sheet length | `_Fineyst sheet ft` | Price per sheet |
   | --- | --- | --- |
   | 6 inches | 0.5 | $10.99 |
   | 1 ft | 1 | $18.99 |
   | 2 ft | 2 | $29.99 |
   | 5 ft | 5 | $69.99 |
   | 10 ft | 10 | $135.99 |
   | 15 ft | 15 | $149.99 |
   | 20 ft | 20 | $183.99 |
   | 30 ft | 30 | $244.99 |
   | 40 ft | 40 | $275.99 |

2. **Accept 0.5 ft.** Anything that reads the sheet length as a whole number would turn 6 inches into 0 or 1 ft. There is no 7 ft UV sheet, so reject it.
3. **Read the film as UV DTF.** Every line from this page has `Film: UV DTF` and the pricing key `/products/uv-dtf-gang-sheet-upload|gang-sheet`. Production must send these orders to UV printing.
4. **Validate again on the server.** Require one uploaded file, a whole quantity from 1 to 9,999, a file of 20 MB or less and an accepted format.

## Gang sheet builder app

5. **Add 0.5 ft to the length menu.** For the 6 inch sheet the builder shows the right canvas, price ($10.99) and label (0.5 ft), but its Size menu shows "1 ft". It has no 0.5 ft entry. A customer who touches that menu cannot get back to 6 inches.
6. **Use the `sizes` list from the link in the length menu.** The menu shows 7 ft for UV DTF, which UV does not sell. The link already sends the nine UV sizes.
7. **Confirm `qty` is used.** The link sends it, but the builder shows no quantity field, so this could not be checked.
