<?php
// The shop's offers and discount codes (Arena → Website → Offers), and what
// they take off a bag: lib/offers.js says what each kind does. The browser
// shows the bag with those rules; the order is priced with these, and
// test/php.test.js checks that both come to the same pound.

const OFFER_TYPES = ['BUNDLE', 'PERCENT', 'AMOUNT', 'SHIPPING'];

function money2($n)
{
    return whole(roundUp(($n + PHP_FLOAT_EPSILON) * 100) / 100);
}

// A code however it was typed: "wel come" -> "WELCOME".
function normalizeCode($value): string
{
    $text = utf8(str($value));
    if (class_exists('Normalizer')) $text = Normalizer::normalize($text, Normalizer::FORM_KC) ?: $text;
    return mb_substr(mb_strtoupper(preg_replace('/\s+/u', '', $text), 'UTF-8'), 0, 40, 'UTF-8');
}

function isRunning(array $offer, ?int $now = null): bool
{
    $now = $now ?? nowMs();
    if (!empty($offer['startsAt']) && $now < timeOf($offer['startsAt'])) return false;
    return empty($offer['endsAt']) || $now < timeOf($offer['endsAt']);
}

// The offers that count by themselves now, and the one a code opens.
function automaticOffers(?array $offers, ?int $now = null): array
{
    return keep($offers ?? [], fn ($o) => empty($o['code']) && isRunning($o, $now));
}

function offerByCode(?array $offers, $code, ?int $now = null): ?array
{
    $wanted = normalizeCode($code);
    return $wanted === '' ? null : findWhere($offers ?? [], fn ($o) => ($o['code'] ?? null) === $wanted && isRunning($o, $now));
}

function isForPiece(array $offer, string $slug): bool
{
    return empty($offer['products']) || in_array($slug, $offer['products'], true);
}

// The offers a product's page names: those it is part of.
function offersFor(?array $offers, string $slug): array
{
    return keep(automaticOffers($offers), fn ($o) => $o['type'] === 'BUNDLE'
        ? some($o['groups'], fn ($g) => in_array($slug, $g['products'], true)) : isForPiece($o, $slug));
}

// ---------- Bundles ----------

// One more of this bundle out of the pieces left, dearest first; null when
// they aren't enough or it would save nothing.
function takeBundle(array $offer, array $left): ?array
{
    $units = [];
    foreach ($offer['groups'] as $group) {
        $need = $group['quantity'];
        foreach ($left as $i => $u) {
            while ($need > 0 && $left[$i]['count'] > 0 && in_array($u['slug'], $group['products'], true)) {
                $left[$i]['count'] -= 1;
                $need -= 1;
                $units[] = ['slug' => $u['slug'], 'price' => $u['price']];
            }
        }
        if ($need > 0) return null;
    }
    $full = 0;
    foreach ($units as $u) $full += $u['price'];
    $saving = money2($full - $offer['price']);
    return $saving > 0 ? compact('offer', 'units', 'full', 'saving', 'left') : null;
}

// The bundles that together save the most. Every mix is tried (up to a limit
// no real bag reaches), the one saving most first.
const MAX_TRIES = 4000;
function bestBundles(array $offers, array $units): array
{
    $bundles = [];
    foreach ($offers as $offer) {
        if ($offer['type'] !== 'BUNDLE') continue;
        $first = takeBundle($offer, $units);
        if ($first) $bundles[] = [$offer, $first['saving']];
    }
    usort($bundles, fn ($a, $b) => $b[1] <=> $a[1]);
    $best = ['saving' => 0, 'uses' => []];
    $tries = 0;
    $search = function (int $from, array $left, array $uses, $saving) use (&$search, &$best, &$tries, $bundles) {
        if ($saving > $best['saving'] + 0.001) $best = compact('saving', 'uses');
        for ($i = $from; $i < count($bundles) && $tries < MAX_TRIES; $i++) {
            $tries++;
            $use = takeBundle($bundles[$i][0], $left);
            if ($use) $search($i, $use['left'], array_merge($uses, [$use]), money2($saving + $use['saving']));
        }
    };
    $search(0, $units, [], 0);
    return $best;
}

// ---------- The whole bag ----------

// What $offer is counted on: the pieces it is for, less what bundles already
// took off them.
function baseOf(array $offer, array $lines, array $uses): array
{
    $pieces = 0;
    $amount = 0;
    foreach ($lines as $l) {
        if (!isForPiece($offer, $l['slug'])) continue;
        $pieces += $l['quantity'];
        $amount += $l['price'] * $l['quantity'];
    }
    foreach ($uses as $use) {
        foreach ($use['units'] as $u) if (isForPiece($offer, $u['slug'])) $amount -= $use['saving'] * ($u['price'] / $use['full']);
    }
    return ['pieces' => $pieces, 'amount' => money2(max(0, $amount))];
}

