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
| 3 | Checkout (cash on delivery, InstaPay), with orders going into the Arena system | done |
| 4 | Going live: the Shopify domain and its old links, opening it from Arena, Meta Pixel, nightly backups, down alerts, server safety ([DEPLOY.md](DEPLOY.md)) | done |

### What the Arena system sends

The Arena system on the shop PC connects to the website. The website never connects to the shop. Every request carries the key both share: `SYNC_KEY` on the website, and the same key in Arena → Website → Connection.

| Request | What it does |
|---|---|
| `POST /api/sync/media` `{ names }` | Answers `{ missing }`: the photos the website doesn't have yet. |
| `PUT /api/sync/media/<sha256>.<jpg\|png\|webp>` | Uploads one photo, named by its content. |
| `POST /api/sync/catalog` `{ catalog, site }` | Sends the products and the shop's details. They are saved only when every photo they name is already there. |
| `GET /api/sync/orders` | Answers `{ orders }`: the website orders the Arena system doesn't have yet, oldest first. |
| `POST /api/sync/orders/received` `{ orders: [{ number, orderNumber, waiting }], highest }` | Tells the website which orders the Arena system has: in Orders (`orderNumber`), or waiting for a decision. `highest` is the last order number it has; new orders are numbered after it. |
| `POST /api/sync/orders/status` `{ orders: [{ number, status, trackingNumber, orderNumber }] }` | Where each order stands in the Arena system, for the customer's tracking page. |
| `GET /api/sync/checkouts` | Answers `{ checkouts }`: the people who wrote their number at checkout and left half an hour ago or more. |
| `GET /api/sync/visits` `?since=` | Answers `{ visits, more }`: the visits that went on since then. |
| `GET /api/sync/reviews` | Answers `{ reviews }`: what customers wrote, for the shop to read. |
| `POST /api/sync/reviews/received` `{ ids }` | Lets go of the reviews the Arena system has. Those it shows come back with the catalog. |
| `GET /api/sync/backup` | Every order, for the nightly backup the Arena system keeps on the shop PC. |
| `POST /api/sync/backup` (a backup) | Puts a backup back: adds the orders the website doesn't have, and continues the numbers after them. |

`lib/sync.js` checks everything before it is saved.

What the website stores goes in `STORAGE_DIR` (default `./storage`):

- `catalog.json` and `site.json`, the latest the Arena system sent;
- `media/`, the photos, served at `/media/<name>`;
- `orders/`, one file per website order (`W-10001.json`, …);
- `checkouts/`, the checkouts not finished yet, for 30 days at most;
- `visits/`, one file a day of what was opened, for 60 days;
- `reviews/`, the reviews the Arena system hasn't collected yet.

Until the Arena system sends something, the samples in `data/` show, and the checkout is closed.

### Orders

- The checkout opens once the Arena system has sent the catalog and at least one shipping price. It offers cash on delivery, and InstaPay when an InstaPay address is set in Arena → Website → Texts.
- Delivery only: the shipping price is the one for the customer's governorate.
- Prices, stock and shipping are checked again on the server when the order is placed. If anything changed, the customer sees it and confirms again.
- Each order is numbered `W-10001`, `W-10002`, … Its pieces are held on the website until the Arena system's next catalog counts them.
- InstaPay customers transfer the total, shipping included, and type the transfer's reference number.
- The thank-you page has the order's own private link, and a WhatsApp button with the order written out.
- On every sync the Arena system collects the new orders into Orders and sends back where each one stands. The customer's tracking page (`/en/track`, order number and phone) shows it.

### Offers and codes

`lib/offers.js` takes the offers made in Arena → Website → Offers off the bag: pieces together for a price, a percentage, pounds, or free shipping, by themselves or with a code. The bag, the checkout and the order use the same function, and the server works it out again when the order is placed. The customer always gets the best set of offers.

### Unfinished checkouts, visits and reviews

- Once a customer writes a right mobile number at checkout, the website keeps what they filled in (`lib/checkouts.js`). An order with the same number takes it away. The link in the shop's WhatsApp message (`/ar/cart?bag=SKU:2,SKU:1`) fills the same bag.
- `lib/visits.js` counts visits: where each came from, the products it opened, and whether it reached the bag, the checkout and an order. It keeps no name, number or internet address, and leaves robots out.
- A review shows on the product's page only after someone shows it in Arena → Website → Reviews.

### Instagram and Facebook

`/feeds/meta.xml` lists every colour and size with its photo, price and stock, for Meta's catalog (Arabic: `/feeds/meta.xml?lang=ar`). Its item numbers are the SKUs the Meta Pixel sends.

### Settings

| Setting | What it is |
|---|---|
| `SITE_URL` | The public address, used for shared links and the sitemap. |
| `SYNC_KEY` | The key the Arena system sends; at least 24 characters. |
| `STORAGE_DIR` | Where the Arena system's data is kept. |
| `SITE_HIDDEN=1` | Keeps the website out of Google whatever the Arena system says. Normally it is opened and hidden from Arena → Website → Connection. |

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
| Checkout | `/en/checkout` |
| Thank you / one order | `/en/order/W-10001?t=…` |
| Track an order | `/en/track` |

