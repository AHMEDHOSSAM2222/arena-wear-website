<?php
// Which ad a customer came from (lib/ads.js, lib/meta.js), the product feed
// and the Pixel (lib/feed.js, lib/pixel.js), and telling Meta about each
// purchase from the server (lib/conversions.js).

const AD_COOKIE = 'arena-ad';
const AD_DAYS = 7;
const CLICK_COOKIE = 'arena-click';
const CLICK_DAYS = 90;

// The ad in a link: { campaign, source }, or null when it isn't an ad's.
function adIn(array $q): ?array
{
    $byMark = isset($q['gclid']) ? 'google' : (isset($q['ttclid']) ? 'tiktok' : null);
    if (!preg_match('/^(paid.*|cpc|ppc|cpm|cpv|ads?)$/i', cleanMark($q['utm_medium'] ?? '', 40)) && !$byMark) return null;
    $campaign = cleanMark($q['utm_campaign'] ?? '', 120);
    return [
        // "{{campaign.id}}": an ad whose link was never filled in.
        'campaign' => $campaign !== '' && strpos($campaign, '{{') === false ? $campaign : null,
        'source' => cleanMark($q['utm_source'] ?? '', 60) ?: $byMark,
    ];
}

function adCookie(array $ad): string
{
    return http_build_query(['at' => (string) nowMs(), 's' => $ad['source'] ?? '', 'c' => $ad['campaign'] ?? '']);
}

// The ad the sender of this request tapped in the last week, or null.
function adOf(array $cookies): ?array
{
    $kept = queryOf($cookies[AD_COOKIE] ?? '');
    $at = num($kept['at'] ?? null);
    $now = nowMs();
    if (!is_int($at) || $at <= 0 || $at > $now + 60000 || $now - $at > AD_DAYS * DAY_MS) return null;
    return ['at' => isoTime($at), 'campaign' => cleanMark($kept['c'] ?? '', 120) ?: null, 'source' => cleanMark($kept['s'] ?? '', 60) ?: null];
}

// ---------- Meta's keys and marks ----------
// The tokens are kept apart from the shop's details (keys.json, not site.json),
// which the pages use: they never reach a browser.

// The keys in Arena's message, checked. Null: it sent none (an older Arena).
function checkKeys($raw): ?array
{
    if (!is_array($raw)) return null;
    $token = str($raw['metaToken'] ?? null);
    return ['metaToken' => preg_match('/^[A-Za-z0-9_|.-]{20,600}$/D', $token) ? $token : null, 'whatsapp' => checkWhatsapp($raw['whatsapp'] ?? null)];
}

// The Meta Pixel Arena sent, or null. Not on the host's temporary address:
// trying the website out isn't a visit or a sale.
function metaPixel(): ?string
{
    return isTemporary(hostName()) ? null : readJson('site.json')['metaPixel'] ?? null;
}

// [pixel, token], or null. Only on an https address, for the same reason.
function metaConnection(): ?array
{
    $pixel = metaPixel();
    $token = readJson('keys.json')['metaToken'] ?? null;
    return $pixel && $token && strpos(siteUrl(), 'https://') === 0 ? [$pixel, $token] : null;
}

const FB_MARK = '/^fb\.\d\.\d{10,16}\.[\w.-]{1,500}$/D';

function markAd($mark): string
{
    return explode('.', str($mark), 4)[3] ?? '';
}

// The ad's mark for a link that was tapped, as Meta writes it. Null without
// one, or when it is the one already kept (the page opened again).
function clickMark($fbclid, $kept): ?string
{
    $mark = 'fb.1.' . nowMs() . '.' . str($fbclid);
    return preg_match(FB_MARK, $mark) && markAd($mark) !== markAd($kept) ? $mark : null;
}

// The marks of whoever sends this request: kept with their order until Meta
// has it. Null when Meta isn't told.
function marksOf(array $cookies): ?array
{
    if (!metaConnection()) return null;
    $cookie = fn ($name) => preg_match(FB_MARK, str($cookies[$name] ?? null)) ? $cookies[$name] : null;
    // The last ad tapped; for the same one, the Pixel's own mark.
    [$theirs, $ours] = [$cookie('_fbc'), $cookie(CLICK_COOKIE)];
    $madeAt = fn ($mark) => (int) explode('.', $mark)[2];
    $fbc = $theirs && (!$ours || markAd($ours) === markAd($theirs) || $madeAt($theirs) >= $madeAt($ours)) ? $theirs : $ours;
    $ip = visitorIp();
    return [
        'fbp' => $cookie('_fbp'), 'fbc' => $fbc,
        'ip' => filter_var($ip, FILTER_VALIDATE_IP) ? $ip : null,
        'agent' => cut(utf8($_SERVER['HTTP_USER_AGENT'] ?? ''), 500) ?: null,
    ];
}

