<?php
// What visitors leave behind besides orders: started checkouts, reviews, and
// the visits themselves. Arena collects all three.

const VISIT_ID = '/^[a-z0-9-]{16,40}$/iD';

function jsonFiles(string $folder): array
{
    return keep(@scandir(storageDir() . "/$folder") ?: [], fn ($n) => substr($n, -5) === '.json');
}

function readFileIn(string $folder, string $name): ?array
{
    $text = @file_get_contents(storageDir() . "/$folder/$name");
    return $text === false ? null : json_decode($text, true);
}

// ---------- How often ----------

// The visitor's address. A host's own proxy or Cloudflare stands between on
// some hosts, and says who it was.
function visitorIp(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    $outside = filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE);
    if ($outside && !fromCloudflare($ip)) return $ip;
    if ($outside && !empty($_SERVER['HTTP_CF_CONNECTING_IP'])) return $_SERVER['HTTP_CF_CONNECTING_IP'];
    $hops = array_reverse(array_map('trim', explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '')));
    return findWhere($hops, fn ($hop) => filter_var($hop, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) && !fromCloudflare($hop)) ?? ($ip ?: 'local');
}

// Cloudflare's own addresses (cloudflare.com/ips).
function fromCloudflare(string $ip): bool
{
    $ranges = ['173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22', '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32'];
    $address = @inet_pton($ip);
    foreach ($address === false ? [] : $ranges as $range) {
        [$start, $bits] = explode('/', $range);
        $start = inet_pton($start);
        if (strlen($start) !== strlen($address)) continue;
        $bytes = intdiv((int) $bits, 8);
        $rest = $bits % 8;
        if (strncmp($start, $address, $bytes) !== 0) continue;
        if (!$rest || (ord($start[$bytes]) >> (8 - $rest)) === (ord($address[$bytes]) >> (8 - $rest))) return true;
    }
    return false;
}

// Whether one visitor did this too often in ten minutes, so nobody fills the
// website's storage or guesses codes. Counted by their address, or by $who.
function tooMany(string $what, int $limit, ?string $who = null): bool
{
    $dir = storageDir() . '/limits';
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    if (random_int(1, 300) === 1) foreach (glob("$dir/*") ?: [] as $old) if (@filemtime($old) < time() - 1200) @unlink($old);
    $file = @fopen("$dir/$what-" . substr(hash('sha256', $who ?? visitorIp()), 0, 32), 'c+');
    if (!$file) return false;
    flock($file, LOCK_EX);
    $now = time();
    $times = keep(array_map('intval', explode(' ', (string) stream_get_contents($file))), fn ($t) => $t > $now - 600);
    $over = count($times) >= $limit;
    if (!$over) {
        $times[] = $now;
        rewind($file);
        ftruncate($file, 0);
        fwrite($file, implode(' ', $times));
    }
    fclose($file);
    return $over;
}

// ---------- Checkouts that were started ----------
// Once a customer has written their mobile number, what they have so far is
// kept (checkouts/<id>.json), and goes when the order is placed.

const QUIET_MS = 30 * 60 * 1000;
const CHECKOUT_KEEP_MS = 30 * 24 * 60 * 60 * 1000;
const MOST_CHECKOUTS = 5000;

// Keeps what the customer has so far; null (nothing kept) without a usable
// number or without a piece the shop sells.
function saveCheckout(array $catalog, array $site, array $input): ?array
{
    $id = str($input['id'] ?? null);
    $phone = normalizePhone($input['phone'] ?? null);
    if (!preg_match(VISIT_ID, $id) || !$phone) return null;
    $items = [];
    foreach (array_slice(is_array($input['items'] ?? null) ? $input['items'] : [], 0, 20) as $l) {
        $quantity = num($l['quantity'] ?? null);
        $sku = $l['sku'] ?? null;
        if (!is_int($quantity) || $quantity < 1 || $quantity > 20 || some($items, fn ($x) => $x['sku'] === $sku)) continue;
        [$p, $v] = pieceBySku($catalog, $sku);
        if (!$p) continue;
        $color = colorOf($catalog, $v['color'])['name'];
        $items[] = [
            'sku' => $v['sku'], 'slug' => $p['slug'], 'name' => pick($p['name'], 'en'), 'nameAr' => pick($p['name'], 'ar'),
            'colorName' => pick($color, 'en'), 'colorNameAr' => pick($color, 'ar'), 'size' => $v['size'], 'quantity' => $quantity, 'price' => variantPrice($p, $v),
        ];
    }
    if (!$items) return null;
    $before = readFileIn('checkouts', "$id.json");
    if (!$before && count(jsonFiles('checkouts')) >= MOST_CHECKOUTS) return null;
    $offers = $site['offers'] ?? [];
    $bag = priceBag($items, automaticOffers($offers), !empty($input['code']) ? offerByCode($offers, $input['code']) : null);
    $governorate = findWhere($site['shipping'] ?? [], fn ($g) => $g['name']['en'] === ($input['governorate'] ?? null));
    $checkout = [
        'id' => $id, 'phone' => $phone, 'name' => cleanLine($input['name'] ?? null, 120), 'governorate' => $governorate['name']['en'] ?? null, 'area' => cleanLine($input['area'] ?? null, 120),
        'lang' => ($input['lang'] ?? null) === 'ar' ? 'ar' : 'en', 'items' => $items, 'total' => $bag['total'],
        'startedAt' => $before['startedAt'] ?? isoTime(), 'changedAt' => isoTime(),
    ];
    writeFile(storageDir() . "/checkouts/$id.json", toJson($checkout));
    return $checkout;
}

