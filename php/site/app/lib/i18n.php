<?php
// The website speaks English and Arabic. Every page lives under its language
// (/en/..., /ar/...). Arabic pages are right-to-left.

const LOCALES = ['en', 'ar'];
const LOCALE_COOKIE = 'arena-lang';

function hasLocale($lang): bool
{
    return in_array($lang, LOCALES, true);
}

function dirOf(string $lang): string
{
    return $lang === 'ar' ? 'rtl' : 'ltr';
}

function otherLocale(string $lang): string
{
    return $lang === 'ar' ? 'en' : 'ar';
}

// The website's words: the same as lib/dictionaries (build.mjs copies them).
function dictionary(string $lang): array
{
    static $read = [];
    $lang = hasLocale($lang) ? $lang : 'en';
    return $read[$lang] ??= dataFile($lang);
}

// A value written in both languages ({ en, ar }) in the reader's one.
function pick($value, string $lang)
{
    if (is_array($value)) return $value[$lang] ?? $value['en'] ?? '';
    return $value ?? '';
}

// Fills {name} placeholders: fill('Only {n} left', ['n' => 2]).
function fill(string $template, array $vars = []): string
{
    return preg_replace_callback('/\{(\w+)\}/', fn ($m) => isset($vars[$m[1]]) ? (string) $vars[$m[1]] : $m[0], $template);
}

// The language for someone arriving without one in the address: the one they
// chose before, else the first their browser asks for, else English.
function pickLocale($cookie, $acceptLanguage): string
{
    if (hasLocale($cookie)) return $cookie;
    $wanted = [];
    foreach (explode(',', str($acceptLanguage)) as $index => $part) {
        $params = array_map('trim', explode(';', trim($part)));
        $lang = explode('-', strtolower(array_shift($params)))[0];
        $q = findWhere($params, fn ($p) => strpos($p, 'q=') === 0);
        $q = $q !== null ? num(substr($q, 2)) : 1;
        if ($lang !== '' && $q > 0) $wanted[] = [$lang, $q, $index];
    }
    usort($wanted, fn ($a, $b) => $b[1] <=> $a[1] ?: $a[2] <=> $b[2]);
    foreach ($wanted as [$lang]) if (hasLocale($lang)) return $lang;
    return 'en';
}

// The same page in a language: /en/shop -> /ar/shop.
function localizedPath(string $pathname, string $lang): string
{
    $parts = explode('/', $pathname ?: '/');
    if (hasLocale($parts[1] ?? null)) $parts[1] = $lang;
    else array_splice($parts, 1, 0, [$lang]);
    return rtrim(implode('/', $parts), '/') ?: "/$lang";
}