// ---------- The Pixel ----------

// A whole order, as the browser tells Meta too (lib/pixel.js).
function purchaseOf(array $order): array
{
    $items = $order['items'];
    return [
        'content_type' => 'product',
        'content_ids' => array_column($items, 'sku'),
        'contents' => array_map(fn ($l) => ['id' => $l['sku'], 'quantity' => $l['quantity'], 'item_price' => $l['price']], $items),
        'num_items' => array_sum(array_column($items, 'quantity')),
        'value' => $order['total'],
        'currency' => 'EGP',
    ];
}

// The Pixel's own loader, word for word as Meta gives it, with the ID.
function pixelLoader($id): string
{
    if (!preg_match('/^\d{5,20}$/D', str($id))) return '';
    return "!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};"
        . "if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;"
        . "t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');"
        . "fbq('init','$id');fbq('track','PageView');";
}

// ---------- Purchases, from the server ----------
// Right after the order where the host allows it, else when Arena next calls.
// When Meta doesn't answer it is tried again (2, 4, 8... minutes later), and
// left after 47 hours: Meta only joins the two when they arrive within 48.

const GIVE_UP_MS = 47 * 60 * 60 * 1000;

function purchaseEvent(array $order): array
{
    $customer = $order['customer'];
    $ads = $order['ads'] ?? [];
    $small = fn ($v) => mb_strtolower(trim(str($v)), 'UTF-8');
    $hashed = fn ($v) => str($v) !== '' ? [hash('sha256', $v)] : null;
    $names = preg_split('/\s+/u', $small($customer['name']));
    return [
        'event_name' => 'Purchase',
        'event_time' => intdiv(timeOf($order['createdAt']), 1000),
        'event_id' => $order['number'],
        'action_source' => 'website',
        'event_source_url' => siteUrl() . "/{$order['lang']}/order/{$order['number']}",
        'user_data' => array_filter([
            'ph' => $hashed("2{$customer['phone']}"), // 01001234567 -> 201001234567
            'fn' => $hashed($names[0]),
            'ln' => count($names) > 1 ? $hashed(end($names)) : null,
            'st' => $hashed(preg_replace('/[^a-z]/', '', $small($customer['governorate']))),
            'country' => $hashed('eg'),
            'client_ip_address' => $ads['ip'] ?? null,
            'client_user_agent' => $ads['agent'] ?? null,
            'fbp' => $ads['fbp'] ?? null,
            'fbc' => $ads['fbc'] ?? null,
        ]),
        'custom_data' => purchaseOf($order) + ['order_id' => $order['number']],
    ];
}

// Sends one. Null when Meta took it, else { message, code, subcode }.
function tellMeta(string $pixel, string $token, array $event): ?array
{
    $base = rtrim(getenv('META_API_URL') ?: 'https://graph.facebook.com', '/');
    $curl = curl_init("$base/v27.0/$pixel/events");
    curl_setopt_array($curl, [
        CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => toJson(['data' => [$event], 'access_token' => $token]),
    ]);
    $answer = curl_exec($curl);
    $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    if ($answer === false) return ['message' => 'The website could not reach Meta', 'code' => null, 'subcode' => null];
    $data = json_decode($answer, true);
    if ($status < 300 && !empty($data['events_received'])) return null;
    $e = $data['error'] ?? [];
    return ['message' => cut(str(($e['error_user_msg'] ?? null) ?: ($e['message'] ?? null) ?: "Meta answered $status"), 300), 'code' => $e['code'] ?? null, 'subcode' => $e['error_subcode'] ?? null];
}

