# DTF Transfers by Size editor: backend requirements

These reference features cannot be completed in the theme. None of them is shown as working in the Fineyst editor.

## Unavailable AI features

| Feature | Today | Needed |
|---|---|---|
| Background removal (three options) | The code exists but is switched off by the `enable_ai_bg_removal` setting, so customers do not see it | A licence review of the background removal model, or a server API returning a transparent PNG at full resolution |
| AI image editing by prompt | Not offered | A server endpoint with an API key kept off the page, rate limits, cost limits and content moderation |
| AI upscaling | The Upscale switch doubles the pixels in the browser. It adds no real detail | An upscaling service, and wording that does not promise more print quality than it delivers |

## Other reference tools not offered

Outline, Distress and decorative Frames are not in the Fineyst editor. They can be built in the browser without a backend, but each needs its own design and print testing. Crop, Eraser, Swap Colors, Add Text and Filters already work.

## Pricing and orders

1. **Cumulative discounts.** The reference combines quantities across designs. Fineyst's approved rule is per line. Changing it needs an approved rule, then matching changes in the page, the cart and the server price.
2. **Server-side price check.** The server should recalculate price from size and quantity and reject a mismatch, so an edited request cannot set its own price. See `BACKEND_REQUIRED_FIXES.md`.
3. **Print location.** Use This Size sets dimensions only. If production wants the chosen location (for example "Left Chest") on the order, it needs an agreed cart property and a place in the order view.
4. **Saved designs.** Artwork is lost on refresh. Keeping it needs stored uploads tied to a customer or session.

## Needs a live check

Real upload, cart and checkout were not run. Before launch, place one test order with two designs and several sizes, and confirm that the files, sizes, quantities, notes, pre-cut choice and prices arrive correctly.