- **Shop filters** (`/en/shop`) cover search, collection, size, colour, price, in stock only, and sort. They are kept in the address, so a filtered page can be shared.
- **Product page:** photos, colours, sizes with their stock, size chart, quantity and Add to cart.
- **Cart:** it is kept in the visitor's browser, and prices and stock are read fresh each time.
- **The look** is a line of people on one studio floor. On the home page a visitor taps a person to see the pieces they wear. A photo on a white background shows the model alone on that floor, and any other photo shows whole. This is automatic, for every photo that arrives from Arena: someone photographed from head to shoes joins the row.
- **Addresses without a language:** `/` and any address without `/en` or `/ar` go to the visitor's language. That is the language they chose before, else their browser's.
- **Arabic pages** read right to left.
- **Old Shopify addresses** (`/products/…`, `/collections/…`, `/pages/…`, `/policies/…`, `/search`, `/cart`, …) open the same page here (`lib/shopify.js`). A product address the website doesn't have goes to the closest product, or the shop.
- **Meta Pixel:** when the Arena system sends its ID, the website tells Meta about page views, products viewed, add to cart, checkout started and purchases (in EGP).
- **Conversions API:** with a token too (Arena → Website → Connection), the server tells Meta about each purchase itself, as phones and ad blockers stop many browsers from telling. Both use the order number as the event's ID, so Meta counts an order once. Only on an `https://` address.
- **Orders from ads:** a link with `utm_medium=paid` (as Meta's ads have) is remembered for a week. An order placed in that week goes to Arena with the campaign's number, for Finance → Ads (`lib/ads.js`).

## Run it

Needs Node.js 20.9 or newer.

```
npm install
npm run dev        # http://localhost:3000 while working on it
npm test           # the rules: filters, cart, orders, sync, old addresses, translations
npm run build && npm start   # as it runs on the server
```

Set `SITE_URL` (see `.env.example`) to the website's public address. It is used for links shared on WhatsApp and Facebook, and in the sitemap.

### On shared hosting, without Node

`php/` is the same website for hosting that only runs PHP, such as HostGator's Hatchling plan. The design, words, browser parts and rules are the ones of this project:

```
cd php && npm install && npm run build   # makes php/arena-website.zip, the one file to upload
php -S 127.0.0.1:8090 -t site test/router.php   # to try it here, after the build
```

- `php/site/` — what goes on the hosting. `app/lib/` has the rules, each file the same as the one of its name in `lib/`; `app/pages/` the pages; `app/api.php` the orders, the bag and what Arena calls. `app/` is closed to visitors.
- `php/site/app/lib/messages.php` is only here: the WhatsApp message a customer gets when they order, sent by the website itself once Arena has the messages switched on, and the page its link opens (`/ar/confirm/…`), where they confirm the order or ask to cancel it. Arena collects the answer on the next sync. `WHATSAPP_API_URL` points it at a stand-in for tests.
- `php/client/` — what runs in the browser: the components of `components/`, woken up inside the page PHP wrote.
- `test/php.test.js` puts the same bags, orders, filters and addresses to both versions: **a change to a rule in `lib/` has to be made in `php/site/app/lib/` too**, or it fails. It needs PHP 8 and is skipped without it.

How to put it on the hosting is in [DEPLOY.md](DEPLOY.md#on-shared-hosting-hostgator-hatchling).

## Where things are

- `app/[lang]/…` — the pages.
- `app/api/cart` — what the cart needs: names, prices and stock.
- `app/api/orders` — placing an order, and tracking one.
- `app/api/sync` — what the Arena system calls.
- `proxy.js` — sends addresses without a language to `/en` or `/ar`, and old Shopify addresses to the same page here.
- `components/` — header, footer, product cards, the product page, filters and cart.
- `lib/catalog.js` — the product rules (filters, sorting, stock), used by the pages and the tests.
- `lib/lineup.js` — who stands in the row on the home page, in which order, what they wear, and which photo a piece shows where.
- `lib/cutout.js` — takes the white background out of a photo. Results are kept in `STORAGE_DIR`; `scripts/cutouts.js` makes the missing ones before a build.
- `app/globals.css` — the design.
- `lib/cart.js` — the cart's rules.
- `lib/orders.js` — the order rules (checking, pricing, shipping) and where orders are kept.
- `lib/sync.js` — checks what the Arena system sends.
- `lib/shopify.js` — the Shopify store's old addresses.
- `lib/pixel.js` and `components/MetaPixel.js` — the Meta Pixel.
- `lib/conversions.js` — telling Meta about purchases from the server, and trying again when it doesn't answer. `lib/meta.js` has its token and the marks Meta's ads leave in a browser.
- `deploy/` — setting up the server, updating it, and moving it to a domain (see DEPLOY.md).
- `lib/i18n.js` and `lib/dictionaries/` — the English and Arabic words. A test checks that both have every word.
- `data/` — the sample products and texts, used until phase 2.
