# Putting the website online

The website runs on a small cloud server. The Arena system on the shop PC stays private and sends the website its products, prices, stock and photos.

Do steps 1 to 6 once. After that, step 7 is all an update needs.

## 1. A domain

Buy the name customers will type, e.g. `arenawear.com`, from any domain seller (Namecheap, GoDaddy, Cloudflare, …). It costs about $10–20 a year.

## 2. A server

Create a small cloud server:

| Choose | |
|---|---|
| Image | **Ubuntu 24.04** |
| Size | 2 GB of memory or more. Hetzner CX22 (about €4–5 a month) or DigitalOcean's $12 Droplet both work. |
| Location | Germany or the Netherlands, the closest to Egypt they offer |
| Login | A password, or an SSH key if you have one |

Write down the server's **IPv4 address**, e.g. `91.98.12.34`.

## 3. Point the domain at the server

At your domain seller, open the domain's **DNS** settings and add two records:

| Type | Name | Value |
|---|---|---|
| A | `@` | the server's IPv4 address |
| A | `www` | the server's IPv4 address |

DNS changes can take from a few minutes to an hour to reach everyone.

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

Then, in the console (put your own domain in place of `arenawear.com`):

```
git clone git@github.com:AHMEDHOSSAM2222/arena-wear-website.git /opt/arena-website && bash /opt/arena-website/deploy/setup-server.sh arenawear.com
```

It takes about 5 minutes. It installs what the website needs, builds it, runs it as a service that starts with the server, and turns on `https://`. It finishes by printing the website address and a **key**.

## 5. Connect Arena

In Arena, go to **Website → Connection**:

1. **Website address:** `https://arenawear.com`
2. **Key:** paste the key from step 4.
3. Click **Save**, then **Send everything now**.

The last sync shows "✓ Sent … products". From then on, Arena sends changes by itself every two minutes, and soon after each change in the Website section.

## 6. Hidden until it opens

Until ordering is ready (phase 3), Google is asked to stay away. Anyone with the link can still open the website, so you can check it.

To open it to Google later, run this in the server's console:

```
arena-website-visibility public
```

## 7. Updating the website

When there is a new version, run this in the server's console:

```
arena-website-update
```

What Arena sent (the products, texts and photos) is kept in `/var/lib/arena-website` and survives updates.

## If something is wrong

| What you see | What to do |
|---|---|
| The browser says the site isn't secure, or it doesn't open | Wait for the DNS from step 3, then run `systemctl restart caddy`. |
| Arena says "Wrong key" | Paste the key again, exactly as printed. It is also in `/etc/arena-website.env` on the server, after `SYNC_KEY=`. |
| Arena says "Could not reach the website" | Check the address in Connection (with `https://`) and that the shop PC is online. |
| You want to see the website's log | Run `journalctl -u arena-website -n 100` in the console. |
