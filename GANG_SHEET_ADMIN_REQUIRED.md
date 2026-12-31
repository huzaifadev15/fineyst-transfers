# DTF Gang Sheet Builder • Shopify Admin changes

Product: **DTF Gang Sheet Builder** (`build-your-own-gang-sheet`, ID 8107666669667). Nothing in Shopify Admin was changed.

## 1. Replace the product images (high priority)

**Where:** Products → DTF Gang Sheet Builder → Media

All three images are 640 × 640, have no alt text, and two show another company's branding. The product page uses theme images instead, so shoppers do not see these in the gallery. They are still used for social sharing previews and Google structured data, and can appear in collections and search.

| Current file | Problem | Replace with (already in the theme, 1254 × 1254) | Alt text |
|---|---|---|---|
| `gangsheet-1.jpg` | "Ninja's Automatic Gang Sheet Builder", "Ninja Peel", "VIVID AF" | `assets/t3.webp` | Roll of DTF gang sheet film printed with Fineyst logo designs |
| `gangsheet-2.gif` | Ninja logo on the screen, "Build a Gang Sheet In 30 Seconds" | `assets/t2.webp` | Uploading designs to the Fineyst gang sheet builder on a laptop |
| `gangsheet-3.jpg` | No visible Ninja logo, but it matches the other two in style. Confirm that Fineyst owns it | `assets/dtf upload 2.webp` | Fineyst gang sheet software and an astronaut DTF transfer being peeled off a black T-shirt |

Put the first one first: it becomes the sharing image.

## 2. Correct the review data

**Where:** Products → DTF Gang Sheet Builder → Metafields → `custom.review_json`

| Field | Current | Change to |
|---|---|---|
| `total` | 22860 | Delete until a review provider supplies it |
| `average` | 4.9 (if present) | Delete |
| `breakdown` | 21791 / 752 / 139 / 72 / 106 | Delete |
| `summary` | "DTF Transfers by Size, printed in-house…" | Delete: it describes another product |
| `topics` | quality, colors, look… (if present) | Delete |
| `reviews` | 10 reviews | Keep. Confirm each one is a real customer review |

The same total appears on the other DTF and UV gang sheet products checked, so it is not a count for this product. After connecting a verified review source, turn off **Theme editor → Products → dtf-upload → PDP Customer Reviews → Show reviews only**.

## 3. Correct the product details metafield (recommended)

**Where:** Products → DTF Gang Sheet Builder → Metafields → `custom.details_json`

The page now ignores this field and uses the text in the theme editor. The field still holds the old text (Puff and Reflective, live pricing updates, "Free shipping on qualifying US orders"). Replace it so the old wording cannot return if the setting is turned off:

