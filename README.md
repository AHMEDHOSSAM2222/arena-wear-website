# Arena Wear website

The online store for Arena Wear, in English and Arabic. It is built with Next.js and designed for phones first.

It will run on a small cloud server. The Arena system on the shop PC stays private and exchanges data with it:

- the Arena system sends the products you publish, with their photos, prices and Warehouse stock;
- the website's orders go back into the Arena system's Orders.

## Where it stands

| Phase | What | State |
|---|---|---|
| 1 | Pages, using sample products | done |
| 2 | "Website" section in the Arena system, plus syncing products and stock | next |
| 3 | Checkout (cash on delivery, InstaPay), with orders going into the Arena system | |
| 4 | Going live: server, domain, `https://`, backups | |

Until phase 2, the products come from `data/sample-catalog.js` and the shop's texts come from `data/sample-site.js`. Pieces without photos show a drawing of the garment in its colour (`components/GarmentArt.js`).

## Pages

The site has these pages; every one exists under `/en/...` and `/ar/...`:

| Page | Address |
|---|---|
| Home | `/en`, `/ar` |
| Shop | `/en/shop` |
| One collection | `/en/collections/hoodies` |
| Product | `/en/products/core-hoodie` |
| Cart | `/en/cart` |
| About | `/en/about` |
| Contact | `/en/contact` |
| Policies | `/en/policies` |

- **Shop filters** (`/en/shop`) cover search, collection, size, colour, price, in stock only, and sort. They are kept in the address, so a filtered page can be shared.
- **Product page:** photos, colours, sizes with their stock, size chart, quantity and Add to cart.
- **Cart:** it is kept in the visitor's browser, and prices and stock are read fresh each time.
- **Addresses without a language:** `/` and any address without `/en` or `/ar` go to the visitor's language. That is the language they chose before, else their browser's.
- **Arabic pages** read right to left.

## Run it

Needs Node.js 20.9 or newer.

```
npm install
npm run dev        # http://localhost:3000 while working on it
npm test           # the rules: filters, cart, translations
npm run build && npm start   # as it runs on the server
```

Set `SITE_URL` (see `.env.example`) to the website's public address. It is used for links shared on WhatsApp and Facebook, and in the sitemap.

## Where things are

- `app/[lang]/…` — the pages.
- `app/api/cart` — what the cart needs: names, prices and stock.
- `proxy.js` — sends addresses without a language to `/en` or `/ar`.
- `components/` — header, footer, product cards, the product page, filters and cart.
- `lib/catalog.js` — the product rules (filters, sorting, stock), used by the pages and the tests.
- `lib/cart.js` — the cart's rules.
- `lib/i18n.js` and `lib/dictionaries/` — the English and Arabic words. A test checks that both have every word.
- `data/` — the sample products and texts, used until phase 2.
