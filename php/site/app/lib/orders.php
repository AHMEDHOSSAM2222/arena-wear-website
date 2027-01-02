<?php
// Orders placed on the website (lib/orders.js says how they travel).
//
// Each is a file, orders/<number>.json, until and after the Arena system
// collects it. Two lists beside them save reading every order on each visit:
//
//   orders/index.json   what is looked for among all orders
//   orders/open.json    the pieces of those the catalog doesn't count yet
//
// Both can be made again from the orders (rebuildLists), and are when they
// don't match them.

const ORDER_NUMBER = '/^W-\d{5,}$/D';
const PAYMENT_METHODS = ['COD', 'INSTAPAY'];
const MAX_LINES = 20;
const ARENA_STATUSES = ['RECEIVED', 'PENDING', 'PACKING', 'READY', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED'];

// A request the website can't do, with the answer it gets.
class Refused extends Exception
{
    public int $status;
    public array $extra;

    public function __construct(string $message, int $status = 400, array $extra = [])
    {
        parent::__construct($message);
        $this->status = $status;
        $this->extra = $extra;
    }
}

// ---------- Placing an order: no files ----------

// The order as it will be saved: the customer's details checked, every line
// priced from the catalog now (never from what the browser sent), stock
// checked, the offers and the customer's code taken off, and the shipping
// for the governorate added.
function priceOrder(array $catalog, array $site, array $input): array
{
    $errors = [];
    $name = cleanLine($input['name'] ?? null, 120);
    if (mb_strlen($name) < 2) $errors['name'] = 'name';
    $phone = normalizePhone($input['phone'] ?? null);
    if (!$phone) $errors['phone'] = 'phone';
    $phone2 = !empty($input['phone2']) ? normalizePhone($input['phone2']) : null;
    if (!empty($input['phone2']) && !$phone2) $errors['phone2'] = 'phone';
    $area = cleanLine($input['area'] ?? null, 120);
    if (mb_strlen($area) < 2) $errors['area'] = 'area';
    $address = cleanText($input['address'] ?? null, 500);
    if (mb_strlen($address) < 5) $errors['address'] = 'address';
    $notes = cleanText($input['notes'] ?? null, 500);
    $governorate = findWhere($site['shipping'] ?? [], fn ($g) => $g['name']['en'] === ($input['governorate'] ?? null));
    if (!$governorate) $errors['governorate'] = 'governorate';
    $method = in_array($input['paymentMethod'] ?? null, PAYMENT_METHODS, true) ? $input['paymentMethod'] : null;
    if (!$method || ($method === 'INSTAPAY' && empty($site['instapay']))) $errors['paymentMethod'] = 'paymentMethod';
    $reference = $method === 'INSTAPAY' ? cleanLine($input['reference'] ?? null, 60) : '';
    if ($method === 'INSTAPAY' && mb_strlen($reference) < 4) $errors['reference'] = 'reference';
    if ($errors) throw new Refused('Some details are missing or not right', 400, ['errors' => $errors]);

    $raw = is_array($input['items'] ?? null) ? array_values($input['items']) : [];
    if (!$raw) throw new Refused('The cart is empty', 400, ['errors' => ['items' => 'empty']]);
    if (count($raw) > MAX_LINES) throw new Refused('Too many different pieces in one order');

    $lines = [];
    $problems = [];
    foreach ($raw as $item) {
        $item = is_array($item) ? $item : [];
        $sku = cleanLine($item['sku'] ?? null, 100);
        $quantity = num($item['quantity'] ?? null);
        if ($sku === '' || !is_int($quantity) || $quantity < 1 || $quantity > MAX_PER_LINE) throw new Refused('A line of the cart is not right');
        if (some($lines, fn ($l) => $l['sku'] === $sku)) throw new Refused('A piece is in the cart twice');
        [$p, $v] = pieceBySku($catalog, $sku);
        if (!$p) { $problems[] = ['sku' => $sku, 'available' => 0]; continue; }
        $available = max(0, $v['stock']);
        if ($quantity > $available) $problems[] = ['sku' => $sku, 'available' => $available];
        $price = variantPrice($p, $v);
        $color = colorOf($catalog, $v['color'])['name'];
        $lines[] = [
            'sku' => $sku, 'slug' => $p['slug'], 'quantity' => $quantity, 'price' => $price, 'total' => round2($price * $quantity),
            'name' => pick($p['name'], 'en'), 'nameAr' => pick($p['name'], 'ar'),
            'color' => $v['color'], 'colorName' => pick($color, 'en'), 'colorNameAr' => pick($color, 'ar'),
            'size' => $v['size'],
        ];
    }
    if ($problems) throw new Refused('Some pieces are no longer available in that quantity', 409, ['problems' => $problems]);

    $code = normalizeCode($input['code'] ?? null);
    $coded = $code !== '' ? offerByCode($site['offers'] ?? [], $code) : null;
    if ($code !== '' && !$coded) throw new Refused('This code is not valid any more', 409, ['errors' => ['code' => 'unknown']]);
    $bag = priceBag($lines, automaticOffers($site['offers'] ?? []), $coded);
    $shipping = $bag['freeShipping'] ? 0 : round2(shippingFee($bag['total'], $governorate['price'], $site['freeShippingAt'] ?? null));
    $total = round2($bag['total'] + $shipping);
    if (isset($input['expectedTotal']) && abs(num($input['expectedTotal']) - $total) > 0.005) {
        throw new Refused('The prices changed since you opened your cart — check the new total', 409, ['total' => $total]);
    }
    return [
        'lang' => ($input['lang'] ?? null) === 'ar' ? 'ar' : 'en',
        'customer' => [
            'name' => $name, 'phone' => $phone, 'phone2' => $phone2,
            'governorate' => $governorate['name']['en'], 'governorateAr' => $governorate['name']['ar'],
            'area' => $area, 'address' => $address, 'notes' => $notes,
        ],
        'items' => $lines,
        'subtotal' => $bag['subtotal'], 'discounts' => $bag['discounts'], 'discount' => $bag['discount'],
        'shipping' => $shipping, 'freeShipping' => $bag['freeShipping'], 'total' => $total,
        'payment' => ['method' => $method, 'reference' => $reference],
    ];
}

function round2($n)
{
    return whole(roundUp($n * 100) / 100);
}

// A piece and its product: [product, variant], or [null, null].
function pieceBySku(array $catalog, $sku): array
{
    foreach ($catalog['products'] as $p) foreach ($p['variants'] as $v) if ($v['sku'] === $sku) return [$p, $v];
    return [null, null];
}

// ---------- Storage ----------

function ordersDir(): string
{
    return storageDir() . '/orders';
}

function findOrder($number): ?array
{
    if (!is_string($number) || !preg_match(ORDER_NUMBER, $number)) return null;
    $text = @file_get_contents(ordersDir() . "/$number.json");
    return $text === false ? null : json_decode($text, true);
}

function orderFiles(): array
{
    $numbers = [];
    foreach (@scandir(ordersDir()) ?: [] as $name) if (preg_match('/^(W-\d+)\.json$/D', $name, $m)) $numbers[] = $m[1];
    natsort($numbers);
    return array_values($numbers);
}

function indexEntry(array $order): array
{
    $ids = [];
    foreach ([...($order['discounts'] ?? []), $order['freeShipping'] ?? null] as $d) if ($d) $ids[] = $d['id'];
    $entry = ['status' => $order['status'], 'createdAt' => $order['createdAt'], 'receivedAt' => $order['arena']['receivedAt'] ?? null, 'phone' => $order['customer']['phone'] ?? null, 'offers' => $ids];
    if (isset($order['message'])) $entry['message'] = $order['message']['state'];
    if (isset($order['answer']) && empty($order['answer']['takenAt'])) $entry['answer'] = true;
    if (isset($order['ads'])) $entry['ads'] = array_intersect_key($order['ads'], ['waiting' => 1, 'sentAt' => 1, 'triedAt' => 1, 'tries' => 1, 'problem' => 1]);
    return $entry;
}

// The lists, while an order changes: read at the start, written at the end.
function changeOrders(callable $task)
{
    return oneAtATime('orders', function () use ($task) {
        global $jsonRead, $orderLists;
        unset($jsonRead['orders/index.json'], $jsonRead['orders/open.json']);
        $orderLists = ['index' => readJson('orders/index.json'), 'open' => readJson('orders/open.json'), 'changed' => false];
        if ($orderLists['index'] === null || $orderLists['open'] === null) rebuildLists();
        try {
            return $task();
        } finally {
            writeLists();
            $orderLists = null;
        }
    });
}

function writeLists(): void
{
    global $orderLists;
    if (!$orderLists['changed']) return;
    writeJson('orders/index.json', obj($orderLists['index']));
    writeJson('orders/open.json', obj($orderLists['open']));
    $orderLists['changed'] = false;
}

// Inside changeOrders: the order's place in the lists.
function listOrder(array $order): void
{
    global $orderLists;
    $number = $order['number'];
    $entry = indexEntry($order);
    $orderLists['index'][$number] = $entry;
    unset($orderLists['open'][$number]);
    if (holdsStock($entry, catalogTime())) {
        $pieces = [];
        foreach ($order['items'] as $l) $pieces[] = [$l['sku'], $l['quantity']];
        $orderLists['open'][$number] = ['status' => $entry['status'], 'receivedAt' => $entry['receivedAt'], 'pieces' => $pieces];
    }
    $orderLists['changed'] = true;
}

function rebuildLists(): void
{
    global $orderLists;
    $orderLists = ['index' => [], 'open' => [], 'changed' => true];
    foreach (orderFiles() as $number) {
        $order = findOrder($number);
        if ($order) listOrder($order); // a damaged file is skipped
    }
}

// Makes the lists again when they don't match the orders (the power went out
// between the two, or orders were copied in by hand).
function checkLists(): void
{
    if (count(readJson('orders/index.json') ?? []) === count(orderFiles())) return;
    changeOrders(fn () => rebuildLists());
}

// Inside changeOrders.
function saveOrder(array $order): void
{
    writeFile(ordersDir() . "/{$order['number']}.json", toJson($order, JSON_PRETTY_PRINT));
    listOrder($order);
}

// The last number handed out: the counter, or the highest order kept.
function lastNumber(): int
{
    global $orderLists;
    $last = json_decode(@file_get_contents(ordersDir() . '/counter.json') ?: '', true)['last'] ?? 10000;
    foreach (array_keys($orderLists['index'] ?? readJson('orders/index.json') ?? []) as $number) $last = max($last, (int) substr($number, 2));
    return $last;
}

function writeCounter(int $last): void
{
    writeFile(ordersDir() . '/counter.json', toJson(['last' => $last]));
}

function holdsStock(array $entry, ?int $since): bool
{
    if ($entry['status'] === 'CANCELLED') return false;
    $collected = timeOf($entry['receivedAt']);
    return $collected === null || $collected > ($since ?? 0);
}

// The pieces orders hold until the catalog Arena sent counts them: orders
// Arena hasn't collected, and those it collected after it last sent the
// catalog. Cancelled ones hold nothing.
function heldStock(?int $catalogTime): array
{
    global $orderLists;
    $held = [];
    $open = $orderLists['open'] ?? readJson('orders/open.json');
    // Never made yet (orders copied in by hand): made now.
    if ($open === null && orderFiles()) {
        changeOrders(fn () => null);
        $open = readJson('orders/open.json');
    }
    foreach ($open ?? [] as $entry) {
        if (!holdsStock($entry, $catalogTime)) continue;
        foreach ($entry['pieces'] as [$sku, $quantity]) $held[$sku] = ($held[$sku] ?? 0) + $quantity;
    }
    return $held;
}

// Once a new catalog counts them, collected orders leave the open list.
function settleOpenOrders(): void
{
    changeOrders(function () {
        global $orderLists;
        $since = catalogTime();
        $still = array_filter($orderLists['open'], fn ($entry) => holdsStock($entry, $since));
        if (count($still) === count($orderLists['open'])) return;
        $orderLists['open'] = $still;
        $orderLists['changed'] = true;
    });
}

// How often a code was used (orders since cancelled don't count), and whether
// this phone has used it.
function codeUse(string $offerId, ?string $phone = null): array
{
    global $orderLists;
    $used = 0;
    $byPhone = false;
    foreach ($orderLists['index'] ?? readJson('orders/index.json') ?? [] as $entry) {
        if ($entry['status'] === 'CANCELLED' || !in_array($offerId, $entry['offers'], true)) continue;
        $used++;
        if ($phone && $entry['phone'] === $phone) $byPhone = true;
    }
    return [$used, $byPhone];
}

function checkCodeUse(array $priced, array $offers): void
{
    foreach ([...$priced['discounts'], $priced['freeShipping']] as $d) {
        if (empty($d['code'])) continue;
        $offer = findWhere($offers, fn ($o) => $o['id'] === $d['id']);
        if (empty($offer['usageLimit']) && empty($offer['once'])) continue;
        [$used, $byPhone] = codeUse($offer['id'], $priced['customer']['phone']);
        if (!empty($offer['once']) && $byPhone) throw new Refused('This code was already used with this number', 409, ['errors' => ['code' => 'used']]);
        if (!empty($offer['usageLimit']) && $used >= $offer['usageLimit']) throw new Refused('This code has run out', 409, ['errors' => ['code' => 'over']]);
    }
}

// Prices and saves in one go, one customer at a time: two can't be sold the
// last piece. $extra is kept with the order (which ad it came from...).
function placeOrder(array $input, array $extra = []): array
{
    return changeOrders(function () use ($input, $extra) {
        $site = getSite();
        $priced = priceOrder(getCatalog(), $site, $input);
        checkCodeUse($priced, $site['offers'] ?? []);
        $next = lastNumber() + 1;
        writeCounter($next);
        $order = ['number' => "W-$next", 'token' => bin2hex(random_bytes(16)), 'createdAt' => isoTime(), 'status' => 'RECEIVED'] + $priced + $extra + ['arena' => null];
        saveOrder($order);
        return $order;
    });
}

// ---------- What Arena does with them ----------

// The orders Arena hasn't collected yet, oldest first.
function ordersForArena(int $limit = 50): array
{
    checkLists();
    $numbers = array_keys(array_filter(readJson('orders/index.json') ?? [], fn ($e) => !$e['receivedAt']));
    natsort($numbers);
    // One whose message is going out this moment comes the next time.
    $orders = handOverMessages(array_values(array_filter(array_map('findOrder', array_slice($numbers, 0, $limit)))));
    return keep($orders, fn ($o) => !isSending($o));
}

// Arena has these: { number, orderNumber?, waiting? }.
function markReceived(array $list): int
{
    return changeOrders(function () use ($list) {
        $done = 0;
        foreach ($list as $item) {
            $order = findOrder($item['number'] ?? null);
            if (!$order) continue;
            $arena = $order['arena'] ?? [];
            $order['arena'] = array_merge($arena, [
                'receivedAt' => $arena['receivedAt'] ?? isoTime(),
                'orderNumber' => cleanLine($item['orderNumber'] ?? null, 32) ?: ($arena['orderNumber'] ?? null),
                'waiting' => !empty($item['waiting']),
            ]);
            // The answer that came with the order.
            if (isset($order['answer']) && ($item['answerAt'] ?? null) === $order['answer']['at']) $order['answer']['takenAt'] = isoTime();
            saveOrder($order);
            $done++;
        }
        return $done;
    });
}

// How telling Meta about an order stands (conversions.php); null: nothing to tell.
function setAds(string $number, ?array $ads): void
{
    changeOrders(function () use ($number, $ads) {
        $order = findOrder($number);
        if (!$order) return;
        if ($ads) $order['ads'] = $ads;
        else unset($order['ads']);
        saveOrder($order);
    });
}

// The highest website order Arena has (sent on every sync): the next order is
// numbered after it. So a new website, or one whose orders were lost, never
// gives a new order the number of one Arena already has.
function raiseCounter($highest): bool
{
    $n = num(preg_replace('/^W-/', '', str($highest)));
    if (!is_int($n) || $n <= 0) return false;
    return changeOrders(function () use ($n) {
        if ($n <= lastNumber()) return false;
        writeCounter($n);
        return true;
    });
}

// Where each order stands in Arena: { number, status, trackingNumber, orderNumber }.
function updateStatuses(array $list): int
{
    return changeOrders(function () use ($list) {
        $done = 0;
        foreach ($list as $item) {
            $order = findOrder($item['number'] ?? null);
            if (!$order || !in_array($item['status'] ?? null, ARENA_STATUSES, true)) continue;
            if ($order['status'] !== $item['status']) $order['history'][] = ['status' => $item['status'], 'at' => isoTime()];
            $order['status'] = $item['status'];
            if (array_key_exists('trackingNumber', $item)) $order['trackingNumber'] = cleanLine($item['trackingNumber'], 100) ?: null;
            if (!empty($item['orderNumber'])) $order['arena'] = array_merge($order['arena'] ?? [], ['orderNumber' => cleanLine($item['orderNumber'], 32)]);
            saveOrder($order);
            $done++;
        }
        return $done;
    });
}

// What a customer may see of their order (no token, no other internals).
function publicOrder(array $order): array
{
    $c = $order['customer'];
    $free = $order['freeShipping'] ?? null;
    return [
        'number' => $order['number'],
        'createdAt' => $order['createdAt'],
        'status' => $order['status'],
        'trackingNumber' => ($order['trackingNumber'] ?? null) ?: null,
        'history' => $order['history'] ?? [],
        'customer' => ['name' => $c['name'], 'governorate' => $c['governorate'], 'governorateAr' => $c['governorateAr'], 'area' => $c['area']],
        'items' => array_map(fn ($l) => array_intersect_key($l, ['sku' => 1, 'slug' => 1, 'name' => 1, 'nameAr' => 1, 'colorName' => 1, 'colorNameAr' => 1, 'size' => 1, 'quantity' => 1, 'price' => 1, 'total' => 1]), $order['items']),
        'subtotal' => $order['subtotal'],
        'discounts' => array_map(fn ($d) => ['name' => $d['name'], 'code' => $d['code'], 'amount' => $d['amount']], $order['discounts'] ?? []),
        'shipping' => $order['shipping'],
        'freeShipping' => $free ? ['name' => $free['name'], 'code' => $free['code']] : null,
        'total' => $order['total'],
        'payment' => ['method' => $order['payment']['method'], 'reference' => $order['payment']['reference'] ?? ''],
    ];
}

// The customer's own order: by its number and the phone it was placed with.
function trackOrder($number, $phone): ?array
{
    $order = findOrder(strtoupper(trim(str($number))));
    $phone = normalizePhone($phone);
    return $order && $phone && $order['customer']['phone'] === $phone ? $order : null;
}

// ---------- Backups ----------
// Arena downloads this every night and keeps it on the shop PC with its own
// backups. Everything else the website has Arena sends again by itself.

function backupOf(): array
{
    return ['kind' => 'arena-website-orders', 'version' => 1, 'savedAt' => isoTime(), 'last' => lastNumber(), 'orders' => array_values(array_filter(array_map('findOrder', orderFiles())))];
}

function isOrder($o): bool
{
    return is_array($o) && preg_match(ORDER_NUMBER, str($o['number'] ?? null)) && preg_match('/^[a-f0-9]{32}$/D', str($o['token'] ?? null))
        && timeOf($o['createdAt'] ?? null) !== null && is_array($o['items'] ?? null) && is_array($o['customer'] ?? null);
}

// Puts a backup back: adds the orders this website doesn't have (an order it
// has is never replaced) and continues the numbers after the backup's.
function restoreBackup($backup): array
{
    if (!is_array($backup) || ($backup['kind'] ?? null) !== 'arena-website-orders' || !is_array($backup['orders'] ?? null)) {
        throw new Refused("Not a backup of the website's orders");
    }
    return changeOrders(function () use ($backup) {
        $added = $skipped = 0;
        foreach ($backup['orders'] as $order) {
            if (!isOrder($order) || findOrder($order['number'])) { $skipped++; continue; }
            saveOrder($order);
            $added++;
        }
        $last = max(lastNumber(), is_int($backup['last'] ?? null) ? $backup['last'] : 0);
        writeCounter($last);
        return compact('added', 'skipped', 'last');
    });
}
