# Putting the website online

The website runs on a small cloud server. The Arena system on the shop PC stays private and sends the website its products, prices, stock and photos.

The domain Shopify uses now moves to the new website. The Shopify store keeps running until the new website has been checked:

1. The new website is set up at a test address first, e.g. `new.arenawear.com`.
2. Once everything works there, the domain is switched to it, in a few minutes, at a quiet hour.

Do steps 1 to 8 once. After that, step 10 is all an update needs.

In the steps below, put your own domain in place of `arenawear.com`.

## 1. Find where the domain's DNS is managed

In Shopify admin, go to **Settings → Domains** and click the domain.

- **Bought through Shopify** ("Managed by Shopify"): its DNS is changed in Shopify. Open **Domain settings → Edit DNS settings**. You can edit the records there, but not delete the main A record.
- **Bought elsewhere** (GoDaddy, Namecheap, Cloudflare, …) and connected to Shopify: its DNS is changed at that company, in the domain's **DNS** settings.

This place is called "the DNS settings" below. Before changing anything, take a screenshot of the records there.

## 2. A server

Create a small cloud server:

| Choose | |
|---|---|
| Image | **Ubuntu 24.04** |
| Size | 2 GB of memory or more. Hetzner CX22 (about €4–5 a month) or DigitalOcean's $12 Droplet both work. |
| Location | Germany or the Netherlands, the closest to Egypt they offer |
| Login | A password, or an SSH key if you have one |

Write down the server's **IPv4 address**, e.g. `91.98.12.34`.

## 3. The test address

In the DNS settings, add one record. Leave every other record as it is.

| Type | Name | Value |
|---|---|---|
| A | `new` | the server's IPv4 address |

The Shopify store isn't affected. It can take from a few minutes to an hour for `new.arenawear.com` to reach the server.

## 4. Get the website onto the server

Open the server's **console**. At Hetzner it is the `>_` button; at DigitalOcean it is **Access → Launch Droplet Console**. You are signed in as `root`.

First, paste this. It makes a key that lets the server read the website from GitHub, and prints it:

```
apt-get update && apt-get install -y git && ssh-keygen -t ed25519 -N "" -f ~/.ssh/id_ed25519 && ssh-keyscan github.com >> ~/.ssh/known_hosts && cat ~/.ssh/id_ed25519.pub
```

Copy the line it prints, which starts with `ssh-ed25519`. On GitHub, add it to the website's repository:

1. Open **arena-wear-website**, then **Settings → Deploy keys → Add deploy key**.
2. Use "Website server" as the title and paste the line as the key.
3. Leave **Allow write access** off, then click **Add key**.

Then, in the console:

```
git clone git@github.com:AHMEDHOSSAM2222/arena-wear-website.git /opt/arena-website && bash /opt/arena-website/deploy/setup-server.sh new.arenawear.com
```

It takes about 5 minutes. It:

- installs what the website needs and builds it;
- runs the website as a service that starts with the server;
- turns on `https://`;
- keeps the server safe (see step 11).

It finishes by printing the website address and a **key**.

## 5. Connect Arena

In Arena, go to **Website → Connection**:

1. **Website address:** `https://new.arenawear.com`
2. **Key:** paste the key from step 4.
3. Click **Save**, then **Send everything now**.

The last sync shows "✓ Sent … products". From then on, Arena sends changes by itself every two minutes, and soon after each change in the Website section.

## 6. Check everything at the test address

The website is hidden from Google until you open it (step 8), so you can check it in peace:

- **Products:** photos, prices and sizes, in English and Arabic, on a phone and a computer.
- **Arena → Website → Shipping and Texts:** the shipping prices, the InstaPay address, About, and the policies.
- **An order:** place a test order (cash on delivery). Check it arrives in Arena's Orders, then cancel it there.
- **Old Shopify links:** open a few of them with the test address in front, e.g. `https://new.arenawear.com/products/<the Shopify address>`. Each should open the same product.
  - Product and collection addresses work when the product or collection has the **same web address** as on Shopify. Set it in Arena → Website → the product → **Web address**; Shopify shows it as the last part of the product's link.
  - An address the website doesn't have goes to the closest product, or the shop.
