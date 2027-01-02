<?php
// The website's pages. page() finds the one for an address.

function page(string $lang, string $path): Answer
{
    [$first, $second, $more] = array_slice(explode('/', rawurldecode($path)), 0, 3) + ['', '', ''];
    if ($more === '' && $second !== '') {
        if ($first === 'collections') return collectionPage($lang, $second);
        if ($first === 'products') return productPage($lang, $second);
        if ($first === 'order') return pageAnswer($lang, orderPage($lang, $second));
        if ($first === 'confirm') return pageAnswer($lang, confirmPage($lang, $second));
    }
    $pages = [
        '' => 'homePage', 'shop' => 'shopPage', 'cart' => 'cartPage', 'checkout' => 'checkoutPage', 'track' => 'trackPage',
        'wishlist' => 'wishlistPage', 'about' => 'aboutPage', 'contact' => 'contactPage', 'policies' => 'policiesPage',
    ];
    return pageAnswer($lang, ($second === '' && isset($pages[$first]) ? $pages[$first] : 'notFoundPage')($lang));
}

function button(string $href, string $text, string $class = 'btn btn-primary'): Html
{
    return el('a', ['href' => $href, 'class' => $class], $text);
}

// ---------- Home ----------
// Everyone in a row on one studio floor, the pieces they wear, every piece
// with its sizes, the banners from Arena, the collections.

const MOST_PIECES = 8; // under each tab

// The collections shown with a photo, the first three of these there are.
const DOORS = ['hoodies-zip-ups', 'polo-cardigan', 'sweatpants', 't-shirts-polos', 'tops', 'hoodies'];

function homePage(string $lang): array
{
    $dict = dictionary($lang);
    $home = $dict['home'];
    $site = getSite();
    $catalog = catalog();
    $collections = $catalog['collections'];
    $season = collectionBySlug($catalog, 'winter-26') ?? findWhere($collections, fn ($c) => stripos("{$c['slug']} {$c['name']['en']}", 'winter') !== false) ?? $collections[0] ?? null;
    $inSeason = fn ($p) => $season && in_array($season['slug'], collectionsOf($p), true);
    $products = $catalog['products'];
    $pieces = sortProducts([...keep($products, $inSeason), ...keep($products, fn ($p) => !$inSeason($p))], 'featured');

    // Who stands in the row, and what they wear.
    $worn = function ($product, $color) use ($lang) {
        return ['href' => "/$lang/products/{$product['slug']}", 'name' => pick($product['name'], $lang), 'color' => pick(colorOf(catalog(), $color)['name'], $lang), 'price' => priceWords($product, $lang)['now']];
    };
    $people = array_map(function ($p) use ($catalog, $worn) {
        $other = wornWith($catalog, $p['product'], $p['color']);
        $pieces = array_merge([$worn($p['product'], $p['color'])], $other ? [$worn(...$other)] : []);
        return ['cut' => $p['cut'], 'worn' => $pieces, 'label' => implode(' + ', array_map(fn ($w) => "{$w['name']}, {$w['color']}", $pieces))];
    }, lineUp($catalog, keep($pieces, $inSeason), 'picturesOf'));

    // The first pieces of every tab, whichever is open.
    $part = fn ($p) => bottoms($p) ? 'bottoms' : 'tops';
    $listed = [];
    $inPart = ['tops' => 0, 'bottoms' => 0];
    foreach ($pieces as $i => $p) if ($inPart[$part($p)]++ < MOST_PIECES || $i < MOST_PIECES) $listed[] = ['part' => $part($p), 'card' => cardOf($p, $lang)];
    $tabs = [[null, $home['everything']]];
    foreach (['tops', 'bottoms'] as $key) if ($inPart[$key]) $tabs[] = [$key, $home[$key]];
    $piecesProps = ['title' => $home['pieces'], 'tabs' => $tabs, 'cards' => $listed, 'most' => MOST_PIECES, 'all' => ['href' => "/$lang/shop", 'text' => $home['viewAll']]];

    $doors = [];
    foreach (DOORS as $slug) {
        $c = collectionBySlug($catalog, $slug);
        $photo = $c ? collectionPhoto($catalog, $c) : null;
        if ($photo && count($doors) < 3) $doors[] = el('a', ['href' => "/$lang/collections/$slug"], photo($photo, ['alt' => '', 'sizes' => '(min-width: 750px) 34vw, 100vw']), el('span', [], pick($c['name'], $lang)));
    }

    return ['whole' => true, 'body' => group(
        // The video with ENTER opens in the browser, once per visit.
        el('dialog', island('intro', ['label' => $home['enter']], ['class' => 'intro', 'aria-label' => 'Arena Wear']),
            el('video', ['src' => '/arena-intro.mp4', 'poster' => '/arena-intro.jpg', 'muted' => true, 'loop' => true, 'playsinline' => true, 'preload' => 'none', 'aria-hidden' => 'true']),
            el('button', ['type' => 'button'], $home['enter'])),
        $people ? lineUpPart($home['pick'], $home['people'], $people) : el('section', ['class' => 'line line-empty'],
            el('h1', [], $season ? pick($season['name'], $lang) : 'Arena Wear'),
            el('p', [], pick($site['tagline'], $lang)),
            button($season ? "/$lang/collections/{$season['slug']}" : "/$lang/shop", $home['shopSeason'])),
        el('section', island('pieces', $piecesProps, ['class' => 'pieces']),
            el('div', ['class' => 'pieces-top'], el('h2', [], $home['pieces']), count($tabs) > 2
                ? el('div', ['class' => 'tabs', 'role' => 'group', 'aria-label' => $home['pieces']], array_map(fn ($t) => el('button', ['type' => 'button', 'aria-pressed' => $t[0] === null], $t[1]), $tabs)) : null),
            el('div', ['class' => 'product-grid'], array_map(fn ($c) => cardPart($c['card']), array_slice($listed, 0, MOST_PIECES))),
            button("/$lang/shop", $home['viewAll'], 'btn btn-outline view-all')),
        array_map(fn ($b) => el('section', ['class' => 'banner'],
            el('img', ['src' => resizedUrl($b['image'], 1920), 'alt' => '', 'loading' => 'lazy']),
            el('div', ['class' => 'banner-text'],
                el('div', [], pick($b['title'], $lang) ? el('h2', [], pick($b['title'], $lang)) : null, pick($b['text'], $lang) ? el('p', [], pick($b['text'], $lang)) : null),
                button("/$lang/{$b['link']}", pick($b['button'], $lang) ?: $home['shopSeason']))), $site['banners'] ?? []),
        count($doors) === 3 ? el('section', ['class' => 'doors', 'aria-label' => $dict['nav']['collections']], $doors) : null,
    )];
}

