<?php
// One request, from its address to its answer.

error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');
ini_set('serialize_precision', '-1');
date_default_timezone_set('UTC');
mb_internal_encoding('UTF-8');
set_error_handler(function ($level, $message, $file, $line) {
    if (error_reporting() & $level) error_log("[website] $message in $file:$line");
    return true;
});

foreach (['base', 'web', 'storage', 'i18n', 'format', 'shop', 'catalog', 'offers', 'source', 'orders', 'visitors', 'ads', 'shopify', 'images', 'cutout', 'lineup', 'messages', 'sync'] as $file) {
    require __DIR__ . "/lib/$file.php";
}

const FOR_A_YEAR = 'public, max-age=31536000, immutable';

try {
    $answer = answerTo($_SERVER['REQUEST_METHOD'] ?? 'GET', explode('?', $_SERVER['REQUEST_URI'] ?? '/', 2)[0]);
} catch (Answer $e) {
    $answer = $e;
} catch (Throwable $e) {
    error_log("[website] $e");
    $answer = new Answer(500, 'Something went wrong on the website. Please try again in a minute.', ['Content-Type' => 'text/plain; charset=utf-8']);
}
sendAnswer($answer);
finishAnswer();

function answerTo(string $method, string $path): Answer
{
    if (strpos($path, '/api/') === 0) {
        require_once __DIR__ . '/api.php';
        return api($method, substr($path, 5));
    }
    if ($method !== 'GET' && $method !== 'HEAD') return new Answer(405, '', ['Allow' => 'GET, HEAD']);
    if ($better = betterAddress()) return redirectTo($better, 301);
    if (preg_match('/^\/(img|media|_next\/image)(\/|$)/', $path)) return photoAnswer($path);
    syncKey(); // made on the first visit, to be copied into Arena

    foreach (['html', 'layout', 'pieces', 'pages'] as $file) require_once __DIR__ . "/pages/$file.php";
    switch ($path) {
        case '/robots.txt': return robots();
        case '/sitemap.xml': return sitemap();
        case '/feeds/meta.xml': return feed();
    }
    if (strpos(basename($path), '.') !== false) return new Answer(404, 'Not found', ['Content-Type' => 'text/plain']);

    // Every page lives under its language. An address without one goes to the
    // visitor's, and the Shopify store's old ones to the same page here.
    keepClick();
    $parts = explode('/', substr($path, 1));
    if (!hasLocale($parts[0])) {
        [$lang, $to, $query, $hash] = oldAddress($path, $_GET);
        $lang ??= pickLocale($_COOKIE[LOCALE_COOKIE] ?? null, $_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '');
        $query = http_build_query($query);
        return redirectTo("/$lang" . ($to !== '' ? "/$to" : '') . ($query !== '' ? "?$query" : '') . $hash);
    }
    $clean = rtrim($path, '/');
    if ($clean !== $path) return redirectTo($clean . (($_SERVER['QUERY_STRING'] ?? '') !== '' ? "?{$_SERVER['QUERY_STRING']}" : ''), 308);
    return page($parts[0], implode('/', array_slice($parts, 1)));
}

// Someone who came from an ad: what its link says is kept, for the order
// they may place later (ads.php).
function keepClick(): void
{
    $mark = isset($_GET['fbclid']) && metaConnection() ? clickMark($_GET['fbclid'], $_COOKIE[CLICK_COOKIE] ?? null) : null;
    if ($mark) setCookieFor(CLICK_COOKIE, $mark, CLICK_DAYS);
    if ($ad = adIn(queryOf($_SERVER['QUERY_STRING'] ?? ''))) setCookieFor(AD_COOKIE, adCookie($ad), AD_DAYS);
}

// A photo as Arena sent it, or one made small (images.php). The server hands
// out a small one by itself once it is made.
function photoAnswer(string $path): Answer
{
    $none = new Answer(404, 'Not found', ['Content-Type' => 'text/plain']);
    if (preg_match('/^\/media\/([a-f0-9]{64}\.(jpg|png|webp))$/D', $path, $m)) {
        if (!hasMedia($m[1])) return $none;
        return new Answer(200, file_get_contents(mediaDir() . "/$m[1]"), ['Content-Type' => MEDIA_TYPES[$m[2]], 'Cache-Control' => FOR_A_YEAR]);
    }
    if (preg_match('/^\/img\/(\d+)\/([a-f0-9]{64})\.(webp|jpg)$/D', $path, $m) && in_array((int) $m[1], WIDTHS, true)) {
        $file = makeResized((int) $m[1], $m[2], $m[3]);
        return $file ? new Answer(200, file_get_contents($file), ['Content-Type' => MEDIA_TYPES[$m[3]], 'Cache-Control' => FOR_A_YEAR]) : $none;
    }
    // The addresses the website had before: pages kept by search engines.
    if ($path === '/_next/image' && in_array((int) ($_GET['w'] ?? 0), WIDTHS, true) && preg_match('/^\/media\//', str($_GET['url'] ?? null))) return redirectTo(resizedUrl($_GET['url'], (int) $_GET['w']), 308);
    return $none;
}

function robots(): Answer
{
    $rules = isHidden() ? "User-Agent: *\nDisallow: /\n" : "User-Agent: *\nAllow: /\nDisallow: /api/\nDisallow: /en/cart\nDisallow: /ar/cart\n\nSitemap: " . siteUrl() . "/sitemap.xml\n";
    return new Answer(200, $rules, ['Content-Type' => 'text/plain']);
}

// The list of pages for Google, in both languages.
function sitemap(): Answer
{
    $base = siteUrl();
    $paths = ['', '/shop', '/about', '/contact', '/policies', '/track'];
    foreach (catalog()['collections'] as $c) $paths[] = "/collections/{$c['slug']}";
    foreach (catalog()['products'] as $p) $paths[] = "/products/{$p['slug']}";
    $out = '';
    foreach ($paths as $path) foreach (LOCALES as $lang) {
        $out .= "<url>\n<loc>$base/$lang$path</loc>\n";
        foreach (LOCALES as $l) $out .= "<xhtml:link rel=\"alternate\" hreflang=\"$l\" href=\"$base/$l$path\" />\n";
        $out .= "</url>\n";
    }
    return new Answer(200, "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:xhtml=\"http://www.w3.org/1999/xhtml\">\n$out</urlset>\n", ['Content-Type' => 'application/xml']);
}

// The product feed Meta's catalog reads. ?lang=ar for Arabic.
function feed(): Answer
{
    if (!isLive()) return new Answer(404, 'The products are not here yet', ['Content-Type' => 'text/plain']);
    return new Answer(200, metaFeed(catalog(), getSite(), siteUrl(), ($_GET['lang'] ?? '') === 'ar' ? 'ar' : 'en'), ['Content-Type' => 'application/xml; charset=utf-8', 'Cache-Control' => 'public, max-age=600']);
}