// What is still missing for an offer to count; null when nothing is.
function missingFor(array $offer, array $base): ?array
{
    if (!$base['pieces']) return ['why' => 'products'];
    if ($base['pieces'] < ($offer['minPieces'] ?? 0)) return ['why' => 'pieces', 'pieces' => $offer['minPieces'] - $base['pieces']];
    if ($base['amount'] < ($offer['minAmount'] ?? 0)) return ['why' => 'amount', 'amount' => money2($offer['minAmount'] - $base['amount'])];
    return null;
}

// What a bag comes to: lib/offers.js describes the answer.
function priceBag(array $lines, array $offers = [], ?array $coded = null): array
{
    $subtotal = 0;
    $units = [];
    foreach ($lines as $l) {
        $subtotal += $l['price'] * $l['quantity'];
        $key = $l['slug'] . '|' . $l['price'];
        $units[$key] ??= ['slug' => $l['slug'], 'price' => $l['price'], 'count' => 0];
        $units[$key]['count'] += $l['quantity'];
    }
    $subtotal = money2($subtotal);
    usort($units, fn ($a, $b) => $b['price'] <=> $a['price']);
    $bundles = bestBundles($offers, $units);

    // The customer's code is tried first, then the others.
    $tried = [];
    if ($coded) $tried[] = [$coded, true];
    foreach ($offers as $o) $tried[] = [$o, false];

    $best = ['saving' => $bundles['saving'], 'uses' => $bundles['uses'], 'off' => null, 'byCode' => false, 'amount' => 0];
    $codeNeeds = null;
    foreach ($tried as [$offer, $byCode]) {
        if ($offer['type'] !== 'PERCENT' && $offer['type'] !== 'AMOUNT') continue;
        $combines = !empty($offer['combines']);
        $uses = $combines ? $bundles['uses'] : [];
        $base = baseOf($offer, $lines, $uses);
        $needs = missingFor($offer, $base);
        if ($needs) {
            if ($byCode) $codeNeeds = $needs;
            continue;
        }
        // Percentages come to whole pounds: most customers pay in cash.
        $off = $offer['type'] === 'PERCENT' ? roundUp($base['amount'] * $offer['value'] / 100) : $offer['value'];
        $amount = money2(min($base['amount'], $off));
        $saving = money2($amount + ($combines ? $bundles['saving'] : 0));
        // The same saving: the customer's own code is the one that counts.
        if ($amount > 0 && ($saving > $best['saving'] + 0.001 || ($byCode && $saving >= $best['saving'] - 0.001))) {
            $best = ['saving' => $saving, 'uses' => $uses, 'off' => $offer, 'byCode' => $byCode, 'amount' => $amount];
        }
    }

    $discounts = [];
    foreach ($best['uses'] as $use) {
        $id = $use['offer']['id'];
        foreach ($discounts as $i => $d) if ($d['id'] === $id) { $discounts[$i]['amount'] = money2($d['amount'] + $use['saving']); continue 2; }
        $discounts[] = ['id' => $id, 'name' => $use['offer']['name'], 'code' => null, 'amount' => $use['saving']];
    }
    if ($best['off']) $discounts[] = ['id' => $best['off']['id'], 'name' => $best['off']['name'], 'code' => ($best['off']['code'] ?? null) ?: null, 'amount' => $best['amount']];
    $discount = 0;
    foreach ($discounts as $d) $discount += $d['amount'];
    $discount = money2($discount);

    // Free shipping, on what is left after the discounts.
    $freeShipping = null;
    $shippingNeeds = null;
    foreach ($tried as [$offer, $byCode]) {
        if ($offer['type'] !== 'SHIPPING') continue;
        $base = baseOf($offer, $lines, $best['uses']);
        if ($best['off']) $base['amount'] = money2(max(0, $base['amount'] - $best['amount']));
        $needs = missingFor($offer, $base);
        if (!$needs) $freeShipping ??= ['id' => $offer['id'], 'name' => $offer['name'], 'code' => ($offer['code'] ?? null) ?: null];
        elseif ($byCode) $codeNeeds = $needs;
        elseif (!$shippingNeeds && $needs['why'] !== 'products') {
            $pieces = $needs['why'] === 'pieces';
            $shippingNeeds = $needs + ['have' => $pieces ? $base['pieces'] : $base['amount'], 'of' => $pieces ? $offer['minPieces'] : $offer['minAmount']];
        }
    }

    $code = null;
    if ($coded) {
        $counted = $best['byCode'] || ($freeShipping && $freeShipping['id'] === $coded['id']);
        $code = $counted ? ['state' => 'applied'] : ($codeNeeds ? ['state' => 'needs'] + $codeNeeds : ['state' => 'better']);
    }
    return [
        'subtotal' => $subtotal, 'discounts' => $discounts, 'discount' => $discount, 'total' => money2($subtotal - $discount),
        'freeShipping' => $freeShipping, 'shippingNeeds' => $freeShipping ? null : $shippingNeeds, 'code' => $code,
    ];
}