function lineUpPart(string $title, string $label, array $people): Html
{
    $on = intdiv(count($people) - 1, 2);
    return el('section', island('lineup', compact('title', 'label', 'people'), ['class' => 'line']),
        el('h1', [], $title),
        el('div', ['class' => 'line-row', 'role' => 'group', 'aria-label' => $label], array_map(fn ($p, $i) => el('button', ['type' => 'button', 'aria-pressed' => $i === $on, 'aria-label' => $p['label'], 'style' => '--r:' . $p['cut']['width'] / $p['cut']['height']],
            photo($p['cut']['src'], ['width' => $p['cut']['width'], 'height' => $p['cut']['height'], 'alt' => '', 'sizes' => '220px', 'loading' => 'eager', 'fetchpriority' => $i === $on ? 'high' : null])), $people, array_keys($people))),
        el('div', ['class' => 'worn', 'aria-live' => 'polite'], array_map(fn ($w) => el('a', ['href' => $w['href']], el('span', [], $w['name'], el('small', [], $w['color'])), el('b', [], $w['price'])), $people[$on]['worn'])),
    );
}

// ---------- The shop: every product, or one collection ----------

function collectionPage(string $lang, string $slug): Answer
{
    $collection = collectionBySlug(catalog(), $slug);
    // An address that isn't a collection here (an old Shopify one): the shop.
    return $collection ? pageAnswer($lang, shopPage($lang, $collection)) : redirectTo("/$lang/shop");
}

