<?php
// What is around every page: the head, the header with its menu, the footer,
// the WhatsApp button and the bag's panel.

// $page: title, description, path (without the language), image, body, and
// where they differ: whole (the title as it is), robots, status.
function pageAnswer(string $lang, array $page): Answer
{
    $site = getSite();
    $dict = dictionary($lang);
    $build = dataFile('build');
    $pixel = pixelLoader(metaPixel());
    $chat = isLive() ? whatsappLink($site) : null;
    islands('bag', [
        'lang' => $lang, 'title' => $dict['cart']['title'], 'close' => $dict['shop']['close'], 'viewCart' => $dict['product']['viewCart'],
        'view' => cartProps($lang, $site, $dict),
    ]);

    $html = el('html', ['lang' => $lang, 'dir' => dirOf($lang)],
        el('head', [],
            el('meta', ['charset' => 'utf-8']),
            el('meta', ['name' => 'viewport', 'content' => 'width=device-width, initial-scale=1']),
            array_map(fn ($font) => el('link', ['rel' => 'preload', 'href' => $font, 'as' => 'font', 'type' => 'font/woff2', 'crossorigin' => true]), $build['fonts'][$lang]),
            el('link', ['rel' => 'stylesheet', 'href' => $build['style']]),
            el('script', ['src' => $build['script'], 'defer' => true]),
            el('meta', ['name' => 'theme-color', 'content' => '#16181b']),
            metaTags($lang, $page, $dict),
            el('link', ['rel' => 'icon', 'href' => '/icon.svg', 'sizes' => 'any', 'type' => 'image/svg+xml']),
            // The next page starts loading while the finger is on its link.
            el('script', ['type' => 'speculationrules'], raw('{"prefetch":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/api/*"}}]},"eagerness":"moderate"}]}')),
        ),
        el('body', [],
            $pixel ? el('script', ['id' => 'meta-pixel'], raw($pixel)) : null,
            headerPart($lang, $site, $dict),
            el('main', ['id' => 'main'], $page['body']),
            footerPart($lang, $site, $dict),
            $chat ? chatPart($chat, $dict) : null,
            el('script', ['id' => 'islands', 'type' => 'application/json'], scriptJson(islands())),
        ),
    );
    return new Answer($page['status'] ?? 200, "<!DOCTYPE html>$html->text", ['Content-Type' => 'text/html; charset=utf-8', 'Cache-Control' => 'private, no-cache']);
}

// The title and description, the page's address in each language (so Google
// shows the Arabic page to Arabic readers), and the preview a shared link has.
function metaTags(string $lang, array $page, array $dict): array
{
    $base = siteUrl();
    $title = $page['title'] ?? 'Arena Wear';
    $description = ($page['description'] ?? '') ?: $dict['meta']['description'];
    $path = $page['path'] ?? '';
    $clean = $path !== '' ? "/$path" : '';
    $image = isset($page['image']) ? $base . $page['image'] : null;
    $about = fn ($kind, $name, $content) => $content === null || $content === '' ? null : el('meta', [$kind => $name, 'content' => $content]);
    return [
        el('title', [], $title . (empty($page['whole']) ? ' · Arena Wear' : '')),
        $about('name', 'description', $description),
        $about('name', 'robots', isHidden() ? 'noindex, nofollow' : $page['robots'] ?? null),
        el('link', ['rel' => 'canonical', 'href' => "$base/$lang$clean"]),
        array_map(fn ($l) => el('link', ['rel' => 'alternate', 'hreflang' => $l, 'href' => "$base/$l$clean"]), LOCALES),
        el('link', ['rel' => 'alternate', 'hreflang' => 'x-default', 'href' => "$base/en$clean"]),
        $about('property', 'og:title', $title), $about('property', 'og:description', $description),
        $about('property', 'og:url', "$base/$lang$clean"), $about('property', 'og:site_name', 'Arena Wear'),
        $about('property', 'og:locale', $lang === 'ar' ? 'ar_EG' : 'en_US'), $about('property', 'og:image', $image), $about('property', 'og:type', 'website'),
        $about('name', 'twitter:card', $image ? 'summary_large_image' : 'summary'), $about('name', 'twitter:title', $title),
        $about('name', 'twitter:description', $description), $about('name', 'twitter:image', $image),
    ];
}