```json
{
  "heading": "Product Details",
  "body": "<p>Build a custom DTF gang sheet by placing several designs on one 22-inch-wide sheet. Choose a length from 1 to 40 feet, pick a film style, then open the builder to add and arrange your artwork.</p><p>You pay for the sheet size, not for the number of designs on it. Cut the designs apart when your sheet arrives and press them one at a time.</p>",
  "subheading": "Super Vivid Prints. No Upcharge.",
  "subbody": "<p>RGB + CMYK gang sheets include 9-color Fineyst ULTRA printing (CMYK + RGBO + White) at no additional cost.</p>",
  "rows": [
    {
      "label": "Sheet Pricing",
      "body": "<ul><li>Priced by sheet size, from $16.99 for 1 foot to $210.99 for 40 feet.</li><li>Fit as many designs as the sheet allows for the same price.</li><li>No setup, per-design or art fees.</li></ul><p>Choose your size on this page before you open the builder. Your order total is confirmed at checkout.</p>"
    },
    {
      "label": "Features",
      "body": "<ul><li>Multiple designs on one 22-inch-wide sheet</li><li>Nine lengths from 1 to 40 feet</li><li>Add PNG, JPG, SVG or PDF artwork in the builder</li><li>Start with Auto Build for a batch of images, or Manual Build to add them one at a time</li><li>Duplicate and Names &amp; Numbers tools</li><li>9-color Fineyst ULTRA printing on RGB + CMYK sheets</li></ul>"
    },
    {
      "label": "Specialty Film Styles",
      "body": "<p>Available film styles:</p><ul><li>RGB + CMYK</li><li>Glitter</li><li>Glow in the Dark</li><li>Gold Foil</li><li>Silver Foil</li></ul><p>Each sheet uses one film style, so build a separate sheet for each style.</p>"
    },
    {
      "label": "Satisfaction Guarantee",
      "body": "<p>If a built sheet arrives with a print defect we reprint the whole sheet free. No return shipping, no restocking fee. Send a photo and a replacement goes into production the same day.</p>"
    },
    {
      "label": "Pressing Instructions",
      "body": "<p>Cut each design from the sheet before pressing, leaving a small margin around the artwork.</p><ol><li>Cut out the design you need.</li><li>Pre-press the garment for 5 seconds.</li><li>Press at 300-320°F, 10-15 seconds, medium pressure.</li><li>Peel per the card included with your order.</li><li>Finish with a 5 second press using parchment or a Teflon sheet.</li></ol>"
    },
    {
      "label": "Shipping & Returns",
      "body": "<p>Eligible gang sheets are printed and shipped within 24 hours. Shipping rates are calculated at checkout. Free local delivery is available on eligible orders of $75 or more within 10 miles of our Timonium, Maryland location.</p><p>Made-to-order sheets cannot be returned, but the reprint guarantee covers any print defect.</p>"
    },
    {
      "label": "Art Upload Recommendations",
      "body": "<p>Upload each design as its own PNG with a transparent background at 300 DPI, then place it in the builder.</p><ul><li>The builder accepts PNG, JPG, SVG and PDF files.</li><li>Upload each design separately - do not pre-arrange them into one image.</li><li>Avoid drop shadows fading into transparency; they print as speckle.</li><li>Keep strokes and text above 2pt so fine lines survive the press.</li></ul>"
    },
    {
      "label": "Names & Numbers",
      "body": "<p>Choose Names &amp; Numbers in the builder to create roster text for a team. Place the whole team on one sheet, cut the pieces apart, and press one at a time. No per-name setup fee.</p>"
    }
  ]
}
```

To edit the page text: **Theme editor → Products → dtf-upload → PDP Product Details**. "Always use the text below" must stay on.

## 4. After deploying the theme

Settings can be dropped if Shopify receives the page template before the updated sections. This happened once in the local preview. Check these in the theme editor (Products → dtf-upload):

| Section | Setting | Expected |
|---|---|---|
| PDP Product Details | Always use the text below | On |
| PDP Customer Reviews | Show reviews only | On |
| PDP Customer Reviews | Note under the heading | Store-wide feedback from Fineyst Transfers customers, not specific to this product. |
| PDP Questions & Answers | Hide Verified User badges | On |
| DTF Gang Sheet Builder | Cashback note, Fallback review count | Blank |
| DTF Gang Sheet Builder → film blocks | Builder film value | RGB + CMYK blank, then `glitter`, `glow-in-dark`, `gold-foil`, `silver-foil` |

If any are missing, upload `templates/product.dtf-upload.json` again.

## 5. Rewards

No verified rewards rate or per-order amount was found in the theme. To show cashback again, the rewards provider must supply eligibility and an amount for each sheet price. Do not type a fixed amount.

## 6. Please confirm

- "9-color Fineyst ULTRA" printing, the comparison with other printers, and the "FREE UPGRADE" label on RGB + CMYK.
- Reprint terms: free return shipping, no restocking fee, replacement in production the same day.
- The words "Build a Gang Sheet In 30 Seconds", which are part of the third gallery picture (`dtf upload 1.webp`).
- Shipping times on the "Shop More Popular Products" cards ("Ships as fast as 1 business day", "Ships in 3 business days"). They were not changed.
