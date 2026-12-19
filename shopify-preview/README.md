# Arena Wear Shopify preview

This is an isolated snapshot of the public store at arenaweareg.com. It must stay separate from live website storage. For a local preview on a clean checkout run the following in the repository root with Node 22 or 24.

```sh
npm ci
export STORAGE_DIR="$PWD/shopify-preview" SITE_HIDDEN=1 SYNC_KEY=""
npm run build
npm start -- -H 127.0.0.1 -p 3100
```

Open /ar or /en. Orders are disabled. Do not sync to this directory. Production builds must use the regular storage directory.

- products-original.json retains the Shopify data including HTML, handles and original image addresses. Media files in this snapshot work offline.
- variants.csv includes Shopify variant IDs and an empty Arena SKU column for matching against an authorized inventory export. Import IDs as text. Never match on title alone. The outfit bundle needs component mapping.
- The preview uses synthetic shopify- IDs. Its stock values of 0 and 1 indicate storefront availability only. Never use these values as warehouse quantities.
- The preview uses the original English product text in both languages. Verify colour galleries and size guide assignments, especially the bundle, before launch.
- The linked Our Policy page is used for display. The old Return Policy page lists a different number. Confirm contact details, payment options, shipping rates and the free shipping threshold before enabling sales.