function shopPage(string $lang, ?array $collection = null): array
{
    $dict = dictionary($lang);
    $shop = $dict['shop'];
    $catalog = catalog();
    $filters = parseFilters($_GET);
    if ($collection) $filters['collection'] = $collection['slug'];
    $products = sortProducts(filterProducts($catalog, $filters), $filters['sort']);
    $path = $collection ? "collections/{$collection['slug']}" : 'shop';
    $title = $collection ? pick($collection['name'], $lang) : $shop['allProducts'];
    $props = [
        'basePath' => "/$lang/$path", 'filters' => $filters, 'palette' => obj($catalog['colors']), 'lang' => $lang, 'dict' => $shop + ['oneSize' => $dict['product']['oneSize']],
        'facets' => facetsOf($catalog, $collection ? keep($catalog['products'], fn ($p) => in_array($collection['slug'], collectionsOf($p), true)) : $catalog['products']),
        'count' => count($products), 'fixedCollection' => $collection !== null,
    ];
    return ['title' => $title, 'path' => $path, 'body' => el('div', ['class' => 'container shop'],
        el('h1', ['class' => 'page-title'], $filters['q'] !== '' ? fill($shop['resultsFor'], ['q' => $filters['q']]) : $title),
        el('div', ['class' => 'shop-layout'],
            shopControls($props),
            el('div', ['class' => 'shop-results'], $products ? gridPart($products, $lang, true) : el('div', ['class' => 'sheet empty-state'],
                el('p', [], $shop['noResults']), el('p', ['class' => 'hint'], $shop['noResultsHint']), button("/$lang/$path", $shop['clear'], 'btn btn-outline')))))];
}

// The search, sort and filters as they are when closed: what opens is made
// in the browser (components/ShopControls.js).
function shopControls(array $props): Html
{
    ['filters' => $f, 'dict' => $d, 'count' => $count, 'fixedCollection' => $fixed] = $props;
    $active = count($f['sizes']) + count($f['colors']) + (int) ($f['min'] !== null || $f['max'] !== null) + (int) $f['inStock'] + (int) (!$fixed && $f['collection']);
    $groups = array_filter([$d['availability'], $d['price'], $fixed ? null : $d['collection'], $d['sizes'], $d['colors']]);
    return el('div', island('shop', $props, ['class' => 'shop-controls', 'aria-busy' => false]),
        $fixed ? null : el('form', ['class' => 'search-field', 'role' => 'search'], icon('search'),
            el('input', ['id' => 'search', 'type' => 'search', 'value' => $f['q'], 'placeholder' => $d['searchPlaceholder'], 'aria-label' => $d['searchLabel'], 'enterkeyhint' => 'search'])),
        el('div', ['class' => 'shop-toolbar'],
            el('div', ['class' => 'desktop-filters'],
                array_map(fn ($title) => el('details', ['class' => 'filter-group', 'name' => 'catalog-filters'], el('summary', [], $title, icon('chevron', 13))), $groups),
                $active ? el('button', ['type' => 'button', 'class' => 'link-button'], "{$d['clear']} ($active)") : null),
            el('button', ['type' => 'button', 'class' => 'filter-button', 'aria-haspopup' => 'dialog'], icon('filter', 16), $d['filter'] . ($active ? " ($active)" : '')),
            el('span', ['class' => 'shop-count', 'aria-live' => 'polite'], $count === 1 ? $d['countOne'] : fill($d['count'], ['n' => $count])),
            el('label', ['class' => 'sort-field'], $d['sort'], icon('chevron', 13), el('select', ['aria-label' => $d['sort']], array_map(fn ($key) => el('option', ['value' => $key, 'selected' => $f['sort'] === $key], $d['sorts'][$key]), array_keys($d['sorts'])))),
            el('div', ['class' => 'density'], array_map(fn ($small) => el('button', ['type' => 'button', 'class' => $small ? 'small' : 'large', 'aria-label' => $small ? $d['smallPhotos'] : $d['bigPhotos'], 'aria-pressed' => false], el('span', ['aria-hidden' => 'true'])), [false, true]))),
    );
}

// ---------- A product ----------

