<?php
// What the Arena system sends, checked before the website uses it
// (lib/sync.js says what passes between the two).

// The website's key: made here the first time, and copied by hand from
// KEY.txt into Arena → Website → Connection. Never shown on a page.
function syncKey(): string
{
    $file = storageDir() . '/KEY.txt';
    $key = trim((string) @file_get_contents($file));
    if ($key === '' && !is_file($file)) writeFile($file, $key = bin2hex(random_bytes(24)));
    return $key;
}

function authorized(): bool
{
    $key = syncKey();
    if (strlen($key) < 24) throw new Refused('Syncing is not set up on the website (KEY.txt).', 503);
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if ($header === '' && function_exists('getallheaders')) $header = array_change_key_case(getallheaders())['authorization'] ?? '';
    $given = strncmp($header, 'Bearer ', 7) === 0 ? trim(substr($header, 7)) : '';
    return $given !== '' && hash_equals($key, $given);
}

const SLUG = '/^[a-z0-9][a-z0-9-]{0,99}$/D';
const NAME_KEY = '/^[a-z0-9][a-z0-9-]{0,63}$/D';
// A link inside the website, written without the language.
const INSIDE_LINK = '/^[a-z0-9][a-z0-9\-\/?=&]{0,200}$/D';

function text($v, int $max = 5000): string
{
    return is_string($v) ? cut($v, $max) : '';
}

function both($v, int $max): array
{
    $v = is_array($v) ? $v : [];
    $en = text($v['en'] ?? null, $max);
    return ['en' => $en, 'ar' => text($v['ar'] ?? null, $max) ?: $en];
}

function listOf($v): array
{
    return is_array($v) ? array_values($v) : [];
}

function textLines($v): array
{
    $side = fn ($lang) => array_slice(keep(array_map(fn ($l) => text($l, 300), listOf($v[$lang] ?? null)), fn ($l) => $l !== ''), 0, 30);
    return ['en' => $side('en'), 'ar' => $side('ar')];
}

function money($v, string $what)
{
    $n = num($v);
    if ($n === null || $n < 0 || $n > 10000000) throw new Refused("$what: price must be 0 or more");
    return round2($n);
}

function countOf($v, int $max): ?int
{
    $n = num($v);
    return is_int($n) && $n > 0 ? min($n, $max) : null;
}

function moment($v): ?string
{
    $at = timeOf($v);
    return $at === null ? null : isoTime($at);
}

// A photo's address, and its name among those used.
function photoAddress($url, array &$used, string $what): string
{
    $name = is_string($url) && strncmp($url, '/media/', 7) === 0 ? substr($url, 7) : '';
    if (!preg_match(MEDIA_NAME, $name)) throw new Refused("$what: not a photo the website can hold");
    $used[$name] = true;
    return "/media/$name";
}

// The wanted ones in the order given, then the rest.
function ordered($given, array $all): array
{
    $first = is_array($given) ? keep($given, fn ($x) => in_array($x, $all, true)) : [];
    return array_values(array_merge($first, array_diff($all, $first)));
}

