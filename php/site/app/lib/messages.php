<?php
// WhatsApp for orders: the "we have your order" message, sent by the website
// itself the moment the order is placed (Arena may be off), and the page its
// link opens, where the customer says yes or asks to cancel.
//
// Arena sends what is needed for it (the number's ID, its token, the texts
// WhatsApp approved) once the messages are switched on in Website → Messages,
// and sends the later ones itself. Nobody is told twice:
//
// - $order['message'] says how it stands: WAITING to go (or it surely didn't);
//   SENDING, written before it goes; SENT; FAILED, not to be tried again.
// - Arena collects an order only when it isn't SENDING. One still WAITING
//   then becomes ARENA: Arena sends it, and the website leaves it.

const WHATSAPP_VERSION = 'v25.0';
// Longer than one try takes: the server was stopped in the middle of it.
const SENDING_MS = 60000;

// The part of Arena's message about WhatsApp, checked. Null: switched off.
function checkWhatsapp($raw): ?array
{
    if (!is_array($raw)) return null;
    $id = str($raw['phoneId'] ?? null);
    $token = str($raw['token'] ?? null);
    if (!preg_match('/^\d{6,30}$/D', $id) || !preg_match('/^[A-Za-z0-9_|.-]{20,600}$/D', $token)) return null;
    $templates = [];
    foreach (LOCALES as $lang) {
        $t = $raw['templates'][$lang] ?? null;
        if (preg_match('/^[a-z0-9_]{1,100}$/D', str($t['name'] ?? null)) && in_array($t['blanks'] ?? null, [5, 6], true)) $templates[$lang] = ['name' => $t['name'], 'blanks' => $t['blanks']];
    }
    return $templates ? ['phoneId' => $id, 'token' => $token, 'shop' => cleanLine($raw['shop'] ?? null, 80) ?: 'Arena Wear', 'contact' => cleanLine($raw['contact'] ?? null, 40), 'templates' => $templates] : null;
}

// What the order keeps from the start: null when no message will go.
function messageFor(string $lang): ?array
{
    $template = readJson('keys.json')['whatsapp']['templates'][$lang === 'ar' ? 'ar' : 'en'] ?? null;
    return $template ? ['state' => 'WAITING', 'tries' => 0, 'asks' => $template['blanks'] === 6] : null;
}

// ---------- The customer's yes ----------

// The last part of the link, which only the message to the customer's own
// number has: the page the browser shows after ordering doesn't know it.
function confirmCode(string $number): string
{
    return "$number-" . substr(hash_hmac('sha256', "confirm $number", syncKey()), 0, 20);
}

function confirmPath(array $order): string
{
    return "/{$order['lang']}/confirm/" . confirmCode($order['number']);
}

function orderToConfirm(string $code): ?array
{
    if (!preg_match('/^(W-\d{5,})-[a-f0-9]{20}$/D', $code, $m) || !hash_equals(confirmCode($m[1]), $code)) return null;
    return findOrder($m[1]);
}

// Until it is packed and gone the customer may answer, and change the answer.
function canAnswer(array $order): bool
{
    return in_array($order['status'], ['RECEIVED', 'PENDING', 'PACKING', 'READY'], true);
}

function answerOrder(string $code, $answer): array
{
    if (!in_array($answer, ['YES', 'CANCEL'], true)) throw new Refused('Not an answer');
    $found = orderToConfirm($code);
    if (!$found) throw new Refused('Order not found', 404);
    return changeOrders(function () use ($found, $answer) {
        $order = findOrder($found['number']);
        if (!canAnswer($order)) throw new Refused('The order has gone out already', 409);
        if (($order['answer']['is'] ?? null) !== $answer) {
            $order['answer'] = ['is' => $answer, 'at' => isoTime()];
            saveOrder($order);
        }
        return $order;
    });
}

// The answers Arena doesn't have yet, and what it says it has.
function answersForArena(): array
{
    $out = [];
    foreach (readJson('orders/index.json') ?? [] as $number => $entry) {
        if (empty($entry['receivedAt']) || empty($entry['answer'])) continue; // an order not collected brings its own
        $order = findOrder($number);
        if ($order) $out[] = ['number' => $number, 'answer' => $order['answer']['is'], 'at' => $order['answer']['at']];
    }
    return $out;
}

function markAnswersTaken(array $list): void
{
    if (!$list) return;
    changeOrders(function () use ($list) {
        foreach ($list as $item) {
            $order = findOrder($item['number'] ?? null);
            // The customer may have changed it meanwhile: that one still goes.
            if (!$order || ($order['answer']['at'] ?? null) !== ($item['at'] ?? '')) continue;
            $order['answer']['takenAt'] = isoTime();
            saveOrder($order);
        }
    });
}

// ---------- Sending ----------