function productPage(string $lang, string $slug): Answer
{
    $product = productBySlug(catalog(), $slug);
    // An address that isn't a product here (an old Shopify one, or a product
    // taken off the website): the closest product, else the shop.
    if (!$product) return redirectTo(nearestPage(catalog(), $slug, $lang));
    $name = pick($product['name'], $lang);
    $description = pick($product['description'] ?? '', $lang);
    $photos = [];
    foreach ($product['colors'] as $color) array_push($photos, ...photosFor($product, $color));
    $others = relatedProducts(catalog(), $product);
    // What Google reads about the product: name, price, in stock or not.
    $about = [
        '@context' => 'https://schema.org', '@type' => 'Product', 'name' => $name, 'description' => $description,
        'sku' => $product['variants'][0]['sku'], 'brand' => ['@type' => 'Brand', 'name' => 'Arena Wear'],
    ] + ($photos ? ['image' => array_map(fn ($u) => siteUrl() . $u, $photos)] : []) + ['offers' => [
        '@type' => 'Offer', 'url' => siteUrl() . "/$lang/products/$slug", 'priceCurrency' => 'EGP', 'price' => $product['price'],
        'availability' => isInStock($product) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    ]];
    return pageAnswer($lang, ['title' => $name, 'description' => $description, 'path' => "products/$slug", 'image' => $photos[0] ?? null, 'body' => el('div', ['class' => 'product-page'],
        el('script', ['type' => 'application/ld+json'], scriptJson($about)),
        productTop($product, $lang),
        reviewsPart($lang, $slug),
        $others ? el('section', ['class' => 'pieces'], el('div', ['class' => 'pieces-top'], el('h2', [], dictionary($lang)['product']['related'])), gridPart($others, $lang)) : null)]);
}

// ---------- The bag, the checkout, the order ----------

function stepsPart(string $lang, int $step): Html
{
    $labels = $lang === 'ar' ? ['السلة', 'الشحن والدفع', 'تأكيد الطلب'] : ['Bag', 'Delivery & payment', 'Confirmation'];
    return el('ol', ['class' => 'checkout-steps'], array_map(fn ($label, $i) => el('li', ['aria-current' => $i === $step ? 'step' : null, 'class' => $i <= $step ? 'reached' : ''], el('span', [], $i < $step ? '✓' : $i + 1), $label), $labels, [0, 1, 2]));
}

// What CartView needs, on the bag's page and in its panel.
function cartProps(string $lang, array $site, array $dict): array
{
    return [
        'lang' => $lang, 'dict' => ['cart' => $dict['cart'], 'product' => $dict['product']], 'threshold' => $site['freeShippingAt'] ?? null,
        'delivery' => delivery($site, $lang), 'returns' => returns($site, $lang), 'canCheckout' => canOrder(),
    ];
}

function cartPage(string $lang): array
{
    $dict = dictionary($lang);
    $products = catalog()['products'];
    $pairs = [];
    foreach ($products as $p) $pairs[$p['slug']] = array_column(complements(catalog(), $p), 'slug');
    $wanted = array_flip(array_merge([], ...array_values($pairs)));
    $cards = [];
    foreach ($products as $p) if (isset($wanted[$p['slug']])) $cards[$p['slug']] = cardOf($p, $lang);
    $suggestions = array_slice(keep($products, 'isInStock'), 0, 4);
    $props = cartProps($lang, getSite(), $dict) + ['pairs' => obj($pairs), 'cards' => obj($cards), 'suggestions' => $suggestions ? [
        'title' => $dict['product']['related'], 'href' => "/$lang/shop", 'all' => $dict['home']['viewAll'], 'cards' => array_map(fn ($p) => cardOf($p, $lang), $suggestions),
    ] : null];
    return ['title' => $dict['cart']['title'], 'path' => 'cart', 'robots' => 'noindex', 'body' => el('div', ['class' => 'container cart-page'],
        stepsPart($lang, 0),
        el('h1', ['class' => 'page-title'], $dict['cart']['title']),
        el('p', island('cart', $props, ['class' => 'cart-loading']), $dict['cart']['loading']))];
}

