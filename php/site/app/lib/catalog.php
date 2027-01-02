<?php
// The rules for showing products: plain functions over the catalog.

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'ONE SIZE'];
const LOW_STOCK = 3;
const MAX_PER_LINE = 20;

function sortSizes(array $sizes): array
{
    $rank = function ($size) {
        $i = array_search(strtoupper((string) $size), SIZE_ORDER, true);
        return $i === false ? count(SIZE_ORDER) : $i;
    };
    usort($sizes, fn ($a, $b) => $rank($a) <=> $rank($b));
    return $sizes;
}

function productBySlug(array $catalog, string $slug): ?array
{
    return findWhere($catalog['products'], fn ($p) => $p['slug'] === $slug);
}

function collectionBySlug(array $catalog, ?string $slug): ?array
{
    return findWhere($catalog['collections'], fn ($c) => $c['slug'] === $slug);
}

function colorOf(array $catalog, string $key): array
{
    return $catalog['colors'][$key] ?? ['name' => ['en' => $key, 'ar' => $key], 'hex' => '#999999'];
}

function variantOf(array $product, string $color, string $size): ?array
{
    return findWhere($product['variants'], fn ($v) => $v['color'] === $color && $v['size'] === $size);
}

function stockOf(array $product, string $color, string $size): int
{
    return variantOf($product, $color, $size)['stock'] ?? 0;
}

function isInStock(array $product): bool
{
    return some($product['variants'], fn ($v) => $v['stock'] > 0);
}

function colorInStock(array $product, string $color): bool
{
    return some($product['variants'], fn ($v) => $v['color'] === $color && $v['stock'] > 0);
}

// A colour's photos (from the Arena system); none means the drawing shows.
function photosFor(array $product, string $color): array
{
    return $product['photos'][$color] ?? [];
}

// A piece's price: its own (sizes can differ), else the product's.
function variantPrice(array $product, ?array $variant)
{
    return num($variant['price'] ?? $product['price']);
}

function priceRange(array $product): array
{
    $prices = array_map(fn ($v) => variantPrice($product, $v), $product['variants']);
    return $prices ? [min($prices), max($prices)] : [$product['price'], $product['price']];
}

function sizeChartOf(array $catalog, array $product): ?array
{
    $key = $product['sizeChart'] ?? $product['fit'] ?? null;
    return $key !== null ? $catalog['sizeCharts'][$key] ?? null : null;
}

function collectionsOf(array $product): array
{
    return $product['collections'] ?? [$product['collection']];
}

// A collection's photo: its own, else its first product's.
function collectionPhoto(array $catalog, array $collection): ?string
{
    if (!empty($collection['image'])) return $collection['image'];
    $inside = keep($catalog['products'], fn ($p) => in_array($collection['slug'], collectionsOf($p), true));
    $first = findWhere($inside, 'isInStock') ?? $inside[0] ?? null;
    return $first ? photosFor($first, defaultColor($first))[0] ?? null : null;
}

function isOnSale(array $product): bool
{
    return (num($product['compareAtPrice'] ?? null) ?? 0) > num($product['price']);
}

// The first colour that still has stock, so a product page opens on something
// that can be bought.
function defaultColor(array $product): string
{
    return findWhere($product['colors'], fn ($c) => colorInStock($product, $c)) ?? $product['colors'][0];
}

// ---------- The shop page: filters from the address ----------

const SORTS = ['featured', 'new', 'price-asc', 'price-desc'];
const PRICE_BANDS = [
    ['key' => 'u1000', 'min' => null, 'max' => 999],
    ['key' => '1000-1500', 'min' => 1000, 'max' => 1500],
    ['key' => 'o1500', 'min' => 1501, 'max' => null],
];

function parseFilters(array $params): array
{
    $one = fn ($key) => is_array($params[$key] ?? null) ? reset($params[$key]) : ($params[$key] ?? null);
    $list = fn ($key) => keep(array_map('trim', explode(',', implode(',', array_map('str', (array) ($params[$key] ?? []))))), fn ($v) => $v !== '');
    $amount = function ($key) use ($one) {
        $v = $one($key);
        $n = $v === null || $v === '' ? null : num($v);
        return $n !== null && $n >= 0 ? $n : null;
    };
    return [
        'collection' => str($one('collection')) ?: null,
        'sizes' => array_map('strtoupper', $list('size')),
        'colors' => array_map('strtolower', $list('color')),
        'min' => $amount('min'), 'max' => $amount('max'),
        'inStock' => $one('stock') === '1',
        'q' => trim(utf8(str($one('q')))),
        'sort' => in_array($one('sort'), SORTS, true) ? $one('sort') : 'featured',
    ];
}

// Lower case, without Arabic vowel marks, and with the Arabic letters people
// type either way made the same (alef forms, taa marbuta, alef maqsura).
function normalizeText($text): string
{
    $text = mb_strtolower(str($text), 'UTF-8');
    if (class_exists('Normalizer')) $text = Normalizer::normalize($text, Normalizer::FORM_KD) ?: $text;
    $text = preg_replace('/[\x{064B}-\x{0670}]/u', '', $text);
    return strtr($text, ['آ' => 'ا', 'أ' => 'ا', 'إ' => 'ا', 'ة' => 'ه', 'ى' => 'ي']);
}

