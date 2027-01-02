# Putting the website online

The website runs on a small cloud server. The Arena system on the shop PC stays private and sends the website its products, prices, stock and photos.

The domain Shopify uses now moves to the new website. The Shopify store keeps running until the new website has been checked:

1. The new website is set up at a test address first, e.g. `new.arenawear.com`.
2. Once everything works there, the domain is switched to it, in a few minutes, at a quiet hour.

Do steps 1 to 8 once. After that, step 10 is all an update needs.

**An empty domain, not the one Shopify uses** (to try the website online first, e.g. a domain at HostGator): do step 2, then [the steps for an empty domain](#an-empty-domain) at the end.

**A Windows server you already have:** see [On a Windows server of your own](#on-a-windows-server-of-your-own) in place of steps 2 to 5.

**Shared hosting such as HostGator's Hatchling plan:** see [On shared hosting](#on-shared-hosting-hostgator-hatchling) in place of steps 2 to 5. The website then stays on whatever happens to the shop's own server.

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
| Size | 2 GB of memory or more. DigitalOcean's $12 a month Droplet, or Hetzner's CX23 (about €6 a month, when they have one free), both work. |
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

Paste this, with your own address at the end:

```
apt-get update && apt-get install -y git && git clone https://github.com/AHMEDHOSSAM2222/arena-wear-website.git /opt/arena-website && bash /opt/arena-website/deploy/setup-server.sh new.arenawear.com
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

On the shop PC, `update-arena-wear.cmd` keeps updating Arena. It no longer starts the test copy of the website there, so Arena stays connected to this one.

What Arena sent is kept in `/var/lib/arena-website` and survives updates: the products, texts and photos, and the website's orders.

## 11. Safe by itself

The server looks after itself:

- **Security updates:** Ubuntu's security updates install every day. When one needs a restart, the server restarts at 02:00 server time (4–5 in the morning in Egypt), and the website is back within a minute.
- **Password guessing:** anyone who gets the SSH password wrong 5 times in 10 minutes is shut out for an hour.
- **Firewall:** only SSH and the website (`http`, `https`) are open.
- **The website itself** runs as a user of its own that can't change the server. Arena's key is needed for everything Arena sends or collects, prices and stock are checked again on the server for each order, and the same visitor can only order, track or write reviews so often.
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

## On a Windows server of your own

Instead of a cloud server (step 2), the website can run on a Windows server you already have, the one Arena is on included. `deploy\windows\website-online.cmd` does there what `setup-server.sh` does on Ubuntu.

**What it needs**

- Windows Server 2016 or newer, or Windows 10 or 11, always on. When it or its internet is off, the website is too.
- An internet line with its own fixed address (a static IP), or the domain stops reaching the server when the address changes.
- Port 443 not used by another program. Port 80 may be (WAMP, XAMPP, IIS): see [Another website on the server](#another-website-on-the-server).
- Node.js (LTS) and Git. A server with Arena has both.

**Steps**

1. **Point the domain at the server.** In the domain's DNS, set the A records `@` and `www` to the server's address on the internet. At HostGator, see step 2 of [An empty domain](#an-empty-domain).
   A line with several addresses can go out with one and come in with another: use the one that reaches the server from outside. `curl https://api.ipify.org` on the server only shows the one it goes out with.
2. **On the router, forward TCP ports 80 and 443** of that address to the server's address in the shop (e.g. `192.168.1.20`). No other port: not Arena's (4000), not MySQL's (3306), not Remote Desktop (3389). If port 3000 was opened to try the website, close it.
3. **Get the website.** With Arena on the server, it is already next to it once `website-test.cmd` ran there; run `update-arena-wear.cmd` to have its newest version. Without Arena, in a Command Prompt:

   ```
   git clone https://github.com/AHMEDHOSSAM2222/arena-wear-website.git C:\arena-wear\arena-wear-website
   ```
4. **Double-click `arena-wear-website\deploy\windows\website-online.cmd`**, choose **Yes**, and type the domain. It builds the website, runs it in the background, gets the `https://` certificate, opens the Windows firewall for the website alone, and connects Arena when it is on the same server. Otherwise it prints the address and key for Arena → Website → Connection.
5. **Open the domain on a phone with its Wi-Fi off**, then go on with step 6 above.

If `https://` doesn't open yet, the file says what to check. Run it again after that.

### Another website on the server

When another program has port 80, it keeps it and isn't touched. This website takes port 8080 for `http://` instead (or 8088, or 8880; the file says which), and port 443 as always. On the router:

| From outside, on the domain's address | To the server |
|---|---|
| TCP 443 | port 443 |
| TCP 80 | port 8080 |

With port 443 alone the website opens at `https://` already; port 80 is for those who type the address without it. If people use the other program through port 80 of the same address, don't take it from them: give the domain another address of the line, if it has several.

Don't pass the other program's visitors through this website's Caddy. WAMP and XAMPP open tools such as phpMyAdmin to anyone who seems to come from the server itself.

**Afterwards**

- It starts with Windows by itself, with no window to keep open.
- To update it, run `update-arena-wear.cmd`, or the same file again. The website is closed for a few minutes while it updates.
- To change the domain: `website-online.cmd arenawear.com`. To take the website off the server: `website-online.cmd remove`.
- What it says is in `C:\ProgramData\ArenaWebsite\logs`.

**Safety.** The website runs as Windows' "Local Service", which has no rights over the server and can't open Arena's folder. It is still on the same computer as Arena, so a server of its own is the safer place once the website is busy. Keep Windows Update on.

## On shared hosting (HostGator Hatchling)

Shared hosting runs PHP, not Node.js, so it gets the website's PHP version (`php/`): the same pages, prices and orders. The website is on the host's servers around the clock. Arena stays on the shop's server and connects out to it, so no port is opened there; while the shop's server is off, orders wait on the website and come into Arena when it is back.

**What it needs:** PHP 8.0 or newer with GD (WebP) and mbstring, and Apache with `.htaccess`. Hatchling has them. The file to upload is `php/arena-website.zip` (`cd php && npm install && npm run build`).

**Steps**

1. **Look first at what is in the website's folder.** cPanel → **Domains** shows the folder of each domain (`public_html`, or one inside it such as `public_html/website_1a2b`). If there are files in it that are needed, move them out first: a file of the same name (`index.php`, `.htaccess`) is replaced.
2. **PHP 8.3:** cPanel → **MultiPHP Manager** → tick the domain → **PHP 8.3** → **Apply**.
3. **Upload:** cPanel → **File Manager** → the website's folder → **Upload** → `arena-website.zip`. Then select it there → **Extract**, and delete the zip.
4. **Open the address.** Before the domain points here, use the host's temporary one (`….temporary.site`, in the hosting's own page). The website shows sample products until Arena is connected.
5. **The key:** in File Manager, one step above `public_html`, the folder `arena-website-data` was made by the first visit. Its `KEY.txt` → **View** has the key.
6. **Connect Arena:** if the website ran on Arena's own server before (`website-online.cmd`), take it off first with `website-online.cmd remove`: it makes that server open the domain at itself. Then Arena → **Website** → **Connection**: the address (with `https://`) and the key → **Save** → **Send everything now**. The first time takes a few minutes, for the photos.
7. **Check everything** (step 6 above) at the temporary address, an order included.
8. **The domain:** in cPanel → **Zone Editor**, the A records `@` and `www` back to the hosting's own address (cPanel shows it as *Shared IP Address*). cPanel → **SSL/TLS Status** → **Run AutoSSL** gets the `https://` certificate. Then change the address in Arena → Website → Connection to the domain.

**Afterwards**

- **To update it:** upload the new `arena-website.zip` to the same folder and **Extract** again. Orders and products aren't in that folder, so they stay.
- **`arena-website-data` is the website's memory**: the orders, products, photos and the key. Never delete it. Arena takes a backup of the orders every night, and **Website → Connection** puts it back on an empty website.
- Small photos are made by the website and kept in `img`, next to `index.php`. That folder may be deleted; they are made again.
- At the temporary address the website stays hidden from Google and tells Meta nothing.
- What went wrong, if something did, is in cPanel → **Errors**, or `error_log` in the website's folder.

## An empty domain

For a domain that has no website on it yet, such as one at HostGator. The shop's own domain and the Shopify store aren't touched.

With a hosting plan at HostGator, the website can go on it: see [On shared hosting](#on-shared-hosting-hostgator-hatchling). The steps here are for the domain at HostGator and the website on the server from step 2 (HostGator's own VPS runs AlmaLinux, which `setup-server.sh` isn't made for).

1. **Create the server** (step 2) and write down its IPv4 address.
2. **Point the domain at it.** In HostGator, open the domain's DNS. With a hosting plan that is cPanel → **Zone Editor** → **Manage** beside the domain. Without one, it is in the domain's own settings. Set these two records, changing the ones that are already there:

   | Type | Name | Value |
   |---|---|---|
   | A | `@` (or the domain itself) | the server's IPv4 address |
   | A | `www` | the server's IPv4 address |

   If `www` is a CNAME, delete it first. If `@` or `www` has an AAAA record, delete that too. Leave MX and TXT as they are.
3. **Wait** until the domain reaches the server, from a few minutes to a few hours.
4. **Set the website up** with the command in step 4, with the domain at its end in place of `new.arenawear.com`.
5. **Connect Arena** (step 5) with `https://` and the domain, and the key it printed.
6. **Check everything** (step 6). Until you open it (step 8), Google is asked to stay away.

To move it to the shop's own domain later, do step 7: the server, the products and the orders stay as they are.