function checkoutPage(string $lang): array
{
    $dict = dictionary($lang);
    $site = getSite();
    $body = canOrder() ? el('p', island('checkout', [
        'lang' => $lang, 'dict' => ['checkout' => $dict['checkout'], 'cart' => $dict['cart'], 'product' => $dict['product'], 'order' => $dict['order']],
        'threshold' => $site['freeShippingAt'] ?? null, 'governorates' => array_map(fn ($g) => $g + ['estimate' => delivery($site, $lang)], $site['shipping']),
        'exchange' => returns($site, $lang), 'instapay' => $site['instapay'] ?? '',
    ], ['class' => 'cart-loading']), $dict['cart']['loading'])
        : el('div', ['class' => 'sheet cart-empty'], el('p', [], $dict['checkout']['closed']), button("/$lang/cart", $dict['checkout']['backToCart'], 'btn btn-outline'));
    return ['title' => $dict['checkout']['title'], 'path' => 'checkout', 'robots' => 'noindex',
        'body' => el('div', ['class' => 'container checkout-page'], stepsPart($lang, 1), el('h1', ['class' => 'page-title'], $dict['checkout']['title']), $body)];
}

// The thank-you page after ordering, and the customer's order page later:
// /en/order/W-10001?t=<the order's secret>. Without the secret, nothing.
function orderPage(string $lang, string $number): array
{
    $dict = dictionary($lang);
    $words = $dict['order'];
    $found = findOrder($number);
    $page = ['title' => $words['details'], 'robots' => 'noindex, nofollow'];
    if (!$found || !hash_equals($found['token'], str($_GET['t'] ?? null))) {
        return $page + ['body' => el('div', ['class' => 'container not-found'], el('h1', ['class' => 'page-title'], $words['notFound']), button("/$lang/track", $words['track']))];
    }
    $order = publicOrder($found);
    $site = getSite();
    $ar = $lang === 'ar';
    $chat = whatsappLink($site, implode("\n", [
        $words['whatsappIntro'], fill($words['whatsappOrder'], ['number' => $order['number']]),
        ...array_map(fn ($l) => "• {$l['quantity']} × " . ($ar ? $l['nameAr'] ?: $l['name'] : $l['name']) . ' (' . ($ar ? $l['colorNameAr'] ?: $l['colorName'] : $l['colorName']) . ", {$l['size']})", $order['items']),
        fill($words['whatsappTotal'], ['total' => formatPrice($order['total'], $lang)]),
    ]));
    if (metaPixel()) islands('purchase', ['order' => $order]);
    $days = pick($site['delivery'] ?? '', $lang);
    $instapay = $order['payment']['method'] === 'INSTAPAY';
    // The WhatsApp message with the link to say yes (messages.php).
    $asked = !empty($found['message']['asks']) && $found['message']['state'] !== 'FAILED' && !isset($found['answer']) && in_array($order['status'], ['RECEIVED', 'PENDING'], true);
    return $page + ['body' => el('div', ['class' => 'container order-page'],
        stepsPart($lang, 2),
        el('div', ['class' => 'sheet order-hero'],
            el('div', ['class' => 'receipt-number', 'dir' => 'ltr'], $order['number']),
            el('h1', ['class' => 'page-title'], fill($words['title'], ['name' => explode(' ', $order['customer']['name'])[0]])),
            el('p', ['class' => 'lead'], fill($words['placed'], ['number' => $order['number']]), ' ', $days ? fill($words['next'], ['days' => $days]) : ''),
            $instapay ? el('p', ['class' => 'lead'], fill($words['instapayCheck'], ['reference' => $order['payment']['reference']])) : null,
            $asked ? el('p', ['class' => 'lead'], $words['confirmAsked']) : null,
            el('div', ['class' => 'order-actions'],
                $chat ? el('a', ['href' => $chat, 'target' => '_blank', 'rel' => 'noopener noreferrer', 'class' => 'btn btn-primary'], icon('chat'), ' ', $words['whatsapp']) : null,
                button("/$lang/shop", $words['continue'], 'btn btn-outline'))),
        el('div', ['class' => 'order-grid'],
            el('section', ['class' => 'sheet order-card'],
                orderStatus($order, $words),
                el('p', ['class' => 'hint'], "{$words['deliverTo']}: " . ($ar ? $order['customer']['governorateAr'] : $order['customer']['governorate']) . " · {$order['customer']['area']}")),
            el('section', ['class' => 'sheet order-card'], el('h2', ['class' => 'order-card-title'], $words['details']), orderLines($order, $dict, $lang))))];
}

