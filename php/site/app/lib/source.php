<?php
// Where the website's products and texts come from: what the Arena system
// last sent, or the samples until it has sent anything.

// The stock shown is the catalog's less what website orders hold that the
// catalog doesn't count yet (orders.php), so the last piece can't be sold
// twice between two syncs.
function getCatalog(): array
{
    $live = readJson('catalog.json');
    if (!$live) return dataFile('sample-catalog');
    $held = heldStock(catalogTime());
    if (!$held) return $live;
    foreach ($live['products'] as &$p) {
        foreach ($p['variants'] as &$v) if (isset($held[$v['sku']])) $v['stock'] = max(0, $v['stock'] - $held[$v['sku']]);
        unset($v);
    }
    unset($p);
    return $live;
}

// The products as the page being made shows them: read once.
function catalog(): array
{
    static $catalog = null;
    return $catalog ??= getCatalog();
}

function getSite(): array
{
    return readJson('site.json') ?? dataFile('sample-site');
}

// True once the Arena system has sent the real products.
function isLive(): bool
{
    return readJson('catalog.json') !== null;
}

// Ordering is open once the Arena system has sent the real products and at
// least one governorate has a shipping price.
function canOrder(): bool
{
    return isLive() && !empty(getSite()['shipping']);
}

// Whether search engines are asked to stay away: until Arena opens the
// website (Website → Connection), and always on an address that isn't its own
// (the host's temporary one), so Google never lists it twice.
function isHidden(): bool
{
    return (getSite()['open'] ?? false) !== true || !onOwnAddress();
}