// Sends the purchases that are due. $again: all that wait, now (the token was
// changed). One at a time, so none goes twice.
function sendPurchases(bool $again = false): void
{
    oneAtATime('meta', function () use ($again) {
        global $jsonRead;
        unset($jsonRead['orders/index.json']);
        $connection = metaConnection();
        $now = nowMs();
        foreach (readJson('orders/index.json') ?? [] as $number => $entry) {
            if (empty($entry['ads']['waiting'])) continue;
            $order = findOrder($number);
            $ads = $order['ads'] ?? null;
            if (empty($ads['waiting'])) continue;
            if (!$connection || $now - timeOf($order['createdAt']) > GIVE_UP_MS) {
                setAds($number, $connection ? ['triedAt' => $ads['triedAt'] ?? null, 'problem' => $ads['problem'] ?? null] : null);
                continue;
            }
            $dueAt = !empty($ads['tries']) ? timeOf($ads['triedAt']) + 2 ** $ads['tries'] * 60000 : 0;
            if (!$again && $dueAt > $now) continue;
            $problem = tellMeta($connection[0], $connection[1], purchaseEvent($order));
            setAds($number, $problem ? array_merge($ads, ['tries' => ($ads['tries'] ?? 0) + 1, 'triedAt' => isoTime($now), 'problem' => $problem]) : ['sentAt' => isoTime($now)]);
        }
    }, false);
}

// How it goes, for Arena (Website → Connection): the last 30 days.
function purchasesStatus(): array
{
    $list = [];
    foreach (readJson('orders/index.json') ?? [] as $entry) {
        if (isset($entry['ads']) && nowMs() - timeOf($entry['createdAt']) < 30 * DAY_MS) $list[] = $entry['ads'];
    }
    $at = fn ($a) => $a['sentAt'] ?? $a['triedAt'] ?? '';
    $sent = keep($list, fn ($a) => !empty($a['sentAt']));
    $tried = keep($list, fn ($a) => $at($a) !== '');
    usort($tried, fn ($a, $b) => strcmp($at($b), $at($a)));
    return [
        'on' => metaConnection() !== null,
        'sent' => count($sent),
        'lastSentAt' => $sent ? max(array_column($sent, 'sentAt')) : null,
        'waiting' => count(keep($list, fn ($a) => !empty($a['waiting']))),
        'problem' => $tried[0]['problem'] ?? null,
    ];
}

// ---------- The product feed Meta's catalog reads: /feeds/meta.xml ----------

function metaFeed(array $catalog, array $site, string $base, string $lang): string
{
    $xml = fn ($v) => str_replace(['&', '<', '>'], ['&amp;', '&lt;', '&gt;'], preg_replace('/[\x00-\x08\x0b\x0c\x0e-\x1f]/', '', str($v)));
    $egp = fn ($n) => number_format($n, 2, '.', '') . ' EGP';
    // Meta reads JPG and PNG.
    $photo = fn ($url) => $base . (substr($url, -5) === '.webp' ? resizedUrl($url, 1080, 'jpg') : $url);
    $rows = [];
    foreach ($catalog['products'] as $p) {
        $name = pick($p['name'], $lang);
        $description = cut(trim(preg_replace('/\s+/u', ' ', pick($p['description'] ?? '', $lang) ?: $name)), 5000);
        foreach ($p['variants'] as $v) {
            $photos = photosFor($p, $v['color']);
            if (!$photos) continue;
            $price = variantPrice($p, $v);
            $before = num($p['compareAtPrice'] ?? null);
            $before = $before > $price ? $before : null;
            $item = [
                ['id', $v['sku']], ['item_group_id', $p['slug']], ['title', $name], ['description', $description],
                ['link', "$base/$lang/products/{$p['slug']}"], ['image_link', $photo($photos[0])],
            ];
            foreach (array_slice($photos, 1, 9) as $url) $item[] = ['additional_image_link', $photo($url)];
            array_push($item, ['availability', $v['stock'] > 0 ? 'in stock' : 'out of stock'], ['condition', 'new'], ['brand', 'Arena Wear'], ['price', $egp($before ?? $price)]);
            if ($before) $item[] = ['sale_price', $egp($price)];
            array_push($item, ['color', pick(colorOf($catalog, $v['color'])['name'], $lang)], ['size', $v['size']]);
            $rows[] = '<item>' . implode('', array_map(fn ($i) => "<g:$i[0]>" . $xml($i[1]) . "</g:$i[0]>", $item)) . '</item>';
        }
    }
    $title = $xml($site['name'] ?? 'Arena Wear');
    return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<rss xmlns:g=\"http://base.google.com/ns/1.0\" version=\"2.0\"><channel>\n"
        . "<title>$title</title><link>" . $xml($base) . "</link><description>$title</description>\n" . implode("\n", $rows) . "\n</channel></rss>\n";
}