- **Meta Pixel** (optional): paste its ID in Arena → Website → Connection. The **Meta Pixel Helper** extension for Chrome shows its events on the website. Orders you place while testing count as sales in Meta, so you may prefer to add it when the website opens.
- **Conversions API** (optional, with the Pixel): paste the token from Meta Events Manager → the Pixel → Settings in the same place, so the server tells Meta about purchases the browsers don't. **Send a test** there shows in Meta under **Test events**.

## 7. Switch the domain

Choose a quiet hour. The switch takes a few minutes; the website can be unreachable for up to an hour while the change spreads.

1. **In the DNS settings**, change these two records to the server's IPv4 address:

   | Record | Was (Shopify) | Becomes |
   |---|---|---|
   | A `@` | `23.227.38.65` | the server's IPv4 address |
   | `www` | CNAME `shops.myshopify.com` | an A record with the server's IPv4 address |

   - If an **AAAA** record exists for `@` or `www`, delete it.
   - Don't touch the other records (**MX**, **TXT**, …). They are your email and the checks Google and Meta made on the domain.
   - Leave the domain in Shopify: don't remove it, and don't cancel it.
2. **Wait** 10 to 60 minutes.
3. **In the server's console:**

   ```
   arena-website-domain arenawear.com
   ```

   It gets the `https://` certificate for the domain and rebuilds the website for it. Run it again if `www` didn't point at the server yet; it says so.
4. **In Arena → Website → Connection**, set the website address to `https://arenawear.com`, then click **Save** and **Send everything now**.
5. **Open** `https://arenawear.com` and an old Shopify link.

The test address stops working; you can delete the `new` record.

## 8. Open the website

In Arena → **Website → Connection**, click **Open the website**. Google can then find it. **Hide it from Google** undoes this. Either way, anyone with the link can open the website and order.

Then:

- **Google Search Console** (search.google.com/search-console): add the domain, and under **Sitemaps** submit `https://arenawear.com/sitemap.xml`.
- **Meta:** the domain stays verified when it was verified with a DNS TXT record. If it was verified through the Shopify theme, verify it again with a DNS TXT record, in Meta Business Settings → Brand safety → Domains.

## 9. Shopify, afterwards

Keep the Shopify plan for a week or two, until you're sure. Then:

- **Domain bought through Shopify:** transfer it to another domain company **before** closing the store, or it can't move later. In Shopify, open the domain, then **Domain settings → Transfer to another provider**. Its renewal is charged until it moves.
- **Domain bought elsewhere:** nothing to do.

## 10. Updating the website

When there is a new version, run this in the server's console:

```
arena-website-update
```

What Arena sent is kept in `/var/lib/arena-website` and survives updates: the products, texts and photos, and the website's orders.

## 11. Safe by itself

The server looks after itself:

- **Security updates:** Ubuntu's security updates install every day. When one needs a restart, the server restarts at 02:00 server time (4–5 in the morning in Egypt), and the website is back within a minute.
- **Password guessing:** anyone who gets the SSH password wrong 5 times in 10 minutes is shut out for an hour.
- **Firewall:** only SSH and the website (`http`, `https`) are open.
- **Backups:** every night Arena keeps a copy of the website's orders on the shop PC, with its own backups (Website → Connection lists them). On a new server:
  1. Do steps 2 to 5, or 7 to point the domain at it.
  2. Click **Put the newest back on the website** in Website → Connection.

  New orders are always numbered after the last one Arena has.
- **Down alerts:** if Arena can't reach the website for 10 minutes, everyone in Arena gets a notification, and another one when it is back.

## If something is wrong

| What you see | What to do |
|---|---|
| The browser says the site isn't secure, or it doesn't open | Wait for the DNS (step 3 or 7), then run `arena-website-domain` with the domain again. |
| Arena says "Wrong key" | Paste the key again, exactly as printed. It is also in `/etc/arena-website.env` on the server, after `SYNC_KEY=`. |
| Arena says "Could not reach the website" | Check the address in Connection (with `https://`) and that the shop PC is online. |
| An old Shopify link opens the wrong product | Give the product the same web address as on Shopify (step 6). |
| You want to see the website's log | Run `journalctl -u arena-website -n 100` in the console. |
