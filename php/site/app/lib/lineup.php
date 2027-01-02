<?php
// The photos in the design (lib/lineup.js): everyone stands on one studio
// floor, without the photo's background. Which photo goes where, who stands
// in the row on the home page, and what they wear.

// Where a photo stops: a person head to shoes stands on the floor, one cut at
// the waist rises from the edge, trousers without the head hang from the top,
// and a close-up or a photo with its own background fills the space.
function placeOf(?array $cut): string
{
    return !$cut ? 'whole' : ($cut['side'] ? 'close' : ($cut['top'] ? 'from-top' : ($cut['bottom'] ? 'from-bottom' : 'stands')));
}

function firstAt(array $photos, string ...$places): ?array
{
    foreach ($places as $place) {
        $found = findWhere($photos, fn ($p) => placeOf($p['cut']) === $place);
        if ($found) return $found;
    }
    return null;
}

// The photo on a piece's card: from the waist up (not a whole person whose
// shoes touch the photo's edge), and trousers by themselves.
function cardPhoto(array $photos, bool $trousers): ?array
{
    $waistUp = fn ($p) => placeOf($p['cut']) === 'from-bottom' && $p['cut']['width'] > $p['cut']['height'] * 0.45;
    return ($trousers ? firstAt($photos, 'from-top', 'stands', 'from-bottom')
        : findWhere($photos, $waistUp) ?? firstAt($photos, 'stands', 'from-bottom', 'from-top')) ?? $photos[0] ?? null;
}

// The order on its own page: the whole outfit first, then the card's photo.
function pagePhotos(array $photos, bool $trousers): array
{
    return unique(array_values(array_filter([firstAt($photos, 'stands'), cardPhoto($photos, $trousers), ...$photos])));
}

// What the models wear with a piece in its photos, seen in the photos
// themselves. A piece not here stands with its own name only.
const WIDE = 'woman-wide-leg-sweat-pants';
const WORN_WITH = [
    'burgundy-quarter-zipper-sweatshirt' => ['balloon-fit-sweatpants', 'black'],
    'off-white-quarter-zipper' => ['balloon-fit-sweatpants', 'black'],
    'half-zipper-hoodie' => ['balloon-fit-sweatpants', 'black'],
    'burgundy-round-hoodie' => ['balloon-fit-sweatpants', 'black'],
    'off-white-round-hoodie' => ['balloon-fit-sweatpants', 'black'],
    'round-hoodie' => ['balloon-fit-sweatpants', 'black'],
    'cardijen-blazer black' => [WIDE, 'gray'],
    'cardijen-blazer brown' => [WIDE, 'black'],
    'cardijen-polo black' => [WIDE, 'gray'],
    'cardijen-polo brown' => [WIDE, 'black'],
    WIDE . ' black' => ['cardijen-blazer', 'brown'],
    WIDE . ' gray' => ['cardijen-polo', 'black'],
];

// A piece's colour by its plain word, however Arena spells its key.
function colorCalled(array $catalog, array $colors, string $word): ?string
{
    return findWhere($colors, function ($c) use ($catalog, $word) {
        $text = str_replace('grey', 'gray', strtolower("$c " . colorOf($catalog, $c)['name']['en']));
        return in_array($word, preg_split('/[^a-z]+/', $text), true);
    });
}

// The other piece in the photos of this one, when it can be bought:
// [product, color], or null.
function wornWith(array $catalog, array $product, string $color): ?array
{
    $plain = findWhere(['black', 'brown', 'gray'], fn ($word) => colorCalled($catalog, [$color], $word) !== null);
    [$slug, $word] = WORN_WITH[$product['slug']] ?? WORN_WITH["{$product['slug']} $plain"] ?? [null, null];
    $other = $slug ? productBySlug($catalog, $slug) : null;
    $otherColor = $other ? colorCalled($catalog, $other['colors'], $word) : null;
    return $otherColor !== null && colorInStock($other, $otherColor) ? [$other, $otherColor] : null;
}

// This season's row as arranged by eye: the piece, the colour when it has
// more than one, and which of its standing photos.
const ROW = [
    ['burgundy-round-hoodie', null, 0], [WIDE, 'gray', 1], ['half-zipper-hoodie', null, 0], ['off-white-round-hoodie', null, 0],
    ['burgundy-quarter-zipper-sweatshirt', null, 0], [WIDE, 'black', 0], ['round-hoodie', null, 0],
    ['burgundy-quarter-zipper-sweatshirt', null, 1], ['balloon-fit-sweatpants', null, 0], ['cardijen-polo', 'black', 0],
];
const MOST_IN_ROW = 11;
const ENOUGH_FOR_ROW = 3;

// Who stands in the row: everyone in a full-length photo of a piece that can
// be bought. The arranged ones first, then the rest, each piece once before
// any comes twice. With too few to make a row, nobody.
function lineUp(array $catalog, array $products, callable $pictures): array
{
    $seen = [];
    $standing = [];
    foreach ($products as $product) {
        if (!isInStock($product)) continue;
        foreach (array_unique([defaultColor($product), ...$product['colors']]) as $color) {
            if (!colorInStock($product, $color)) continue;
            $photos = keep($pictures($product, $color), fn ($p) => placeOf($p['cut']) === 'stands' && !isset($seen[$p['src']]));
            foreach ($photos as $p) $seen[$p['src']] = true;
            if ($photos) $standing[] = compact('product', 'color', 'photos');
        }
    }
    $row = [];
    $add = function (?array $who, int $n) use (&$row) {
        $photo = $who['photos'][$n] ?? null;
        if ($photo && count($row) < MOST_IN_ROW && !isset($row[$photo['src']])) $row[$photo['src']] = ['product' => $who['product'], 'color' => $who['color']] + $photo;
    };
    foreach (ROW as [$slug, $word, $n]) {
        $add(findWhere($standing, fn ($s) => $s['product']['slug'] === $slug && (!$word || $s['color'] === colorCalled($catalog, $s['product']['colors'], $word))), $n);
    }
    $arranged = array_map(fn ($p) => "{$p['product']['slug']} {$p['color']}", array_values($row));
    foreach ($standing as $who) if (!in_array("{$who['product']['slug']} {$who['color']}", $arranged, true)) $add($who, 0);
    if (count($row) < 7) foreach ($standing as $who) $add($who, 1);
    return count($row) < ENOUGH_FOR_ROW ? [] : array_values($row);
}