// What a search can find a product by: its name, collection and colours, in
// both languages.
function searchText(array $catalog, array $product): string
{
    $names = [$product['name'], collectionBySlug($catalog, $product['collection'])['name'] ?? null];
    foreach ($product['colors'] as $c) $names[] = colorOf($catalog, $c)['name'];
    return normalizeText(implode(' ', array_map(fn ($n) => ($n['en'] ?? '') . ' ' . ($n['ar'] ?? ''), $names)));
}

function filterProducts(array $catalog, array $filters): array
{
    $words = keep(preg_split('/\s+/u', normalizeText($filters['q'])), fn ($w) => $w !== '');
    return keep($catalog['products'], function ($p) use ($catalog, $filters, $words) {
        if ($filters['collection'] && !in_array($filters['collection'], collectionsOf($p), true)) return false;
        if ($filters['min'] !== null && $p['price'] < $filters['min']) return false;
        if ($filters['max'] !== null && $p['price'] > $filters['max']) return false;
        // A size or colour filter means: available in it (with stock when "in
        // stock only" is on).
        $usable = keep($p['variants'], fn ($v) => (!$filters['inStock'] || $v['stock'] > 0)
            && (!$filters['sizes'] || in_array(strtoupper((string) $v['size']), $filters['sizes'], true))
            && (!$filters['colors'] || in_array($v['color'], $filters['colors'], true)));
        if (!$usable && ($filters['inStock'] || $filters['sizes'] || $filters['colors'])) return false;
        if (!$words) return true;
        $text = searchText($catalog, $p);
        return every($words, fn ($w) => strpos($text, $w) !== false);
    });
}

function sortProducts(array $products, string $sort): array
{
    if ($sort === 'new') usort($products, fn ($a, $b) => strcmp(str($b['createdAt'] ?? ''), str($a['createdAt'] ?? '')));
    elseif ($sort === 'price-asc') usort($products, fn ($a, $b) => $a['price'] <=> $b['price']);
    elseif ($sort === 'price-desc') usort($products, fn ($a, $b) => $b['price'] <=> $a['price']);
    // Sold-out products go last, whatever the order.
    usort($products, fn ($a, $b) => isInStock($b) <=> isInStock($a));
    return $products;
}

// The choices the filters offer: the sizes and colours that exist, and how
// many products each collection has.
function facetsOf(array $catalog, array $products): array
{
    $sizes = $colors = $counts = [];
    foreach ($products as $p) {
        foreach ($p['sizes'] as $s) $sizes[] = strtoupper((string) $s);
        foreach ($p['colors'] as $c) $colors[$c] = true;
        foreach (collectionsOf($p) as $slug) $counts[$slug] = ($counts[$slug] ?? 0) + 1;
    }
    return [
        'sizes' => sortSizes(unique($sizes)),
        'colors' => array_map('strval', keep(array_keys($catalog['colors']), fn ($c) => isset($colors[$c]))),
        'collections' => array_map(fn ($c) => ['slug' => $c['slug'], 'name' => $c['name'], 'count' => $counts[$c['slug']] ?? 0], $catalog['collections']),
    ];
}

// Others from the same collection first, then the rest.
function relatedProducts(array $catalog, array $product, int $count = 4): array
{
    $others = keep($catalog['products'], fn ($p) => $p['slug'] !== $product['slug'] && isInStock($p));
    $same = fn ($p) => $p['collection'] === $product['collection'];
    return array_slice(array_merge(keep($others, $same), keep($others, fn ($p) => !$same($p))), 0, $count);
}

// What the cart needs to show a line: the piece, its price now, its stock.
function cartDetails(array $catalog, array $skus, string $lang): array
{
    $out = [];
    $wanted = array_flip($skus);
    foreach ($catalog['products'] as $p) foreach ($p['variants'] as $v) {
        if (!isset($wanted[$v['sku']])) continue;
        $color = colorOf($catalog, $v['color']);
        $out[$v['sku']] = [
            'sku' => $v['sku'], 'slug' => $p['slug'], 'name' => pick($p['name'], $lang),
            'kind' => $p['kind'] ?? null, 'print' => $p['print'] ?? null, 'image' => photosFor($p, $v['color'])[0] ?? null,
            'color' => $v['color'], 'colorName' => pick($color['name'], $lang), 'colorHex' => $color['hex'],
            'size' => $v['size'], 'price' => variantPrice($p, $v), 'stock' => max(0, $v['stock']),
        ];
    }
    return $out;
}

// ---------- Trousers and tops ----------

function bottoms(array $p): bool
{
    return ($p['kind'] ?? '') === 'pants' || in_array('sweatpants', $p['collections'] ?? [], true) || preg_match('/pants|trousers|jogger/', $p['slug']);
}

// What goes with a piece: a top for trousers, trousers for a top.
function complements(array $catalog, array $p): array
{
    $audience = fn ($item) => findWhere($item['collections'] ?? [], fn ($id) => $id === 'woman' || $id === 'men');
    $score = fn ($item) => (int) ($audience($p) === $audience($item)) * 2 + (int) ($item['collection'] === $p['collection']);
    $found = keep($catalog['products'], fn ($item) => $item['slug'] !== $p['slug'] && isInStock($item) && bottoms($item) !== bottoms($p)
        && (!$audience($p) || !$audience($item) || $audience($p) === $audience($item)));
    usort($found, fn ($a, $b) => $score($b) <=> $score($a));
    return array_slice($found, 0, 2);
}
