<?php
// Products in a page: the cards in a list, and the top of a product's page.
// Each has the same component in the browser (components/PieceCard.js...).

// A product's price: what it is now, and what it was.
function priceWords(array $product, string $lang): array
{
    [$min, $max] = priceRange($product);
    return [
        'now' => $max > $min ? fill(dictionary($lang)['product']['from'], ['price' => formatPrice($min, $lang)]) : formatPrice($product['price'], $lang),
        'was' => isOnSale($product) ? formatPrice($product['compareAtPrice'], $lang) : null,
    ];
}

function pricePart(array $price): Html
{
    return el('span', ['class' => 'price '], el('span', ['class' => 'price-now'], $price['now']), $price['was'] ? el('s', ['class' => 'price-was'], $price['was']) : null);
}

// What a card needs of each of the piece's colours: its photo, another for
// when the mouse is on it, and the sizes with their stock.
function looksOf(array $product, string $lang): array
{
    $dict = dictionary($lang)['product'];
    return array_map(function ($id) use ($product, $lang, $dict) {
        $pictures = picturesOf($product, $id);
        $front = cardPhoto($pictures, bottoms($product));
        $color = colorOf(catalog(), $id);
        return [
            'id' => $id, 'name' => pick($color['name'], $lang), 'hex' => $color['hex'], 'front' => $front,
            'back' => findWhere($pictures, fn ($p) => $p['src'] !== $front['src'] && !$p['cut'] === !$front['cut'] && placeOf($p['cut']) !== 'close'),
            'art' => ['kind' => $product['kind'] ?? null, 'color' => $color['hex'], 'print' => $product['print'] ?? null, 'wide' => $product['wide'] ?? false],
            'sizes' => array_map(function ($size) use ($product, $id, $dict) {
                $v = variantOf($product, $id, $size);
                $one = strtolower($size) === 'one size';
                return [
                    'size' => $size, 'label' => $one ? $dict['oneSize'] : $size, 'add' => $one ? $dict['addToCart'] : fill($dict['addSize'], ['size' => $size]),
                    'sku' => $v['sku'] ?? null, 'stock' => $v['stock'] ?? 0, 'price' => variantPrice($product, $v),
                ];
            }, sortSizes($product['sizes'])),
        ];
    }, $product['colors']);
}

// A card's props: what PieceCard is given in the browser too.
function cardOf(array $product, string $lang, bool $withRating = false): array
{
    $dict = dictionary($lang)['product'];
    return [
        'lang' => $lang, 'slug' => $product['slug'], 'name' => pick($product['name'], $lang), 'looks' => looksOf($product, $lang),
        'first' => defaultColor($product), 'available' => isInStock($product), 'price' => priceWords($product, $lang),
        'rating' => $withRating ? ratingOf($product['slug'], $lang) : null,
        'dict' => ['soldOut' => $dict['soldOut'], 'color' => $dict['color'], 'size' => $dict['size']],
    ];
}

function cardPart(array $card): Html
{
    $sizes = '(min-width: 1100px) 25vw, (min-width: 750px) 33vw, 50vw';
    $look = findWhere($card['looks'], fn ($l) => $l['id'] === $card['first']);
    $href = "/{$card['lang']}/products/{$card['slug']}";
    $dict = $card['dict'];
    return el('article', ['class' => 'card' . ($card['available'] ? '' : ' sold-out')],
        el('a', ['href' => $href, 'class' => 'card-pic', 'tabindex' => -1, 'aria-hidden' => 'true'],
            figure($look['front'], '', $sizes),
            $look['back'] ? figure($look['back'], '', $sizes, 'other') : null,
            $card['available'] ? null : el('span', ['class' => 'tag'], $dict['soldOut'])),
        el('div', ['class' => 'card-text'],
            el('h3', ['dir' => 'auto'], el('a', ['href' => $href], $card['name'])),
            el('p', ['class' => 'card-color'], $look['name']),
            pricePart($card['price']),
            $card['rating'] ? el('p', ['class' => 'review-count'], "★ {$card['rating'][0]} ", el('span', [], $card['rating'][1])) : null),
        $card['available'] ? el('div', ['class' => 'card-sizes', 'role' => 'group', 'aria-label' => "{$dict['size']}, {$card['name']}"],
            array_map(fn ($s) => el('button', ['type' => 'button', 'disabled' => true, 'class' => $s['stock'] < 1 ? 'gone' : null, 'aria-label' => $s['add']], $s['label']), $look['sizes'])) : null,
        count($card['looks']) > 1 ? el('div', ['class' => 'dots', 'role' => 'group', 'aria-label' => $dict['color']],
            array_map(fn ($l) => el('button', ['type' => 'button', 'aria-pressed' => $l['id'] === $card['first'], 'aria-label' => $l['name']], el('span', ['style' => "background-color:{$l['hex']}"])), $card['looks'])) : null,
    );
}

