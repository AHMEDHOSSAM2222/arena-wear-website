# Arena Wear website

The online store for Arena Wear, in English and Arabic. It is built with Next.js and designed for phones first.

It will run on a small cloud server. The Arena system on the shop PC stays private and exchanges data with it:

- the Arena system sends the products you publish, with their photos, prices and Warehouse stock;
- the website's orders go back into the Arena system's Orders.

## Where it stands

| Phase | What | State |
|---|---|---|
| 1 | Pages, using sample products | done |
| 2 | "Website" section in the Arena system, and syncing products, prices, stock and photos | done |
| 3 | Checkout (cash on delivery, InstaPay), with orders going into the Arena system | next |
| 4 | Going live: domain, `https://`, backups (server set-up in [DEPLOY.md](DEPLOY.md)) | |

### What the Arena system sends

The Arena system on the shop PC connects to the website. The website never connects to the shop. Every request carries the key both share: `SYNC_KEY` on the website, and the same key in Arena → Website → Connection.

| Request | What it does |
|---|---|
| `POST /api/sync/media` `{ names }` | Answers `{ missing }`: the photos the website doesn't have yet. |
| `PUT /api/sync/media/<sha256>.<jpg\|png\|webp>` | Uploads one photo, named by its content. |
| `POST /api/sync/catalog` `{ catalog, site }` | Sends the products and the shop's details. They are saved only when every photo they name is already there. |

`lib/sync.js` checks everything before it is saved.

What the website stores goes in `STORAGE_DIR` (default `./storage`):

- `catalog.json` and `site.json`, the latest the Arena system sent;
- `media/`, the photos, served at `/media/<name>`.

Until the Arena system sends something, the samples in `data/` show.

### Settings

| Setting | What it is |
|---|---|
| `SITE_URL` | The public address, used for shared links and the sitemap. |
| `SYNC_KEY` | The key the Arena system sends; at least 24 characters. |
| `STORAGE_DIR` | Where the Arena system's data is kept. |
| `SITE_HIDDEN=1` | Keeps the website out of Google. |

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
