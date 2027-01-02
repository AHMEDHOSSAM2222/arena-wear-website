<?php
// Everything under /api: what the pages ask for, and what the Arena system
// sends and collects.

function api(string $method, string $path): Answer
{
    if (strpos($path, 'sync/') === 0) return syncApi($method, substr($path, 5));
    switch ("$method $path") {
        case 'GET cart': return cartApi();
        case 'POST orders': return orderApi();
        case 'POST orders/track': return trackApi();
        case 'POST checkout': return quietly('checkoutApi');
        case 'POST visit': return quietly('visitApi');
        case 'POST orders/answer': return answerApi();
        case 'POST reviews': return reviewApi();
    }
    return answerJson(['message' => 'Not found'], 404);
}

// For what the page doesn't wait for: nothing is answered.
function quietly(callable $task): Answer
{
    try {
        $task();
    } catch (Refused $e) { // not ours to keep
    } catch (Throwable $e) {
        error_log("[website] $e");
    }
    return new Answer(204);
}

function refusal(Refused $e): Answer
{
    return answerJson(['message' => $e->getMessage()] + $e->extra, $e->status);
}

// What the cart needs for its pieces, and the offers that count by
// themselves. A code the customer typed is looked up here: the codes
// themselves are never sent to the browser.
function cartApi(): Answer
{
    $lang = hasLocale($_GET['lang'] ?? null) ? $_GET['lang'] : 'en';
    $skus = array_slice(keep(array_map('trim', explode(',', str($_GET['skus'] ?? null))), fn ($s) => $s !== ''), 0, 100);
    $items = cartDetails(catalog(), $skus, $lang);
    $offers = getSite()['offers'] ?? [];
    $code = normalizeCode($_GET['code'] ?? null);
    $coded = null;
    if ($code !== '') {
        if (tooMany('code', 200)) return answerJson(['message' => 'Too many tries — please wait a few minutes'], 429);
        $offer = offerByCode($offers, $code);
        $over = !empty($offer['usageLimit']) && codeUse($offer['id'])[0] >= $offer['usageLimit'];
        $coded = ['code' => $code, 'offer' => $over ? null : $offer, 'problem' => $offer ? ($over ? 'over' : null) : 'unknown'];
    }
    return answerJson(['items' => obj($items), 'offers' => automaticOffers($offers), 'coded' => $coded]);
}

// A customer places an order. Everything is checked again here: the details,
// each piece's price now, the stock, the offers and the code, the shipping.
function orderApi(): Answer
{
    try {
        if (!canOrder()) throw new Refused('Ordering from the website is not open yet', 503);
        $body = jsonBody(50000);
        // A box only robots fill in.
        if (!empty($body['website'])) throw new Refused('Not accepted');
        // Many phones share one address on a mobile network, so the small
        // limit is on the mobile number and the address has a large one.
        $phone = normalizePhone($body['phone'] ?? null);
        if (tooMany('order', 60) || ($phone && tooMany('order-phone', 6, $phone))) throw new Refused('Too many orders from here — please wait a few minutes or message us on WhatsApp', 429);
        $checkoutId = preg_match(VISIT_ID, str($body['checkoutId'] ?? null)) ? $body['checkoutId'] : null;
        $marks = null;
        try { $marks = marksOf($_COOKIE); } catch (Throwable $e) { error_log("[website] $e"); } // never stops an order
        $extra = ['checkoutId' => $checkoutId];
        if ($ad = adOf($_COOKIE)) $extra['fromAd'] = $ad;
        if ($marks) $extra['ads'] = ['waiting' => true] + $marks;
        if ($message = messageFor(str($body['lang'] ?? null))) $extra['message'] = $message;
        $order = placeOrder($body, $extra);
        if ($message) {
            @touch(messagesMark());
            if (canWorkAfterwards()) afterwards(fn () => sendOrderMessage($order['number']));
        }
        if ($marks && canWorkAfterwards()) afterwards('sendPurchases');
        // Neither may ever fail an order that is already placed.
        try { finishCheckout($checkoutId); recordOrder($body['visit'] ?? null, $order['number']); } catch (Throwable $e) { error_log("[website] $e"); }
        return answerJson(['ok' => true, 'number' => $order['number'], 'token' => $order['token'], 'order' => publicOrder($order)], 201);
    } catch (Refused $e) {
        return refusal($e);
    } catch (Throwable $e) {
        error_log("[website] $e");
        return answerJson(['message' => 'Your order could not be placed. Please try again, or message us on WhatsApp.'], 500);
    }
}