// Opened from the message on the customer's WhatsApp: /ar/confirm/W-10001-<code>.
// Their yes, or their wish to cancel (client/main.js sends it).
function confirmPage(string $lang, string $code): array
{
    $dict = dictionary($lang);
    $words = $dict['order'];
    $found = orderToConfirm($code);
    $page = ['title' => $words['confirmTitle'], 'robots' => 'noindex, nofollow'];
    if (!$found) return $page + ['body' => el('div', ['class' => 'container not-found'], el('h1', ['class' => 'page-title'], $words['notFound']), button("/$lang/track", $words['track']))];
    $order = publicOrder($found);
    $answer = $found['answer']['is'] ?? null;
    $open = canAnswer($found);
    $chat = whatsappLink(getSite(), fill($words['whatsappOrder'], ['number' => $order['number']]));
    $choice = fn ($value, $text, $class) => el('button', ['type' => 'button', 'class' => $class, 'data-answer' => $value, 'data-code' => $code], $text);
    $stopped = $order['status'] === 'CANCELLED';
    return $page + ['body' => el('div', ['class' => 'container order-page'],
        el('div', ['class' => 'sheet order-hero'],
            el('div', ['class' => 'receipt-number', 'dir' => 'ltr'], $order['number']),
            el('h1', ['class' => 'page-title'], !$open ? $words['details'] : ($answer === 'YES' ? $words['confirmYes'] : ($answer === 'CANCEL' ? $words['confirmCancel'] : $words['confirmTitle']))),
            $open ? el('p', ['class' => 'lead'], $answer === 'YES' ? $words['confirmYesText'] : ($answer === 'CANCEL' ? $words['confirmCancelText'] : fill($words['confirmText'], ['name' => explode(' ', $order['customer']['name'])[0]])))
                : ($stopped ? null : el('p', ['class' => 'lead'], $words['confirmLate'])),
            el('div', ['class' => 'order-actions'],
                $open && $answer !== 'YES' ? $choice('YES', $words['confirmButton'], 'btn btn-primary') : null,
                $open && $answer !== 'CANCEL' ? $choice('CANCEL', $words['cancelButton'], 'btn btn-outline') : null,
                $chat ? el('a', ['href' => $chat, 'target' => '_blank', 'rel' => 'noopener noreferrer', 'class' => 'btn btn-outline'], icon('chat'), ' ', $words['confirmChat']) : null),
            el('p', ['class' => 'field-error', 'role' => 'alert', 'data-problem' => $words['confirmProblem']])),
        el('div', ['class' => 'order-grid'],
            el('section', ['class' => 'sheet order-card'],
                orderStatus($order, $words),
                el('p', ['class' => 'hint'], "{$words['deliverTo']}: " . ($lang === 'ar' ? $order['customer']['governorateAr'] : $order['customer']['governorate']) . " · {$order['customer']['area']}")),
            el('section', ['class' => 'sheet order-card'], el('h2', ['class' => 'order-card-title'], $words['details']), orderLines($order, $dict, $lang))))];
}

// Where an order stands, and what is in it: components/OrderSummary.js.
function orderStatus(array $order, array $words): Html
{
    $stopped = in_array($order['status'], ['CANCELLED', 'RETURNED'], true);
    $step = ['RECEIVED' => 0, 'PENDING' => 0, 'PACKING' => 1, 'READY' => 1, 'SHIPPED' => 2, 'DELIVERED' => 3][$order['status']] ?? 0;
    return el('div', ['class' => 'order-status'],
        el('div', ['class' => 'order-status-head'], el('span', ['class' => 'hint'], $words['status']), el('strong', ['class' => $stopped ? 'status-stopped' : null], $words['statuses'][$order['status']] ?? $order['status'])),
        $stopped ? el('p', ['class' => 'hint'], $words['cancelled']) : el('ol', ['class' => 'steps', 'aria-label' => $words['status']], array_map(fn ($label, $i) => el('li', ['class' => $i < $step ? 'done' : ($i === $step ? 'current' : null), 'aria-current' => $i === $step ? 'step' : null],
            el('span', ['class' => 'step-dot', 'aria-hidden' => 'true']), el('span', [], $label)), $words['steps'], array_keys($words['steps']))),
        $order['trackingNumber'] ? el('p', ['class' => 'hint'], "{$words['trackingNumber']}: ", el('strong', ['class' => 'mono', 'dir' => 'ltr'], $order['trackingNumber'])) : null,
    );
}