// One approved text with its blanks filled. [id, null] when WhatsApp took it,
// else [null, { message, code, state }].
function sendWhatsapp(array $whatsapp, string $to, array $template, string $lang, array $values): array
{
    $base = rtrim(getenv('WHATSAPP_API_URL') ?: 'https://graph.facebook.com', '/');
    $line = fn ($v) => ['type' => 'text', 'text' => trim(preg_replace('/\s+/u', ' ', str($v))) ?: '-'];
    $curl = curl_init("$base/" . WHATSAPP_VERSION . "/{$whatsapp['phoneId']}/messages");
    curl_setopt_array($curl, [
        CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', "Authorization: Bearer {$whatsapp['token']}"],
        CURLOPT_POSTFIELDS => toJson([
            'messaging_product' => 'whatsapp', 'recipient_type' => 'individual', 'to' => $to, 'type' => 'template',
            'template' => ['name' => $template['name'], 'language' => ['code' => $lang], 'components' => [['type' => 'body', 'parameters' => array_map($line, $values)]]],
        ]),
    ]);
    $answer = curl_exec($curl);
    if ($answer === false) {
        // No connection at all: it surely didn't go. Cut off later: nobody knows.
        $never = in_array(curl_errno($curl), [CURLE_COULDNT_RESOLVE_HOST, CURLE_COULDNT_CONNECT, CURLE_SSL_CONNECT_ERROR], true) || curl_getinfo($curl, CURLINFO_CONNECT_TIME) == 0;
        return [null, ['message' => 'The website could not reach WhatsApp' . ($never ? '.' : ': it may or may not have arrived.'), 'code' => null, 'state' => $never ? 'WAITING' : 'FAILED']];
    }
    $data = json_decode($answer, true);
    $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    if ($status < 300 && !empty($data['messages'][0]['id'])) return [str($data['messages'][0]['id']), null];
    $e = $data['error'] ?? [];
    // Only the number itself can't be helped; for the rest (the token, the
    // card, too many at once) Arena tries again and says what to do.
    $state = in_array($e['code'] ?? null, [131026, 131030, 131050], true) ? 'FAILED' : 'WAITING';
    return [null, ['message' => cut(str(($e['error_data']['details'] ?? null) ?: ($e['message'] ?? null) ?: "WhatsApp answered $status"), 300), 'code' => $e['code'] ?? null, 'state' => $state]];
}

// A mark that some order's message waits, so a visit doesn't read the orders
// to find out.
function messagesMark(): string
{
    return storageDir() . '/messages-waiting';
}

// The message of one order, if it still is the website's to send.
function sendOrderMessage(string $number): void
{
    $whatsapp = readJson('keys.json')['whatsapp'] ?? null;
    $change = fn (array $message) => changeOrders(function () use ($number, $message) {
        $order = findOrder($number);
        if (!$order || ($order['message']['state'] ?? null) !== ($message['state'] === 'SENDING' ? 'WAITING' : 'SENDING')) return null;
        $order['message'] = $message + $order['message'];
        saveOrder($order);
        return $order;
    });
    $template = $whatsapp['templates'][findOrder($number)['lang'] ?? 'en'] ?? null;
    if (!$template) return;
    $order = $change(['state' => 'SENDING', 'at' => isoTime(), 'problem' => null]);
    if (!$order) return;
    $ar = $order['lang'] === 'ar';
    $link = siteUrl() . ($template['blanks'] === 6 ? confirmPath($order) : "/{$order['lang']}/track");
    $total = number_format($order['total'], fmod($order['total'], 1) ? 2 : 0) . ($ar ? ' جنيه' : ' EGP');
    $values = [$order['customer']['name'], $whatsapp['shop'], $number, $total, $link, $whatsapp['contact']];
    [$id, $problem] = sendWhatsapp($whatsapp, "2{$order['customer']['phone']}", $template, $order['lang'], array_slice($values, 0, $template['blanks']));
    $tries = ($order['message']['tries'] ?? 0) + 1;
    $change($problem
        ? ['state' => $problem['state'], 'at' => isoTime(), 'tries' => $tries, 'problem' => $problem['message']]
        : ['state' => 'SENT', 'at' => isoTime(), 'tries' => $tries, 'id' => $id, 'asks' => $template['blanks'] === 6]);
}

// Those that wait, for a day or until Arena comes: new ones, and again 2, 4,
// 8... then 60 minutes after a try that didn't go. Done after an order, and by any visit, so it
// also works on a host that can't work after it has answered.
function sendOrderMessages(): void
{
    if (!is_file(messagesMark())) return;
    oneAtATime('whatsapp', function () {
        global $jsonRead;
        unset($jsonRead['orders/index.json']);
        $left = false;
        foreach (readJson('orders/index.json') ?? [] as $number => $entry) {
            if (($entry['message'] ?? null) !== 'WAITING') continue;
            $order = findOrder($number);
            $message = $order['message'] ?? ['state' => null];
            if ($message['state'] !== 'WAITING' || nowMs() - timeOf($order['createdAt']) > DAY_MS) continue;
            if ($message['tries'] && timeOf($message['at']) + min(2 ** $message['tries'], 60) * 60000 > nowMs()) { $left = true; continue; }
            sendOrderMessage($number);
            $left = $left || (findOrder($number)['message']['state'] ?? null) === 'WAITING';
        }
        if (!$left) @unlink(messagesMark());
    }, false);
}

// Arena collects these orders: what didn't go is Arena's to send from now on.
function handOverMessages(array $orders): array
{
    if (!some($orders, fn ($o) => ($o['message']['state'] ?? null) === 'WAITING')) return $orders;
    return changeOrders(fn () => array_map(function ($given) {
        $order = findOrder($given['number']) ?? $given;
        if (($order['message']['state'] ?? null) !== 'WAITING') return $order;
        $order['message']['state'] = 'ARENA';
        saveOrder($order);
        return $order;
    }, $orders));
}

// Whether the message is going out this moment.
function isSending(array $order): bool
{
    return ($order['message']['state'] ?? null) === 'SENDING' && nowMs() - timeOf($order['message']['at']) < SENDING_MS;
}
