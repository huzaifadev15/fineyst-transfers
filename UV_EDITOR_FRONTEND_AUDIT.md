# UV DTF by Size editor and compact uploader: audit

Date: 1 January 2027. Branch: `uv-dtf-advanced-editor`. Local work only: nothing committed, pushed, published, uploaded or ordered by these checks.

- UV DTF: http://127.0.0.1:9292/products/uv-dtf-perma-stickers?country=US
- DTF: http://127.0.0.1:9292/products/dtf-transfers?country=US

## What changed

### Compact uploader (both products)

The first-upload screen is unchanged: a pixel comparison with the earlier page at 1440 and 390 px passes. Once a design exists, the large green box becomes a file row and one **Add another design** button.

| Upload area with one file | Before | Now |
|---|---|---|
| UV DTF, 1440 px | 378 px | 112 px |
| UV DTF, 390 px | 592 px | 166 px |
| DTF, 1440 px | 398 px | 112 px |
| DTF, 390 px | 629 px | 166 px |

- Each row has a thumbnail, file name, status, Replace and Remove. Retry appears when the file is fine but the upload failed.
- With more than three designs, the list shows the open design and any failed file. **View all designs (N)** shows the rest.
- At 25 files, adding stops. Replace and Remove still work.
- Add to Cart is blocked while any file is uploading or has failed.
- It uses the original file input, drop zone and upload code. There is no second upload path.

### UV DTF editor

- Same layout as DTF: size guide on the left, steps in the center, pricing and cart on the right (25/50/25). Both side panels stay pinned and stop before the products below. Below 1100 px it becomes one column with Your Image / Size Guide tabs and one bottom cart bar.
- The guide shows a tumbler, mug, water bottle, glass, laptop and phone case. The full list has 12 entries in four groups: Drinkware, Laptop & Phone, Packaging and Vehicles. All sizes come from the existing approved Popular Size list and guide.
- **Use This Size** changes only the selected row and never stretches the artwork. If the design already has that size, the existing row is selected and focused.
- Item color changes the preview only. Background removal, garment and pressing options are not shown on UV. "Die-cut my stickers" stays.
- DTF and UV now share one snippet and one script. UV wording, items and prices come from the UV section and template. The editor files do not load on Puff or gang sheet pages.

### Final polish (both editors)

| Request | Result |
|---|---|
| Phone held sideways | 44 px header that scrolls away; announcement bar and category links hidden; tools beside the artwork |
| Tablet size guide | Fills the width at 768 px; centered, 960 px at most, at 1024 px |
| Selected Size | Only the placement the customer picked is marked. Others with the same size stay selectable |
| UV item colors | Glass stays see-through; lids, metal, windows, tires and lamps keep their own color; shadows and highlights are kept. Customer artwork is never recolored |
| Failed upload | A message above the phone cart bar names the design. **Go to file** moves to its Retry or Replace button |
| Discount text | One note, in the pricing panel: "Discounts apply to each line. Sizes, designs and products are not combined." |

Prices, the pricing engine, cart properties and server requests were not changed.

## Problems found and fixed during testing

| Problem | Fix |
|---|---|
| If the first file in an added batch was unusable, the editor closed and showed the product page again, even with other good designs open. Tapping that file's name did the same | The open design stays on screen, and an unreadable file cannot be opened |
| Retrying a failed upload in a shortened list hid its row and lost keyboard focus | The row stays visible while it has focus |
| Artwork ran past the water bottle and laptop in the guide, and the large tumbler design had no margin | Positions corrected. All 12 placements are now checked against the photo's outline |
| At 1280 × 720 the UV size guide slid under the header | Tighter spacing on short windows |

## Test results

Emulated in desktop Chrome. Uploads were answered by the tests, and cart writes were blocked or mocked.

| Suite | Result |
|---|---|
| Compact uploader, UV and DTF, 1440 and 390 px | 72 of 72 |
| Final polish, UV and DTF | 36 of 36 |
| UV item color | 5 of 5 |
| UV editor: prices, order, placement | 23 of 23. Manual, Popular Size and size list prices match in 1,008 comparisons |
| UV layout: size dialog, pinned panels, 14 phone to desktop sizes | 121 of 121. The pinned panel suite first timed out loading a page; rerun alone, it passed 8 of 8 |
| DTF editor: order, size dialog, pinned panels, the same 14 sizes | 136 of 136 |
| UV pricing | 909 cases, 0 failures |
| DTF, UV and gang sheet pricing | 636 cases, 0 failures |
| DTF product page | 54 of 54 in the latest run. Two earlier runs were 53 of 54 because of the Design Studio error below |
| UV DTF product page | 82 of 83 (below) |
| File formats | 76 of 76 |
| DTF gang sheet page; shared gang sheet code | 30 of 30; 6 of 6 |
| Gang sheet builder links (four suites) | 108 of 108 |
| UV gang sheet builder page | 36 of 37 (below) |
| Premium gang sheet page | 122 of 123 (below) |
| UV gang sheet upload page | 94 of 95 (below) |
| Homepage | 80 of 81. The 320 px check was cut off by a page reload and passed when rerun |
| Homepage cards and claims | 25 of 25 |
| Theme Check | 0 errors, 75 warnings, the same as before |
| JavaScript syntax | Pass |

Sizes checked: 320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1366, 1440 and 1920 px wide, plus phones held sideways at 844 × 390 and 667 × 375. Square, portrait and landscape artwork was used at each.

### Failures that remain

Four checks fail because text in Shopify Admin differs from what they expect. The checks were not changed. Rerun on 1 January 2027 at 22:20 after the Admin text was reported as corrected: all four still failed. The store itself (not only the local preview) still returned the old title and descriptions.