function orderLines(array $order, array $dict, string $lang): Html
{
    $ar = $lang === 'ar';
    $words = $dict['checkout'];
    $row = fn ($class, $name, $amount) => el('div', ['class' => "summary-row$class"], $name, $amount);
    return el('div', ['class' => 'order-lines'],
        el('ul', [], array_map(fn ($l) => el('li', [],
            el('span', [], el('strong', [], $ar ? $l['nameAr'] ?: $l['name'] : $l['name']),
                el('span', ['class' => 'hint'], ($ar ? $l['colorNameAr'] ?: $l['colorName'] : $l['colorName']) . ' · ' . ($l['size'] === 'One size' ? $dict['product']['oneSize'] : $l['size']) . " · × {$l['quantity']}")),
            el('span', ['class' => 'num'], formatPrice($l['total'], $lang))), $order['items'])),
        $row(' small', el('span', [], $words['subtotal']), el('span', [], formatPrice($order['subtotal'], $lang))),
        // The mark before the minus keeps it on the number's left in Arabic too.
        array_map(fn ($d) => $row(' small off', el('span', [], pick($d['name'], $lang), $d['code'] ? [' · ', el('bdi', ['class' => 'mono'], $d['code'])] : null), el('span', ['class' => 'num'], "\u{200e}−" . formatPrice($d['amount'], $lang))), $order['discounts']),
        $row(' small', el('span', [], $words['shipping']), el('span', [], $order['freeShipping'] ? $words['free'] : formatPrice($order['shipping'], $lang))),
        $row('', el('span', [], $words['total']), el('strong', [], formatPrice($order['total'], $lang))),
        el('p', ['class' => 'hint'], "{$dict['order']['paidBy']}: " . ($order['payment']['method'] === 'INSTAPAY' ? $words['instapay'] : $words['cod']),
            $order['payment']['reference'] !== '' ? [' · ', el('span', ['dir' => 'ltr'], $order['payment']['reference'])] : null),
    );
}

// Find an order by its number and the mobile number it was placed with.
function trackPage(string $lang): array
{
    $dict = dictionary($lang);
    $t = $dict['track'];
    $field = fn ($id, $label, $attributes) => el('div', ['class' => 'co-field'], el('label', ['for' => $id], $label), el('input', ['id' => $id] + $attributes + ['value' => '', 'required' => true]));
    return ['title' => $t['title'], 'description' => $t['intro'], 'path' => 'track', 'body' => el('div', ['class' => 'container text-page track-page'],
        el('h1', ['class' => 'page-title'], $t['title']),
        el('p', ['class' => 'lead'], $t['intro']),
        el('form', island('track', ['lang' => $lang, 'dict' => ['track' => $t, 'order' => $dict['order'], 'checkout' => $dict['checkout'], 'product' => $dict['product']]], ['class' => 'sheet track-form']),
            $field('tr-number', $t['number'], ['class' => 'input mono', 'dir' => 'ltr', 'placeholder' => $t['numberPlaceholder']]),
            $field('tr-phone', $t['phone'], ['class' => 'input', 'type' => 'tel', 'inputmode' => 'tel', 'dir' => 'ltr', 'placeholder' => '01xxxxxxxxx']),
            el('button', ['type' => 'submit', 'class' => 'btn btn-primary'], $t['find'])))];
}

// ---------- The rest ----------

function wishlistPage(string $lang): array
{
    $ar = $lang === 'ar';
    $cards = [];
    foreach (catalog()['products'] as $p) $cards[$p['slug']] = cardOf($p, $lang);
    return ['whole' => true, 'robots' => 'noindex', 'body' => el('div', ['class' => 'container shop'],
        el('h1', ['class' => 'page-title'], $ar ? 'المفضلة' : 'Wishlist'),
        el('p', ['class' => 'hint'], $ar ? 'محفوظة على المتصفح ده' : 'Saved in this browser'),
        el('p', island('saved', ['cards' => obj($cards), 'lang' => $lang], ['role' => 'status']), '…'))];
}