function gridPart(array $products, string $lang, bool $withRatings = false): Html
{
    $cards = array_map(fn ($p) => cardOf($p, $lang, $withRatings), $products);
    return el('div', island('grid', ['cards' => $cards], ['class' => 'product-grid']), array_map('cardPart', $cards));
}

// ---------- Reviews ----------

// Published Judge.me reviews, from the same products' pages on Shopify.
const QUOTES = [
    ['woman-wide-leg-sweat-pants', 'خامته حلوه اوى والفيت بتاعه جامد دا غير أنه مريح جدا ♥️♥️'],
    ['wide-leg-sweat-pants', 'ماتريال حلوه جدا و خفيفه اوي و موبرتش معايا'],
    ['pique-polo-t-shirt', 'خامه و فيت جامدين اوي بصراحه'],
    ['oversize-t-shirt', 'خامته جامده جداا'],
    ['pique-polo-t-shirt', 'تحفه و الخامه محترمه اوي'],
];

// Those, and what customers wrote on the website that the shop showed
// (Arena → Website → Reviews), newest first.
function allReviews(): array
{
    return [...(getSite()['reviews'] ?? []), ...array_map(fn ($q) => ['slug' => $q[0], 'text' => $q[1], 'stars' => 5, 'from' => 'Judge.me'], QUOTES)];
}

// "4.5" and "2 reviews"; null without any.
function ratingOf(string $slug, string $lang): ?array
{
    $stars = array_column(keep(allReviews(), fn ($r) => $r['slug'] === $slug), 'stars');
    $count = count($stars);
    if (!$count) return null;
    return [number_format(array_sum($stars) / $count, 1), $lang === 'ar' ? ($count === 1 ? 'تقييم واحد' : "$count تقييمات") : "$count " . ($count === 1 ? 'review' : 'reviews')];
}

function reviewsPart(string $lang, string $slug): Html
{
    $dict = dictionary($lang);
    $names = array_column(catalog()['products'], 'name', 'slug');
    $all = allReviews();
    $own = keep($all, fn ($r) => $r['slug'] === $slug);
    $other = array_slice(keep($all, fn ($r) => $r['slug'] !== $slug && isset($names[$r['slug']])), 0, 8);
    $list = fn ($items, $linked) => el('div', ['class' => 'voice-list'], array_map(function ($r) use ($linked, $names, $lang, $dict) {
        $from = array_filter([$r['name'] ?? null, $linked ? pick($names[$r['slug']], $lang) : null, $r['from'] ?? null, !empty($r['bought']) ? $dict['reviews']['bought'] : null]);
        $words = group(
            el('span', ['aria-label' => "{$r['stars']}/5"], str_repeat('★', $r['stars']) . str_repeat('☆', 5 - $r['stars'])),
            el('blockquote', ['dir' => 'auto'], $r['text']),
            el('small', ['dir' => 'auto'], implode(' · ', $from)));
        return $linked ? el('a', ['href' => "/$lang/products/{$r['slug']}"], $words) : el('div', [], $words);
    }, $items));
    return el('section', ['class' => 'voices container'],
        el('h2', [], $lang === 'ar' ? 'آراء العملاء' : 'Customer Reviews'),
        $own ? $list($own, false) : el('p', [], $dict['product']['noReviews']),
        // The form itself opens in the browser.
        isLive() ? el('details', island('review', ['slug' => $slug, 'lang' => $lang, 'dict' => $dict['reviews']], ['class' => 'review-form']), el('summary', ['class' => 'btn btn-outline'], $dict['reviews']['write'])) : null,
        $other ? group(el('h3', [], "{$dict['product']['otherReviews']} (" . count($other) . ')'), $list($other, true)) : null,
    );
}

// ---------- The top of a product's page: components/ProductView.js ----------