| # | Admin field | Now | Needed |
|---|---|---|---|
| 1, 2 | Title of `uv-dtf-gang-sheet-upload` | UV DTF Gang Sheet - Upload | Upload Your UV DTF Gang Sheet |
| 3 | Description of `uv-dtf-gang-sheet-builder` | See below | Must contain "multiple designs on one 22-inch-wide sheet" and "glass, metal and suitable plastics". Both are missing; the check stops at the first |
| 4 | Description of `uv-dtf-perma-stickers`, last paragraph | Looking to customize T-shirts, hoodies, or other fabrics? Explore our Custom DTF Transfers by Size for ready-to-press apparel transfers. | No "T-shirt", "left-chest" or "hoodie" anywhere on the page |

Checks 1 and 2 are in `uv-upload-browser.cjs` (cart line title) and `premium-gang-sheet-browser.cjs` (page heading). One title change covers both. Keep the product's web address (handle) as it is, because pricing uses it.

**3, now in Admin:**

> Arrange several UV DTF decals on one 22-inch-wide sheet with our online builder. Upload your artwork, place and duplicate each design, then order the sheet length you need.
>
> UV DTF decals go on smooth, hard surfaces such as mugs, tumblers and glass. No heat press is needed. Have a finished sheet already? Upload it here.

**3, approved text already in `templates/product.uv-gang-sheet.json`.** The Admin description is replacing it on the page:

> Build a custom UV DTF gang sheet by placing multiple designs on one 22-inch-wide sheet. Choose a sheet length from 6 inches to 40 feet, then open the builder to add and arrange your artwork.
>
> UV DTF is made for smooth, hard surfaces such as glass, metal and suitable plastics. Peel and apply each design by hand. No heat press required.

**4, suggested text (needs approval):**

> Decorating fabric instead? Explore our Custom DTF Transfers by Size for ready-to-press transfers.

The current sentence sends garment customers to the DTF page. It does not claim UV DTF works on fabric, so keeping it is also reasonable. The check would then keep failing until its rule is deliberately reviewed.

After the Admin text is saved, run only:

```
node tests/uv-upload-browser.cjs safety
node tests/premium-gang-sheet-browser.cjs content
node tests/uv-gang-sheet-browser.cjs content
node tests/uv-dtf-browser.cjs content
```

### Open item: Design Studio canvas error

Unresolved and intermittent. See [DESIGN_STUDIO_CLEARRECT_ISSUE.md](DESIGN_STUDIO_CLEARRECT_ISSUE.md).

### Test files updated

- `uv-dtf-browser.cjs`: the Design Studio button and the list of preview items changed with the new layout.
- `pricing.cjs`, `uv-pricing.cjs`: their setup now includes the shared editor snippet. No price expectation changed. `pricing.cjs` also waits for a second design to open, because the first now stays on screen until the new one is ready.
- `dtf-editor-browser.cjs`: also runs for UV and in landscape. The dialog check waits up to one second for page scrolling to unlock.

## Not tested

- **Real phones.** Every phone and tablet result is desktop Chrome emulation. Safari, the on-screen keyboard and safe areas need a real iPhone and Android check.
- **Real upload, cart and checkout.** Place one test order with two designs before launch.
- **The reference site's UV editor.** It opens only after uploading a file to that company, so it was not opened.

## Needed from Fineyst

- A photo of a glass jar. The existing drinking glass is used for now.
- A photo of a packaging box. An original line drawing is used and labeled as an illustration.
- The real flat print area for each item. The guide uses approved sticker sizes, and the page tells customers to measure their own item.

## Changed files

| File | Change |
|---|---|
| `snippets/by-size-editor.liquid` (new) | Shared editor markup |
| `snippets/by-size-add-design.liquid` (new) | Compact uploader |
| `sections/main-product-uv-dtf-transfer.liquid` | Uses the shared editor; settings for items and sizes |
| `sections/main-product-dtf-transfer.liquid` | Uses the shared editor |
| `templates/product.uv-dtf-transfer.json` | UV items, sizes, swatches, guide title |
| `assets/dtf-by-size.js` | File rows, retry, focus and the fixes above |
| `assets/dtf-editor.js`, `assets/dtf-editor.css` | Compact uploader, short-screen layout |
| `assets/theme.js` | Item color preview; header height updates when the editor opens |
| `templates/product.dtf-transfer.json` | Discount note. Also holds the separate video change below |
| `assets/uv-illustration-box.svg` (new) | Original box drawing |
| `tests/` | `by-size-uploader-browser.cjs` and `uv-editor-browser.cjs` are new; the updates are listed above |
| `DTF_EDITOR_FRONTEND_AUDIT.md` | Corrected the note on the gang sheet failures |

Screenshots: `tests/uv-editor-audit/before` and `tests/uv-editor-audit/after`.

### Keep out of the editor commit

| File | Reason |
|---|---|
| `sections/contact-us.liquid` | Separate change to opening hours |
| `sections/main-page-free-samples.liquid`, `assets/fineyst-dtf-press-video.mp4` | Separate free samples video |
| `templates/product.dtf-upload.json`, `templates/product.premium-dtf.json`, and the video line in `templates/product.dtf-transfer.json` | Separate product video change |
| `tests/dtf-editor-audit/`, `tests/uv-editor-audit/` | Generated screenshots and results. Exception: the four `tests/uv-editor-audit/before/*-pre-upload-*.png` files are the baseline for `by-size-uploader-browser.cjs`, so commit them with it |

Other test evidence overwritten by these runs has been restored to the committed versions.