function checkCatalog($raw, array &$used): array
{
    if (!is_array($raw)) throw new Refused('The catalog is missing');
    $colors = [];
    foreach (is_array($raw['colors'] ?? null) ? $raw['colors'] : [] as $key => $c) {
        if (!preg_match(NAME_KEY, $key)) throw new Refused("Colour \"$key\": not a usable key");
        $hex = text($c['hex'] ?? null);
        $colors[$key] = ['name' => both($c['name'] ?? null, 60), 'hex' => preg_match('/^#[0-9a-fA-F]{6}$/D', $hex) ? $hex : '#999999'];
    }

    $collections = [];
    foreach (listOf($raw['collections'] ?? null) as $c) {
        $slug = str($c['slug'] ?? null);
        if (!preg_match(SLUG, $slug)) throw new Refused("Collection \"$slug\": not a usable address");
        if (isset($collections[$slug])) throw new Refused("Collection \"$slug\" is there twice");
        $collections[$slug] = ['slug' => $slug, 'name' => both($c['name'] ?? null, 80)];
        if (!empty($c['image'])) $collections[$slug]['image'] = photoAddress($c['image'], $used, "Collection $slug");
    }

    $sizeCharts = [];
    foreach (is_array($raw['sizeCharts'] ?? null) ? $raw['sizeCharts'] : [] as $key => $chart) {
        if (!preg_match(NAME_KEY, $key)) throw new Refused("Size chart \"$key\": not a usable key");
        $columns = array_map(fn ($c) => is_string($c) ? $c : both($c, 40), array_slice(listOf($chart['columns'] ?? null), 0, 8));
        $rows = [];
        foreach (is_array($chart['rows'] ?? null) ? $chart['rows'] : [] as $size => $values) {
            $rows[text((string) $size, 20)] = array_map(fn ($v) => cut(str($v), 20), array_slice(listOf($values), 0, count($columns)));
        }
        $sizeCharts[$key] = ['name' => text($chart['name'] ?? null, 80), 'columns' => $columns, 'rows' => obj($rows)];
        // A chart can be a picture instead of a table.
        if (!empty($chart['image'])) $sizeCharts[$key]['image'] = photoAddress($chart['image'], $used, "Size chart $key");
    }

    if (!is_array($raw['products'] ?? null)) throw new Refused('The catalog has no product list');
    if (count($raw['products']) > 5000) throw new Refused('Too many products');
    $products = [];
    $skus = [];
    foreach ($raw['products'] as $p) {
        $slug = str($p['slug'] ?? null);
        if (!preg_match(SLUG, $slug)) throw new Refused("Product \"$slug\": not a usable address");
        if (isset($products[$slug])) throw new Refused("Two products have the address \"$slug\"");
        $name = both($p['name'] ?? null, 160);
        if ($name['en'] === '') throw new Refused("Product \"$slug\" has no name");
        $variants = [];
        foreach (listOf($p['variants'] ?? null) as $v) {
            $sku = text($v['sku'] ?? null, 100);
            if ($sku === '') throw new Refused("Product \"$slug\": a piece has no SKU");
            if (isset($skus[$sku])) throw new Refused("SKU $sku is on two products");
            $skus[$sku] = true;
            $color = str($v['color'] ?? null);
            if (!isset($colors[$color])) throw new Refused("$sku: colour \"$color\" is not in the colour list");
            $variants[] = ['sku' => $sku, 'color' => $color, 'size' => text($v['size'] ?? null, 40), 'stock' => countOf($v['stock'] ?? null, 100000) ?? 0, 'price' => money($v['price'] ?? $p['price'] ?? 'none', $sku)];
        }
        if (!$variants) throw new Refused("Product \"$slug\" has no colours and sizes");
        $productColors = unique(array_column($variants, 'color'));
        $sizes = unique(array_column($variants, 'size'));
        $photos = [];
        foreach (is_array($p['photos'] ?? null) ? $p['photos'] : [] as $color => $urls) {
            if (!in_array((string) $color, $productColors, true)) continue;
            $photos[$color] = [];
            foreach (array_slice(listOf($urls), 0, 20) as $u) $photos[$color][] = photoAddress($u, $used, "Product $slug");
        }
        // The collections it is in; the first is its main one.
        $inCollections = keep(unique([$p['collection'] ?? null, ...listOf($p['collections'] ?? null)]), fn ($c) => is_string($c) && isset($collections[$c]));
        $price = min(array_column($variants, 'price'));
        $before = $p['compareAtPrice'] ?? '';
        $before = $before === '' ? null : money($before, $slug);
        $products[$slug] = [
            'slug' => $slug, 'name' => $name, 'description' => both($p['description'] ?? null, 5000), 'details' => textLines($p['details'] ?? null),
            'collection' => $inCollections[0] ?? null, 'collections' => $inCollections,
            'kind' => in_array($p['kind'] ?? null, ['tee', 'longsleeve', 'hoodie', 'zip', 'sweatpants', 'varsity', 'windbreaker', 'cap', 'tote'], true) ? $p['kind'] : 'tee',
            'print' => 'mark', 'sizeChart' => isset($sizeCharts[str($p['sizeChart'] ?? null)]) ? $p['sizeChart'] : null,
            'price' => $price, 'compareAtPrice' => $before && $before > $price ? $before : null,
            'isNew' => !empty($p['isNew']), 'createdAt' => text($p['createdAt'] ?? null, 40), 'photos' => obj($photos), 'images' => [],
            'colors' => ordered($p['colors'] ?? null, $productColors), 'sizes' => ordered($p['sizes'] ?? null, $sizes), 'variants' => $variants,
        ];
    }
    return ['colors' => obj($colors), 'collections' => array_values($collections), 'products' => array_values($products), 'sizeCharts' => obj($sizeCharts)];
}

// The offers and codes (Arena → Website → Offers): see lib/offers.js.
function checkOffers($raw, array $known): array
{
    $slugs = fn ($v) => keep(unique(listOf($v)), fn ($s) => is_string($s) && isset($known[$s]));
    $out = [];
    foreach (array_slice(listOf($raw), 0, 200) as $o) {
        $id = text($o['id'] ?? null, 40);
        if (!preg_match('/^[a-z0-9]{1,40}$/iD', $id) || !in_array($o['type'] ?? null, OFFER_TYPES, true)) throw new Refused('An offer is not right');
        $code = normalizeCode($o['code'] ?? null) ?: null;
        $base = ['id' => $id, 'type' => $o['type'], 'name' => both($o['name'] ?? null, 120), 'startsAt' => moment($o['startsAt'] ?? null), 'endsAt' => moment($o['endsAt'] ?? null)];
        $what = "Offer {$base['name']['en']}";
        if ($o['type'] === 'BUNDLE') {
            $groups = array_map(fn ($g) => ['quantity' => countOf($g['quantity'] ?? null, 20), 'products' => $slugs($g['products'] ?? null)], array_slice(listOf($o['groups'] ?? null), 0, 5));
            // A bundle whose pieces aren't on the website (any more) can't be bought.
            if (!$groups || some($groups, fn ($g) => !$g['quantity'] || !$g['products'])) continue;
            $out[] = $base + ['code' => null, 'price' => money($o['price'] ?? 'none', $what), 'groups' => $groups];
            continue;
        }
        $products = $slugs($o['products'] ?? null);
        if (!empty($o['products']) && !$products) continue;
        $value = $o['type'] === 'SHIPPING' ? null : money($o['value'] ?? 'none', $what);
        if ($o['type'] === 'PERCENT' && !($value > 0 && $value <= 100)) throw new Refused("$what: a percentage is from 1 to 100");
        $out[] = $base + [
            'code' => $code, 'value' => $value, 'products' => $products,
            'minAmount' => !empty($o['minAmount']) ? money($o['minAmount'], $what) : null,
            'minPieces' => countOf($o['minPieces'] ?? null, 100),
            'combines' => ($o['combines'] ?? null) === true,
            'usageLimit' => $code ? countOf($o['usageLimit'] ?? null, 1000000) : null,
            'once' => $code && ($o['once'] ?? null) === true,
        ];
    }
    return $out;
}