// The photos of a colour on the studio floor, one at a time on a phone.
function galleryPart(array $photos, string $name, array $d): Html
{
    $many = count($photos) > 1;
    $count = fn ($i) => $photos ? fill($d['photoCount'], ['i' => $i + 1, 'n' => count($photos)]) : fill($d['imageOf'], ['name' => $name, 'view' => array_values($d['views'])[$i]]);
    $slides = $photos ?: [null, null, null];
    return el('div', ['class' => 'gallery'],
        el('div', ['class' => 'stage'],
            el('div', ['class' => 'gallery-strip', 'tabindex' => 0, 'aria-label' => $name], array_map(
                fn ($s, $i) => el('div', ['class' => 'gallery-slide'], figure($s, $count($i), '(min-width: 900px) 40vw, 100vw', '', ['preload' => $i === 0, 'fetchpriority' => $i === 0 ? 'high' : null])), $slides, array_keys($slides))),
            $many || !$photos ? group(
                el('button', ['type' => 'button', 'class' => 'turn prev', 'aria-label' => $d['previousPhoto']], icon('chevron')),
                el('button', ['type' => 'button', 'class' => 'turn next', 'aria-label' => $d['nextPhoto']], icon('chevron'))) : null),
        $many || !$photos ? el('div', ['class' => 'gallery-thumbs'], array_map(
            fn ($s, $i) => el('button', ['type' => 'button', 'class' => 'gallery-thumb' . ($i === 0 ? ' active' : ''), 'aria-label' => fill($d['photoCount'], ['i' => $i + 1, 'n' => count($slides)]), 'aria-current' => $i === 0],
                $s ? photo($s['src'], ['alt' => '', 'sizes' => '64px']) : figure(null, '', '')), $slides, array_keys($slides))) : null,
    );
}

// What ProductView is given (the same in the browser).
function productProps(array $product, string $lang): array
{
    $dict = dictionary($lang);
    $site = getSite();
    $slug = $product['slug'];
    // The winter sweatshirts have a page of their own for each colour, as on
    // Shopify: each page's swatches lead to the others.
    $group = findWhere([
        ['half-zipper-hoodie', 'burgundy-quarter-zipper-sweatshirt', 'off-white-quarter-zipper'],
        ['round-hoodie', 'burgundy-round-hoodie', 'off-white-round-hoodie'],
    ], fn ($slugs) => in_array($slug, $slugs, true)) ?? [];
    $siblings = array_map(fn ($p) => ['slug' => $p['slug']] + colorOf(catalog(), defaultColor($p)), array_values(array_filter(array_map(fn ($s) => productBySlug(catalog(), $s), $group))));

    // Each colour's photos, the whole outfit first, and what it is worn with.
    $looks = $palette = [];
    foreach ($product['colors'] as $color) {
        $other = wornWith(catalog(), $product, $color);
        $palette[$color] = colorOf(catalog(), $color);
        $looks[$color] = ['photos' => pagePhotos(picturesOf($product, $color), bottoms($product)), 'worn' => $other ? [
            'href' => "/$lang/products/{$other[0]['slug']}", 'name' => pick($other[0]['name'], $lang),
            'picture' => cardPhoto(picturesOf($other[0], $other[1]), bottoms($other[0])), 'price' => priceWords($other[0], $lang),
        ] : null];
    }
    return [
        'product' => ['photos' => obj($product['photos'] ?? [])] + $product,
        'looks' => obj($looks), 'palette' => obj($palette), 'siblings' => $siblings, 'sizeChart' => sizeChartOf(catalog(), $product), 'lang' => $lang,
        'dict' => ['product' => $dict['product'], 'sizeChart' => $dict['sizeChart'], 'sizeFinder' => $dict['sizeFinder'], 'policies' => $dict['policies']],
        'initialColor' => defaultColor($product), 'offers' => array_map(fn ($o) => pick($o['name'], $lang), offersFor($site['offers'] ?? [], $slug)),
        'shipping' => delivery($site, $lang), 'policy' => returns($site, $lang),
    ];
}

