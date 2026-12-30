# Ravi Pharma

Billing, stock and order management. Works on desktop, tablet and phone.

## Run

    npm install
    npm run dev        # development
    npm run build      # production files in dist/
    npm run preview    # serve dist/ at http://localhost:4173

Demo sign-in: `admin / admin123` (everything), `staff / staff123` (billing only).

## Excel import

Stock & rates > Import Excel. `.xlsx` only, first sheet, column titles in the first row.
"Column template" downloads the titles. `Product` is required; blank cells keep existing values.

## Demo limits (to resolve before real use)

- Data is stored in the browser of one device. No sync between devices and no backup.
- Sign-in is checked in the browser, so it is not real security. A server is needed.
- The printed bill shows batch, expiry, HSN, MRP and CGST/SGST or IGST, but a CA has not verified it as a GST tax invoice.
- One batch and expiry per product.
- All sample data is made up.

## APK

The app is in `dist/` with relative paths, so it can be wrapped with Capacitor (needs Android Studio).
If hosted over HTTPS it can also be installed from the browser ("Add to Home screen").
