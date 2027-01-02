<?php
// The addresses the Shopify store used (lib/shopify.js), so links shared on
// Instagram and WhatsApp, and the pages Google knows, open the right page.

// Where an address without a language goes: [lang or null, path, query, hash].
function oldAddress(string $pathname, array $query): array
{
    $raw = keep(explode('/', $pathname), fn ($s) => $s !== '');
    $segments = array_map(fn ($s) => strtolower(trim(rawurldecode($s))), $raw);
    if (!every($segments, fn ($s) => mb_check_encoding($s, 'UTF-8'))) $segments = $raw = [];
    $lang = null;
    if (preg_match('/^(en|ar)-[a-z]{2}$/D', $segments[0] ?? '')) {
        $lang = substr(array_shift($segments), 0, 2);
        array_shift($raw);
    }
    unset($query['variant']);
    $to = fn ($path, $q = null, $hash = '') => [$lang, $path, $q ?? $query, $hash];
    [$first, $second, $third, $fourth] = array_slice($segments, 0, 4) + ['', '', '', ''];

    switch ($first) {
        case 'collections':
            if ($third === 'products' && $fourth !== '') return $to("products/$fourth");
            if (in_array($second, ['', 'all', 'vendors', 'types'], true)) return $to('shop');
            return $to("collections/$second");
        case 'products':
            return $to($second !== '' ? "products/$second" : 'shop');
        case 'pages':
            if (strpos($second, 'contact') !== false) return $to('contact');
            if (preg_match('/about|story|who-we/', $second)) return $to('about');
            if (preg_match('/shipping|delivery|return|refund|exchange|privacy|terms|faq|polic/', $second)) return $to('policies');
            return $to('');
        case 'policies':
            $policy = ['refund-policy' => 'exchange', 'shipping-policy' => 'shipping', 'privacy-policy' => 'privacy'][$second] ?? null;
            return $to('policies', null, $policy ? "#$policy" : '');
        case 'search':
            $q = str($query['q'] ?? '');
            return $to('shop', $q !== '' ? ['q' => cut($q, 80)] : []);
        case 'cart':
            return $to('cart');
    }
    if (in_array($first, ['account', 'blogs', 'apps', 'tools', 'checkout', 'checkouts', 'discount', 'a', 'password', 'gift_cards'], true)) return $to('');
    // An order's page from a Shopify email: /12345678/orders/... → tracking.
    if (preg_match('/^\d+$/D', $first) && in_array($second, ['orders', 'checkouts'], true)) return $to('track');
    // Anything else is one of the website's own addresses: as it was written.
    return $to(implode('/', $raw));
}

// For a product address that isn't on the website: the product whose address
// and name share the most words with it (at least half of them, and at least
// two), else the shop.
function nearestPage(array $catalog, string $slug, string $lang): string
{
    $words = keep(preg_split('/[^a-z0-9]+/', strtolower(trim($slug))), fn ($w) => strlen($w) > 1);
    $best = null;
    $bestScore = 0;
    foreach ($catalog['products'] as $p) {
        $text = strtolower("{$p['slug']} " . ($p['name']['en'] ?? ''));
        $score = count(keep($words, fn ($w) => strpos($text, $w) !== false));
        if ($score > $bestScore) [$best, $bestScore] = [$p, $score];
    }
    $needed = count($words) === 1 ? 1 : max(2, (int) ceil(count($words) / 2));
    return $best && $bestScore >= $needed ? "/$lang/products/{$best['slug']}" : "/$lang/shop";
}