function logo(): Html
{
    return el('img', ['src' => '/arena-logo.png', 'alt' => 'Arena', 'width' => 640, 'height' => 134, 'class' => 'logo']);
}

// The links in the bar: the season, men, women, then whatever comes next.
function mainCollections(array $collections): array
{
    $people = array_map(fn ($slug) => findWhere($collections, fn ($c) => $c['slug'] === $slug), ['men', 'woman', 'women']);
    return array_slice(unique(array_filter([$collections[0] ?? null, ...$people, ...$collections])), 0, 3);
}

// client/page.js turns the announcements, hides the bar, opens the menu and
// the bag, and keeps the chosen language.
function headerPart(string $lang, array $site, array $dict): Html
{
    $nav = $dict['nav'];
    $collections = catalog()['collections'];
    $link = fn ($c) => ["/$lang/collections/{$c['slug']}", pick($c['name'], $lang)];
    $all = ["/$lang/shop", $dict['shop']['allProducts']];
    $search = ["/$lang/shop#search", $nav['search']];
    $more = [$all, $search, ["/$lang/wishlist", $nav['wishlist']], ["/$lang/track", $dict['footer']['track']], ["/$lang/about", $nav['about']], ["/$lang/contact", $nav['contact']]];
    $a = fn ($l) => el('a', ['href' => $l[0]], $l[1]);
    $other = otherLocale($lang);
    $here = explode('?', $_SERVER['REQUEST_URI'], 2)[0];
    $language = el('a', ['href' => localizedPath($here, $other), 'hreflang' => $other, 'lang' => $other, 'class' => 'lang-switch', 'aria-label' => $dict['switchToLabel']], $dict['switchTo']);

    // The line from Arena takes turns: "Cash on delivery · Pay by InstaPay",
    // then the offers that need no code.
    $messages = preg_split('/\s*[·|\n]\s*/u', pick($site['announcement'] ?? '', $lang));
    if (($site['freeShippingAt'] ?? 0) > 0) $messages[] = fill($dict['freeShippingAbove'], ['price' => formatPrice($site['freeShippingAt'], $lang)]);
    foreach (automaticOffers($site['offers'] ?? []) as $o) $messages[] = pick($o['name'], $lang);
    $messages = keep($messages, fn ($m) => $m !== '');

    return group(
        el('a', ['href' => '#main', 'class' => 'skip-link'], $dict['skipToContent']),
        $messages ? el('div', ['class' => 'announcement'], array_map(fn ($m, $i) => el('p', ['aria-hidden' => $i !== 0, 'class' => $i === 0 ? 'shown' : ''], $m), $messages, array_keys($messages))) : null,
        el('header', ['class' => 'site-header'],
            el('div', ['class' => 'header-start'],
                el('button', ['type' => 'button', 'class' => 'icon-button', 'aria-label' => $nav['openMenu'], 'aria-haspopup' => 'dialog', 'aria-controls' => 'menu'], icon('menu')),
                el('dialog', ['id' => 'menu', 'class' => 'drawer menu', 'aria-label' => $nav['menu']],
                    el('nav', ['class' => 'drawer-content'],
                        el('button', ['type' => 'button', 'class' => 'icon-button menu-close', 'aria-label' => $nav['closeMenu']], icon('close')),
                        el('div', ['class' => 'menu-main'],
                            el('a', ['href' => "/$lang"], $nav['home']),
                            el('details', ['open' => true],
                                el('summary', [], $nav['collections'], icon('plus', 16)),
                                el('ul', [], array_map(fn ($c) => el('li', [], $a($link($c))), $collections)))),
                        el('ul', ['class' => 'menu-more'], array_map(fn ($l) => el('li', [], $a($l)), $more)),
                        $language)),
                el('nav', ['class' => 'header-links', 'aria-label' => $nav['collections']], array_map($a, [...array_map($link, mainCollections($collections)), $all]))),
            el('a', ['href' => "/$lang", 'class' => 'header-logo', 'aria-label' => $site['name'] . ' — ' . $nav['home']], logo()),
            el('div', ['class' => 'header-end'],
                el('div', ['class' => 'header-links'], $a($search)),
                $language,
                el('a', ['href' => "/$lang/cart", 'class' => 'cart-button', 'aria-label' => $nav['cart'], 'data-with-count' => $nav['cartWithCount']], icon('bag')))),
    );
}