// What customers wrote, once the shop chose to show it.
function checkReviews($raw, array $known): array
{
    $good = keep(array_slice(listOf($raw), 0, 1000), fn ($r) => isset($known[str($r['slug'] ?? null)]) && is_int($r['stars'] ?? null) && $r['stars'] >= 1 && $r['stars'] <= 5 && text($r['text'] ?? null) !== '');
    return array_map(fn ($r) => ['slug' => $r['slug'], 'name' => text($r['name'] ?? null, 80), 'stars' => $r['stars'], 'text' => text($r['text'], 1000), 'bought' => ($r['bought'] ?? null) === true], $good);
}

function checkSite($raw, array &$used, array $known): array
{
    if (!is_array($raw)) throw new Refused('The shop details are missing');
    $policies = [];
    foreach (is_array($raw['policies'] ?? null) ? $raw['policies'] : [] as $key => $p) {
        if (preg_match(NAME_KEY, $key)) $policies[$key] = ['title' => both($p['title'] ?? null, 80), 'body' => textLines($p['body'] ?? null)];
    }
    $banners = [];
    foreach (array_slice(listOf($raw['banners'] ?? null), 0, 6) as $i => $b) {
        $link = str($b['link'] ?? null);
        $banners[] = [
            'title' => both($b['title'] ?? null, 120), 'text' => both($b['text'] ?? null, 300), 'button' => both($b['button'] ?? null, 40),
            'link' => preg_match(INSIDE_LINK, $link) ? $link : 'shop', 'image' => photoAddress($b['image'] ?? null, $used, 'Banner ' . ($i + 1)),
        ];
    }
    $shipping = keep(array_slice(listOf($raw['shipping'] ?? null), 0, 40), fn ($s) => str($s['price'] ?? null) !== '');
    $days = num($raw['exchangeDays'] ?? 0);
    $social = fn ($name) => preg_match('/^https:\/\//', $link = str($raw['socials'][$name] ?? null)) ? cut($link, 300) : null;
    $pixel = str($raw['metaPixel'] ?? null);
    return [
        'name' => text($raw['name'] ?? null, 80) ?: 'Arena Wear',
        'announcement' => both($raw['announcement'] ?? null, 200),
        'tagline' => both($raw['tagline'] ?? null, 200),
        'whatsapp' => substr(preg_replace('/\D/', '', str($raw['whatsapp'] ?? null)), 0, 15),
        // Where InstaPay customers send their money. Empty: not offered.
        'instapay' => text($raw['instapay'] ?? null, 80),
        'phone' => text($raw['phone'] ?? null, 40),
        'hours' => both($raw['hours'] ?? null, 120),
        'store' => ['name' => both($raw['store']['name'] ?? null, 80), 'address' => both($raw['store']['address'] ?? null, 300)],
        'delivery' => both($raw['delivery'] ?? null, 80),
        'exchangeDays' => is_int($days) && $days >= 0 && $days <= 365 ? $days : 14,
        'socials' => ['instagram' => $social('instagram'), 'facebook' => $social('facebook'), 'tiktok' => $social('tiktok')],
        'about' => textLines($raw['about'] ?? null),
        'policies' => obj($policies),
        'banners' => $banners,
        'shipping' => array_map(fn ($s) => ['name' => both($s['name'] ?? null, 60), 'price' => money($s['price'], 'Shipping')], $shipping),
        'offers' => checkOffers($raw['offers'] ?? null, $known),
        'reviews' => checkReviews($raw['reviews'] ?? null, $known),
        'open' => ($raw['open'] ?? null) === true,
        'metaPixel' => preg_match('/^\d{5,20}$/D', $pixel) ? $pixel : null,
    ];
}

// The whole message from Arena, checked: the catalog, the shop's details,
// and the names of the photos they use.
function checkPayload($body): array
{
    if (!is_array($body)) throw new Refused('Expected a JSON object');
    $used = [];
    $catalog = checkCatalog($body['catalog'] ?? null, $used);
    $site = checkSite($body['site'] ?? null, $used, array_flip(array_column($catalog['products'], 'slug')));
    return [$catalog, $site, array_keys($used)];
}