// A customer's own order, by its number and the phone it was placed with.
// POST, so the phone number isn't written in addresses and logs.
function trackApi(): Answer
{
    if (tooMany('track', 30)) return answerJson(['message' => 'Too many tries — please wait a few minutes'], 429);
    try { $body = jsonBody(2000); } catch (Refused $e) { $body = []; }
    $order = trackOrder($body['number'] ?? null, $body['phone'] ?? null);
    return $order ? answerJson(['order' => publicOrder($order)]) : answerJson(['message' => 'No order with that number and phone'], 404);
}

// The customer's yes, or their wish to cancel, from the link in the message.
function answerApi(): Answer
{
    try {
        if (tooMany('answer', 60)) throw new Refused('Too many tries — please wait a few minutes', 429);
        $body = jsonBody(2000);
        $order = answerOrder(str($body['code'] ?? null), $body['answer'] ?? null);
        return answerJson(['ok' => true, 'answer' => $order['answer']['is']]);
    } catch (Refused $e) {
        return refusal($e);
    }
}

function checkoutApi(): void
{
    if (canOrder() && !tooMany('checkout', 300)) saveCheckout(catalog(), getSite(), jsonBody(20000));
}

// Many phones share one address on a mobile network, so the limit is high.
function visitApi(): void
{
    $body = jsonBody(5000);
    afterwards('sendOrderMessages');
    if (!tooMany('visit', 2000)) recordVisit($body, $_SERVER['HTTP_USER_AGENT'] ?? '', hostName());
}

// A customer writes a review. It shows once the shop has read it.
function reviewApi(): Answer
{
    try {
        $body = jsonBody(10000);
        if (!isLive() || !empty($body['website'])) throw new Refused('Not accepted');
        if (tooMany('review', 10)) throw new Refused('Too many reviews from here — please wait a few minutes', 429);
        saveReview(catalog(), $body);
        return answerJson(['ok' => true], 201);
    } catch (Refused $e) {
        return refusal($e);
    } catch (Throwable $e) {
        error_log("[website] $e");
        return answerJson(['message' => 'Your review could not be sent. Please try again.'], 500);
    }
}

// ---------- The Arena system ----------