const SOCIAL = [
    'instagram' => ['Instagram', '<rect x="3.5" y="3.5" width="17" height="17" rx="4.5" fill="none" stroke="currentColor" stroke-width="1.6"></rect><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.6"></circle><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor"></circle>'],
    'facebook' => ['Facebook', '<path fill="currentColor" d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1z"></path>'],
    'tiktok' => ['TikTok', '<path fill="currentColor" d="M16.6 3h-3v12.2a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.6a5.7 5.7 0 1 0 4.8 5.6V9.1a7.3 7.3 0 0 0 4.2 1.3V7.4c-2.3 0-4.2-1.9-4.2-4.4z"></path>'],
];

function footerPart(string $lang, array $site, array $dict): Html
{
    $item = fn ($to, $text) => el('li', [], el('a', ['href' => "/$lang/$to"], $text));
    $social = [];
    foreach (SOCIAL as $key => [$name, $shape]) {
        if (!empty($site['socials'][$key])) $social[] = el('li', [], el('a', ['href' => $site['socials'][$key], 'target' => '_blank', 'rel' => 'noopener noreferrer', 'aria-label' => $name], el('svg', ['viewBox' => '0 0 24 24', 'aria-hidden' => 'true'], raw($shape))));
    }
    return el('footer', ['class' => 'site-footer'], el('div', ['class' => 'footer-inner'],
        el('div', ['class' => 'footer-top'],
            el('div', ['class' => 'footer-brand'], el('a', ['href' => "/$lang", 'aria-label' => $site['name']], logo()), el('p', [], pick($site['tagline'], $lang))),
            el('nav', ['class' => 'footer-cols', 'aria-label' => $dict['nav']['menu']],
                el('div', [], el('h2', [], $dict['nav']['collections']), el('ul', [], array_map(fn ($c) => $item("collections/{$c['slug']}", pick($c['name'], $lang)), array_slice(catalog()['collections'], 0, 4)))),
                el('div', [], el('h2', [], $dict['footer']['help']), el('ul', [],
                    $item('contact', $dict['footer']['contact']), $item('policies', $dict['footer']['refund']), $item('track', $dict['footer']['track']), $item('shop#search', $dict['nav']['search']))))),
        el('div', ['class' => 'footer-bottom'], el('ul', ['class' => 'footer-social'], $social), el('p', [], fill($dict['footer']['rights'], ['year' => gmdate('Y')]))),
    ));
}

// The WhatsApp button in the corner, with its note until it is closed.
function chatPart(string $href, array $dict): Html
{
    $out = ['href' => $href, 'target' => '_blank', 'rel' => 'noopener noreferrer'];
    return el('div', ['class' => 'chat'],
        el('div', ['class' => 'chat-note'], el('button', ['type' => 'button', 'aria-label' => $dict['shop']['close']], icon('close', 10)), el('a', $out, $dict['contact']['needHelp'])),
        el('a', ['class' => 'chat-button'] + $out + ['aria-label' => $dict['contact']['whatsApp']], raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" d="m3.6 20.4 1.2-4.3a8.7 8.7 0 1 1 3.3 3.2z"></path><path fill="currentColor" d="M9.1 7.7c.2-.5.4-.5.7-.5h.6c.2 0 .4 0 .6.5l.7 1.6c.1.2 0 .4-.1.6l-.6.7c.7 1.3 1.7 2.3 3 2.9l.7-.7c.2-.2.4-.2.6-.1l1.7.8c.2.1.3.3.3.5 0 .7-.4 1.5-1.3 1.7-1.1.4-2.9-.2-4.8-1.9-1.8-1.7-2.6-3.6-2.4-4.6 0-.6.2-1.1.3-1.5z"></path></svg>')),
    );
}