// The order was placed: nothing is unfinished.
function finishCheckout(?string $id): void
{
    if ($id && preg_match(VISIT_ID, $id)) @unlink(storageDir() . "/checkouts/$id.json");
}

// The ones left alone for half an hour and changed since $since (the last
// Arena has), oldest first. Those older than a month go.
function unfinishedCheckouts($since, int $limit = 200): array
{
    $after = timeOf($since) ?? 0;
    $now = nowMs();
    $out = [];
    foreach (jsonFiles('checkouts') as $name) {
        $c = readFileIn('checkouts', $name);
        $changed = timeOf($c['changedAt'] ?? null);
        if ($changed === null) continue;
        if ($now - $changed > CHECKOUT_KEEP_MS) { finishCheckout($c['id']); continue; }
        if ($changed > $after && $now - $changed >= QUIET_MS) $out[] = $c;
    }
    usort($out, fn ($a, $b) => strcmp($a['changedAt'], $b['changedAt']));
    return array_slice($out, 0, $limit);
}

// ---------- Reviews ----------
// What customers write waits here (reviews/<id>.json) until Arena collects
// it; the shop reads it there and shows it, and it comes back with the shop's
// details. Nothing shows before that.

function saveReview(array $catalog, array $input): array
{
    $errors = [];
    $product = productBySlug($catalog, str($input['slug'] ?? null));
    if (!$product) $errors['slug'] = 'slug';
    $stars = num($input['stars'] ?? null);
    if (!is_int($stars) || $stars < 1 || $stars > 5) $errors['stars'] = 'stars';
    $name = cleanLine($input['name'] ?? null, 60);
    if (mb_strlen($name) < 2) $errors['name'] = 'name';
    $text = cleanText($input['text'] ?? null, 1000);
    if (mb_strlen($text) < 3) $errors['text'] = 'text';
    $phone = !empty($input['phone']) ? normalizePhone($input['phone']) : null;
    if (!empty($input['phone']) && !$phone) $errors['phone'] = 'phone';
    if ($errors) throw new Refused('Some details are missing or not right', 400, ['errors' => $errors]);
    if (count(jsonFiles('reviews')) >= 2000) throw new RuntimeException('Too many reviews are waiting');
    $review = [
        'id' => bin2hex(random_bytes(12)), 'slug' => $product['slug'], 'productName' => $product['name']['en'],
        'stars' => $stars, 'name' => $name, 'text' => $text, 'phone' => $phone, 'lang' => ($input['lang'] ?? null) === 'ar' ? 'ar' : 'en', 'writtenAt' => isoTime(),
    ];
    writeFile(storageDir() . "/reviews/{$review['id']}.json", toJson($review));
    return $review;
}

// The ones Arena doesn't have yet, oldest first; gone once it says it has them.
function reviewsForArena(int $limit = 100): array
{
    $list = array_values(array_filter(array_map(fn ($n) => readFileIn('reviews', $n), jsonFiles('reviews'))));
    usort($list, fn ($a, $b) => strcmp($a['writtenAt'], $b['writtenAt']));
    return array_slice($list, 0, $limit);
}

function removeReviews($ids): int
{
    $done = 0;
    foreach (is_array($ids) ? $ids : [] as $id) {
        if (is_string($id) && preg_match('/^[a-f0-9]{24}$/D', $id) && @unlink(storageDir() . "/reviews/$id.json")) $done++;
    }
    return $done;
}