function aboutPage(string $lang): array
{
    $dict = dictionary($lang);
    // Someone from the row on the home page, when there is one.
    $model = lineUp(catalog(), catalog()['products'], 'picturesOf')[0] ?? null;
    return ['title' => $dict['about']['title'], 'path' => 'about', 'body' => el('div', ['class' => 'container text-page about'],
        el('div', ['class' => 'about-copy'],
            el('h1', ['class' => 'page-title'], $dict['about']['title']),
            array_map(fn ($p) => el('p', [], $p), pick(getSite()['about'], $lang) ?: []),
            button("/$lang/shop", $dict['home']['shopAll'])),
        $model ? el('div', ['class' => 'stage'], figure($model, '', '(min-width: 900px) 40vw, 90vw')) : null)];
}

function contactPage(string $lang): array
{
    $c = dictionary($lang)['contact'];
    $site = getSite();
    $chat = whatsappLink($site);
    $phone = $site['phone'] ?? '';
    $card = fn ($icon, $label, $value, $more = []) => group(icon($icon), el('span', ['class' => 'contact-label'], $label), el('span', ['class' => 'contact-value'] + $more, $value));
    return ['title' => $c['title'], 'description' => $c['intro'], 'path' => 'contact', 'body' => el('div', ['class' => 'container text-page'],
        el('h1', ['class' => 'page-title'], $c['title']),
        el('p', ['class' => 'lead'], $c['intro']),
        el('div', ['class' => 'contact-grid'],
            $chat ? el('a', ['class' => 'sheet contact-card', 'href' => $chat, 'target' => '_blank', 'rel' => 'noopener noreferrer'], $card('chat', $c['whatsApp'], $c['chat'])) : null,
            $phone !== '' ? el('a', ['class' => 'sheet contact-card', 'href' => 'tel:' . preg_replace('/\s+/', '', $phone)], $card('phone', $c['phone'], $phone, ['dir' => 'ltr'])) : null,
            el('div', ['class' => 'sheet contact-card'], $card('pin', $c['store'], pick($site['store']['name'], $lang)), el('span', ['class' => 'hint'], pick($site['store']['address'], $lang))),
            el('div', ['class' => 'sheet contact-card'], $card('clock', $c['hours'], pick($site['hours'], $lang)))))];
}

function policiesPage(string $lang): array
{
    $p = dictionary($lang)['policies'];
    $site = getSite();
    $policies = $site['policies'];
    $tabs = $sections = [];
    foreach ($policies as $key => $policy) {
        $title = pick($policy['title'], $lang);
        $tabs[] = el('a', ['href' => "#$key"], $title);
        $sections[] = el('section', ['id' => $key, 'class' => 'policy'],
            el('h2', [], $title),
            array_map(fn ($line) => el('p', [], $line), pick($policy['body'], $lang) ?: []),
            $key === 'shipping' && !empty($site['shipping']) ? el('table', ['class' => 'ship-table'],
                el('caption', [], $p['shippingPrices']),
                el('thead', [], el('tr', [], el('th', ['scope' => 'col'], $p['governorate']), el('th', ['scope' => 'col'], $p['price']))),
                el('tbody', [], array_map(fn ($g) => el('tr', [], el('th', ['scope' => 'row'], pick($g['name'], $lang)), el('td', [], formatPrice($g['price'], $lang))), $site['shipping']))) : null);
    }
    return ['title' => $p['title'], 'path' => 'policies', 'body' => el('div', ['class' => 'container text-page policies'],
        el('h1', ['class' => 'page-title'], $p['title']),
        el('div', ['class' => 'sheet'],
            el('p', [], delivery($site, $lang)),
            el('p', [], returns($site, $lang)),
            el('nav', ['class' => 'policy-tabs', 'aria-label' => $p['title']], $tabs),
            $sections))];
}

function notFoundPage(string $lang): array
{
    $n = dictionary($lang)['notFound'];
    return ['whole' => true, 'robots' => 'noindex', 'status' => 404, 'body' => el('div', ['class' => 'container not-found'],
        el('h1', ['class' => 'page-title'], $n['title']), el('p', ['class' => 'lead'], $n['text']), button("/$lang/shop", $n['back']))];
}