// As the page opens: no size chosen yet. What opens later (the size chart,
// the size finder) is made in the browser.
function productTop(array $product, string $lang): Html
{
    $props = productProps($product, $lang);
    $d = $props['dict']['product'];
    $name = pick($product['name'], $lang);
    $color = $props['initialColor'];
    $palette = $props['palette'];
    $look = $props['looks']->$color;
    $variants = keep($product['variants'], fn ($v) => $v['color'] === $color);
    $stock = array_sum(array_column($variants, 'stock'));
    $low = $stock > 0 && every($variants, fn ($v) => $v['stock'] <= LOW_STOCK);
    [$min, $max] = priceRange($product);
    $details = pick($product['details'] ?? [], $lang) ?: [];
    $policies = el('a', ['class' => 'text-link', 'href' => "/$lang/policies"], $props['dict']['policies']['title']);
    $detail = fn ($title, $open, ...$kids) => el('details', ['open' => $open], el('summary', [], $title, icon('chevron', 14)), $kids ? el('div', [], $kids) : null);

    return el('div', island('product', $props, ['class' => 'product-top']),
        galleryPart($look['photos'], $name, $d),
        el('div', ['class' => 'buy'],
            el('div', ['class' => 'title-row'],
                el('h1', ['dir' => 'auto'], $name),
                el('button', ['type' => 'button', 'class' => 'save', 'aria-pressed' => false, 'disabled' => true, 'aria-label' => ($lang === 'ar' ? 'حفظ في المفضلة ' : 'Save to wishlist ') . $name],
                    raw('<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><path d="M12 21 3.8 12.8C-2.5 6.4 6.3-1.4 12 5.6 17.7-1.4 26.5 6.4 20.2 12.8Z"></path></svg>'))),
            el('div', ['class' => 'buy-price', 'aria-live' => 'polite'],
                el('span', ['class' => 'buy-color'], pick($palette->$color['name'], $lang)),
                el('span', ['class' => 'price'],
                    el('span', ['class' => 'price-now'], $max > $min ? fill($d['from'], ['price' => formatPrice($min, $lang)]) : formatPrice($min, $lang)),
                    (num($product['compareAtPrice'] ?? null) ?? 0) > $min ? el('s', ['class' => 'price-was'], formatPrice($product['compareAtPrice'], $lang)) : null)),
            $props['offers'] ? el('ul', ['class' => 'product-offers', 'aria-label' => $d['offers']], array_map(fn ($o) => el('li', [], $o), $props['offers'])) : null,
            el('div', ['class' => 'swatches', 'role' => 'group', 'aria-label' => $d['color']], count($props['siblings']) > 1
                ? array_map(fn ($s) => el('a', ['href' => "/$lang/products/{$s['slug']}", 'class' => 'swatch', 'aria-label' => pick($s['name'], $lang), 'style' => "background-color:{$s['hex']}", 'aria-current' => $s['slug'] === $product['slug'] ? 'page' : null]), $props['siblings'])
                : array_map(fn ($c) => el('button', ['type' => 'button', 'class' => 'swatch', 'style' => "background-color:{$palette->$c['hex']}", 'aria-pressed' => $c === $color, 'aria-label' => pick($palette->$c['name'], $lang)]), $product['colors'])),
            el('fieldset', [],
                el('legend', ['class' => 'visually-hidden'], $d['size']),
                el('div', ['class' => 'sizes'], array_map(fn ($s) => el('button', ['type' => 'button', 'class' => 'size', 'disabled' => stockOf($product, $color, $s) < 1, 'aria-pressed' => false], strtolower($s) === 'one size' ? $d['oneSize'] : $s), sortSizes($product['sizes']))),
                count(array_intersect(['S', 'M', 'L', 'XL'], $product['sizes'])) >= 2 ? el('button', ['class' => 'text-link find-size', 'type' => 'button'], $props['dict']['sizeFinder']['open']) : null),
            el('div', ['class' => 'buy-row'],
                el('div', ['class' => 'stepper', 'role' => 'group', 'aria-label' => $d['quantity']],
                    el('button', ['type' => 'button', 'aria-label' => $d['decrease'], 'disabled' => true], '−'),
                    el('output', ['aria-live' => 'polite'], 1),
                    el('button', ['type' => 'button', 'aria-label' => $d['increase'], 'disabled' => true], '+')),
                el('button', ['type' => 'button', 'class' => 'btn btn-primary add-button', 'disabled' => true], $stock ? $d['chooseSize'] : $d['soldOut']),
                el('button', ['class' => 'btn btn-outline', 'type' => 'button', 'disabled' => true], $d['buyNow'])),
            el('p', ['class' => 'stock-note' . (!$stock ? ' out' : ($low ? ' low' : '')), 'aria-live' => 'polite'], !$stock ? $d['soldOut'] : ($low ? $d['lowStock'] : $d['inStock'])),
            $look['worn'] ? el('a', ['href' => $look['worn']['href'], 'class' => 'worn-with'],
                el('span', ['class' => 'worn-pic'], figure($look['worn']['picture'], '', '120px')),
                el('span', [], $d['wornWith'], el('strong', [], $look['worn']['name'])),
                pricePart($look['worn']['price'])) : null,
            el('div', ['class' => 'description'],
                array_map(fn ($text) => el('p', [], $text), preg_split('/\n+/', preg_replace('/^([A-Z -]{5,}) ([A-Z][a-z])/', "$1\n$2", pick($product['description'] ?? '', $lang)))),
                $details ? el('ul', [], array_map(fn ($text) => el('li', [], $text), $details)) : null),
            el('div', ['class' => 'product-details'],
                $detail($d['shipping'], true, $props['shipping'] !== '' ? el('p', [], $props['shipping']) : null, $policies),
                $props['sizeChart'] ? $detail($d['sizeChart'], false) : null,
                $detail($d['policies'], false, $props['policy'] !== '' ? el('p', [], $props['policy']) : null, $policies))),
    );
}