// ---------- Visits ----------
// lib/visits.js says what is kept: each event is a line of the day's file,
// visits/2027-01-31.jsonl. Nothing says who the visitor is.

const DAY_MS = 24 * 60 * 60 * 1000;
const VISITS_KEEP_DAYS = 60;
const MAX_VISITS_FILE = 25 * 1024 * 1024;

// Programs, not people: search engines, link previews, monitors.
function isBot(string $agent): bool
{
    return $agent === '' || preg_match('/bot|crawl|spider|slurp|preview|facebookexternalhit|facebookcatalog|whatsapp\/|telegram|headless|lighthouse|pingdom|uptime|curl|wget|python|node-fetch|axios|okhttp|java\/|go-http/i', $agent);
}

function deviceOf(string $agent): string
{
    if (preg_match('/ipad|tablet|(android(?!.*mobile))/i', $agent)) return 'tablet';
    return preg_match('/mobi|iphone|ipod|android/i', $agent) ? 'phone' : 'computer';
}

const SOURCES = [
    'Instagram' => '/instagram|^ig$/i', 'Facebook' => '/facebook|^fb$|^meta$|messenger/i', 'TikTok' => '/tiktok|bytedance|musical_ly|trill/i',
    'WhatsApp' => '/whatsapp|^wa\.me$/i', 'Snapchat' => '/snapchat/i', 'YouTube' => '/youtube|youtu\.be/i', 'X' => '/twitter|^t\.co$|^x\.com$/i',
    'Google' => '/google/i', 'Bing' => '/bing/i',
];

function knownSource(string $text): ?string
{
    foreach (SOURCES as $name => $pattern) if (preg_match($pattern, $text)) return $name;
    return null;
}

// The parts of "?a=1&b=2", the first of each name, as the browser reads them.
function queryOf($query): array
{
    $out = [];
    foreach (explode('&', ltrim(cut(str($query), 2000), '?')) as $part) {
        if ($part === '') continue;
        [$key, $value] = explode('=', $part, 2) + [1 => ''];
        $out[urldecode($key)] ??= urldecode($value);
    }
    return $out;
}

function cleanMark($v, int $max): string
{
    return cut(trim(preg_replace('/[\x00-\x1f\x7f]/', ' ', utf8(str($v)))), $max);
}

// Where a visit came from: the apps' own browsers say who they are, then what
// the link says, then the page before. Another website is named by its address.
function sourceOf(string $agent, string $referrer, $query, string $host): string
{
    $q = queryOf($query);
    $utm = cleanMark($q['utm_source'] ?? '', 60);
    if (preg_match('/instagram/i', $agent)) return 'Instagram';
    if (preg_match('/FBAN|FBAV|FB_IAB/', $agent)) return 'Facebook';
    if (preg_match('/tiktok|bytedance|musical_ly|trill/i', $agent)) return 'TikTok';
    if (preg_match('/snapchat/i', $agent)) return 'Snapchat';
    if ($utm !== '') return knownSource($utm) ?? mb_strtolower($utm, 'UTF-8');
    if (isset($q['ttclid'])) return 'TikTok';
    if (isset($q['gclid'])) return 'Google';
    $from = preg_replace('/^www\./', '', strtolower((string) parse_url($referrer, PHP_URL_HOST)));
    if ($from !== '' && $from !== preg_replace('/^www\./', '', explode(':', $host)[0])) return knownSource($from) ?? cut($from, 80);
    return isset($q['fbclid']) ? 'Facebook' : 'Direct';
}

function visitDays(): array
{
    $days = [];
    foreach (@scandir(storageDir() . '/visits') ?: [] as $name) if (preg_match('/^(\d{4}-\d\d-\d\d)\.jsonl$/D', $name, $m)) $days[] = $m[1];
    return $days;
}

function addVisitLine(array $event): bool
{
    $dir = storageDir() . '/visits';
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    $file = "$dir/" . gmdate('Y-m-d', intdiv($event['t'], 1000)) . '.jsonl';
    $size = @filesize($file);
    if ($size > MAX_VISITS_FILE) return false;
    // Once a day (its first event): the files Arena has had for two months go.
    if ($size === false) foreach (visitDays() as $day) if ($day < gmdate('Y-m-d', time() - VISITS_KEEP_DAYS * 86400)) @unlink("$dir/$day.jsonl");
    return file_put_contents($file, toJson($event) . "\n", FILE_APPEND | LOCK_EX) !== false;
}