function syncApi(string $method, string $path): Answer
{
    try {
        if (!authorized()) return answerJson(['message' => 'Wrong key: check the key in Arena → Website → Connection.'], 401);
        learnAddress();
        // Photos come with PUT, or with POST where the host refuses PUT.
        if (strpos($path, 'media/') === 0 && ($method === 'PUT' || $method === 'POST')) return receivePhoto(substr($path, 6));
        switch ("$method $path") {
            case 'GET orders':
                $orders = array_map(fn ($o) => array_diff_key($o, ['token' => 1, 'ads' => 1]) + ['confirm' => confirmPath($o)], ordersForArena(50));
                // It calls every two minutes: what Meta didn't take is tried
                // again, and photos not yet made small are, a few at a time.
                afterwards('sendPurchases');
                afterwards('preparePhotos');
                return answerJson(['orders' => $orders, 'answers' => answersForArena(), 'meta' => purchasesStatus()]);
            case 'POST orders/received':
                $body = jsonBody(1 << 20);
                $done = markReceived(listOf($body['orders'] ?? null));
                markAnswersTaken(listOf($body['answers'] ?? null));
                raiseCounter($body['highest'] ?? null);
                return answerJson(['ok' => true, 'done' => $done]);
            case 'POST orders/status':
                return answerJson(['ok' => true, 'done' => updateStatuses(listOf(jsonBody(1 << 20)['orders'] ?? null))]);
            case 'GET backup':
                return answerJson(backupOf());
            case 'POST backup':
                return answerJson(['ok' => true] + restoreBackup(jsonBody(200 << 20)));
            case 'GET checkouts':
                return answerJson(['checkouts' => unfinishedCheckouts($_GET['since'] ?? null)]);
            case 'GET visits':
                return answerJson(visitsSince($_GET['since'] ?? null));
            case 'GET reviews':
                return answerJson(['reviews' => reviewsForArena()]);
            case 'POST reviews/received':
                return answerJson(['ok' => true, 'removed' => removeReviews(jsonBody(1 << 20)['ids'] ?? null)]);
            case 'POST media':
                return answerJson(['missing' => keep(listOf(jsonBody(2 << 20)['names'] ?? null), fn ($n) => is_string($n) && preg_match(MEDIA_NAME, $n) && !hasMedia($n))]);
            case 'POST catalog':
                return receiveCatalog();
        }
        return answerJson(['message' => 'Not found'], 404);
    } catch (Refused $e) {
        return refusal($e);
    } catch (Throwable $e) {
        error_log("[website] $e");
        return answerJson(['message' => 'The website could not save it. See its error log.'], 500);
    }
}

// The published products and the shop's details. Saved only when every photo
// they use is already on the website.
function receiveCatalog(): Answer
{
    $body = jsonBody(20 << 20);
    [$catalog, $site, $media] = checkPayload($body);
    $missing = keep($media, fn ($name) => !hasMedia($name));
    if ($missing) throw new Refused(count($missing) . ' photo(s) not uploaded yet', 409, ['missing' => $missing]);
    $keys = checkKeys($body['keys'] ?? null);
    $before = readJson('keys.json');
    $changed = $keys && ($keys['metaToken'] !== ($before['metaToken'] ?? null) || $site['metaPixel'] !== (readJson('site.json')['metaPixel'] ?? null));
    writeJson('site.json', $site);
    if ($keys && $keys != $before) writeJson('keys.json', $keys);
    if ($changed) afterwards(fn () => sendPurchases(true));
    writeJson('catalog-time.json', ['at' => nowMs()]);
    writeJson('catalog.json', $catalog);
    settleOpenOrders();
    return answerJson(['ok' => true, 'products' => count($catalog['products']), 'savedAt' => isoTime()]);
}

// What the file's first bytes say it is.
function kindOf(string $data): ?string
{
    if (strncmp($data, "\xff\xd8\xff", 3) === 0) return 'jpg';
    if (strncmp($data, "\x89PNG\r\n\x1a\n", 8) === 0) return 'png';
    return strncmp($data, 'RIFF', 4) === 0 && substr($data, 8, 4) === 'WEBP' ? 'webp' : null;
}

// One photo, named by its content: PUT /api/sync/media/<sha256>.<jpg|png|webp>.
function receivePhoto(string $name): Answer
{
    if (!preg_match(MEDIA_NAME, $name)) throw new Refused('Not a photo name the website accepts');
    if (hasMedia($name)) return answerJson(['ok' => true, 'existed' => true]);
    $data = bodyOf(12 << 20);
    [$hash, $ext] = explode('.', $name);
    if (kindOf($data) !== $ext) throw new Refused('The file is not the kind of photo its name says');
    if (hash('sha256', $data) !== $hash) throw new Refused('The photo arrived damaged; try again');
    writeFile(mediaDir() . "/$name", $data);
    try { prepareCutout($name); } catch (Throwable $e) { error_log("[website] $e"); } // ready before the page that shows it
    return answerJson(['ok' => true]);
}
