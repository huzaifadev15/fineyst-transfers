# DTF Gang Sheet - Upload: backend requirements

For the developer of the gang sheet app and checkout. None of this can be done in theme code, and nothing here has been changed. The theme work is in `PREMIUM_DTF_GANG_SHEET_AUDIT.md`.

## Before the theme changes go live

**1. Reject invalid gang sheet orders on the server.** Require artwork uploaded through the app, a whole-number quantity from 1 to 9,999, and a known size and film. Cover direct `/cart/add`, the checkout endpoint and accelerated checkout.

**2. Set prices on the server** from size and film. Do not trust `_Fineyst unit price`. The variant price is $0, so an unprotected native checkout could charge nothing.

**3. Confirm that upload, storage and print software accept very long PNG files.** Design Studio now sends true 300 DPI sheets:

| Sheet | Pixels |
| --- | --- |
| 1 ft | 6,600 x 3,600 |
| 10 ft | 6,600 x 36,000 |
| 40 ft | 6,600 x 144,000 |

- These are standard 8-bit RGBA PNG files with the resolution stored in the file.
- Some image services reject or shrink images by pixel count, even when the file is small. The stored file must have the same pixel size and bytes as the upload.
- Do not decode the whole image in memory: 40 ft needs about 3.8 GB.
- Test with one real file per length, from upload through to the printer. This was not possible locally because production uploads are blocked.

**4. Print from `_Artwork`, never `_Preview`.** Design Studio, PDF and AI orders all send a small preview image as well.

## Print quality

**5. Raise the 20 MB upload limit, if the service allows it.** This limit, not the browser, now decides quality for photo-heavy sheets. In a worst-case test, a dense 14.5 x 8 in picture on a 1 ft sheet made a 32 MB file at 300 DPI. The customer is asked before a lower DPI is used, and is refused below 150 DPI. A direct upload to storage with a limit of several hundred MB would remove most of these cases. The limit is `maxBytes` in `assets/gang-upload.js`; the server's real limit is not known to us.

**6. Consider rendering on the server.** Sending the layout plus the original pictures would avoid the file size limit and keep the originals untouched. It needs a new endpoint and print-side work.

## File formats

**7. EPS, PSD and TIFF stay off** until a conversion service can:

- convert to a print-ready PNG or single-page PDF without lowering resolution
- keep transparency, and handle CMYK colour and missing fonts predictably
- return a preview the customer approves before ordering
- report failures clearly

To turn them back on, change the file check in `assets/gang-upload.js`, then the picker, labels and instructions listed in the audit report.

**8. Check uploaded files on the server** by content, size and page count. Browser checks can be bypassed.

## Housekeeping

**9. Confirm the builder uses the `qty` value it receives.** It shows no quantity field, so this could not be checked.

**10. Clean up unused uploads.** Files upload when chosen, so some are never ordered.