// One event from a browser.
function recordVisit(array $body, string $agent, string $host): bool
{
    [$s, $v] = [str($body['s'] ?? null), str($body['v'] ?? null)];
    if (!preg_match(VISIT_ID, $s) || !preg_match(VISIT_ID, $v) || isBot($agent)) return false;
    $path = str($body['path'] ?? null);
    $event = ['t' => nowMs(), 's' => $s, 'v' => $v, 'e' => $body['e'] ?? null];
    if ($event['e'] === 'p') {
        if (preg_match('/^\/(?:en|ar)\/products\/([a-z0-9-]{1,100})$/D', $path, $m)) $event['x'] = $m[1];
    } elseif ($event['e'] === 'a') {
        [$product] = pieceBySku(catalog(), cleanMark($body['sku'] ?? null, 100));
        if (!$product) return false;
        $event['x'] = $product['slug'];
    } elseif ($event['e'] !== 'c') return false;
    if (($body['first'] ?? null) === true) {
        $event['src'] = sourceOf($agent, cleanMark($body['referrer'] ?? null, 500), $body['query'] ?? null, $host);
        $campaign = cleanMark(queryOf($body['query'] ?? null)['utm_campaign'] ?? '', 120);
        if ($campaign !== '') $event['cmp'] = $campaign;
        $event['d'] = deviceOf($agent);
        $event['g'] = preg_match('/^\/ar(\/|$)/', $path) ? 'ar' : 'en';
    }
    return addVisitLine($event);
}

// The order a visit ended in, written down by the website itself.
function recordOrder($visit, string $number): bool
{
    [$s, $v] = [str($visit['s'] ?? null), str($visit['v'] ?? null)];
    if (!preg_match(VISIT_ID, $s) || !preg_match(VISIT_ID, $v)) return false;
    return addVisitLine(['t' => nowMs(), 's' => $s, 'v' => $v, 'e' => 'o', 'x' => $number]);
}

// The visits with something new since $since (the last Arena has), each
// whole, in the order they last did something.
function visitsSince($since, int $limit = 1000): array
{
    $after = timeOf($since) ?? 0;
    $from = $after ? gmdate('Y-m-d', intdiv($after - DAY_MS, 1000)) : '';
    $visits = [];
    foreach (visitDays() as $day) {
        if ($day < $from) continue;
        $file = fopen(storageDir() . "/visits/$day.jsonl", 'r');
        while (($line = fgets($file)) !== false) {
            $e = json_decode($line, true);
            if (!isset($e['s'], $e['t'])) continue; // half a line: the power went out
            $visit = $visits[$e['s']] ?? ['id' => $e['s'], 'visitor' => $e['v'], 'startedAt' => $e['t'], 'lastAt' => $e['t'], 'source' => null, 'campaign' => null, 'device' => null, 'lang' => null, 'pages' => 0, 'viewed' => [], 'added' => [], 'inBag' => false, 'atCheckout' => false, 'order' => null];
            $visit['lastAt'] = max($visit['lastAt'], $e['t']);
            if (!empty($e['src']) && !$visit['source']) {
                $visit = array_merge($visit, ['source' => $e['src'], 'campaign' => $e['cmp'] ?? null, 'device' => $e['d'] ?? null, 'lang' => $e['g'] ?? null]);
            }
            $x = $e['x'] ?? null;
            if ($e['e'] === 'p') {
                $visit['pages']++;
                if ($x && !in_array($x, $visit['viewed'], true) && count($visit['viewed']) < 100) $visit['viewed'][] = $x;
            } elseif ($e['e'] === 'a') {
                $visit['inBag'] = true;
                if (!in_array($x, $visit['added'], true) && count($visit['added']) < 100) $visit['added'][] = $x;
            } elseif ($e['e'] === 'c') {
                $visit['atCheckout'] = true;
                $visit['inBag'] = true; // filled on an earlier visit, or by a link
            } elseif ($e['e'] === 'o') $visit['order'] = $x;
            $visits[$e['s']] = $visit;
        }
        fclose($file);
    }
    $changed = keep($visits, fn ($v) => $v['lastAt'] >= $after);
    usort($changed, fn ($a, $b) => $a['lastAt'] <=> $b['lastAt']);
    return [
        'visits' => array_map(fn ($v) => array_merge($v, ['startedAt' => isoTime($v['startedAt']), 'lastAt' => isoTime($v['lastAt'])]), array_slice($changed, 0, $limit)),
        'more' => count($changed) > $limit,
    ];
}
