<?php
// Writing pages: el() makes an element, escaping every text in it, and the
// parts that come alive in the browser are marked with island().

final class Html
{
    public string $text;

    public function __construct(string $text)
    {
        $this->text = $text;
    }
}

function raw(string $html): Html
{
    return new Html($html);
}

function esc($text): string
{
    return htmlspecialchars((string) $text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

// Texts (escaped), elements, and lists of them; null, true and false are
// nothing, as in the components these pages share their looks with.
function inside(array $kids): string
{
    $out = '';
    foreach ($kids as $kid) {
        if ($kid instanceof Html) $out .= $kid->text;
        elseif (is_array($kid)) $out .= inside($kid);
        elseif ($kid !== null && !is_bool($kid)) $out .= esc($kid);
    }
    return $out;
}

function group(...$kids): Html
{
    return new Html(inside($kids));
}

// el('a', ['href' => '/en'], 'Home'). An attribute that is null or false is
// left out (aria- ones say "false"), and true has no value.
function el(string $tag, array $attributes = [], ...$kids): Html
{
    $out = "<$tag";
    foreach ($attributes as $name => $value) {
        if (is_bool($value) && strncmp($name, 'aria-', 5) === 0) $value = $value ? 'true' : 'false';
        if ($value === null || $value === false) continue;
        $out .= $value === true ? " $name=\"\"" : " $name=\"" . esc($value) . '"';
    }
    if (in_array($tag, ['img', 'input', 'meta', 'link', 'source'], true)) return new Html("$out>");
    return new Html("$out>" . inside($kids) . "</$tag>");
}

// ---------- The parts that come alive in the browser ----------
// php/client has the same component, which takes over the element that
// island() marks, with the props it is given here.

function islands(?string $name = null, $props = null): array
{
    static $all = [];
    if ($name !== null) $all[] = ['name' => $name, 'props' => $props];
    return $all;
}

// Takes the attributes of the component's element, adds its mark.
function island(string $name, array $props, array $attributes = []): array
{
    return $attributes + ['data-island' => count(islands($name, obj($props))) - 1];
}

// JSON inside a <script>: nothing in it can close the script.
function scriptJson($value): Html
{
    return new Html(toJson($value, JSON_HEX_TAG));
}

// ---------- Photos ----------

// A photo in the sizes screens need (the browser picks one). Without a width
// it fills its box.
function photo(string $src, array $attributes = []): Html
{
    $sizes = $attributes['sizes'] ?? null;
    $eager = !empty($attributes['preload']) || ($attributes['loading'] ?? '') === 'eager';
    unset($attributes['preload'], $attributes['loading']);
    $urls = [];
    if ($sizes === null) {
        foreach ([1, 2] as $times) {
            $width = findWhere(WIDTHS, fn ($w) => $w >= $attributes['width'] * $times) ?? 1920;
            $urls[] = resizedUrl($src, $width) . " {$times}x";
        }
    } else {
        $least = preg_match_all('/(?:^|\s)(1?\d?\d)vw/', $sizes, $m) ? 640 * min(array_map('intval', $m[1])) / 100 : 0;
        foreach (WIDTHS as $width) if ($width >= $least) $urls[] = resizedUrl($src, $width) . " {$width}w";
    }
    $fill = !isset($attributes['width']);
    return el('img', [
        'loading' => $eager ? null : 'lazy', 'decoding' => 'async',
        'style' => $fill ? 'position:absolute;height:100%;width:100%;left:0;top:0;right:0;bottom:0;color:transparent' : 'color:transparent',
    ] + $attributes + ['srcset' => implode(', ', $urls), 'src' => explode(' ', end($urls))[0]]);
}

// A photo in the design: the model alone when it has a cut-out, else the
// photo whole. Without a photo, the piece's drawing, which the browser draws.
function figure(?array $picture, string $label, string $sizes, string $class = '', array $more = []): Html
{
    if (!$picture) return el('svg', ['class' => 'garment-art', 'viewBox' => '0 0 400 480', 'role' => 'img', 'aria-label' => $label, 'focusable' => 'false']);
    $cut = $picture['cut'];
    $attributes = $more + ['alt' => $label, 'sizes' => $sizes, 'class' => 'figure ' . placeOf($cut) . " $class"];
    return $cut ? photo($cut['src'], $attributes + ['width' => $cut['width'], 'height' => $cut['height']]) : photo($picture['src'], $attributes);
}

// ---------- Icons: components/Icons.js ----------

const ICONS = [
    'bag' => [1.8, '<path d="M5 8h14l1 12.5H4L5 8ZM8.5 8V6.8a3.5 3.5 0 0 1 7 0V8"></path>'],
    'plus' => [2.4, '<path d="M12 5v14M5 12h14"></path>'],
    'chevron' => [2.4, '<path d="m6 9 6 6 6-6"></path>'],
    'menu' => [1.6, '<path stroke-width="2" d="M5 9h14M5 15.5h14"></path>'],
    'close' => [1.6, '<path d="M6 6l12 12M18 6 6 18"></path>'],
    'search' => [1.6, '<circle cx="11" cy="11" r="6"></circle><path d="m20 20-4.5-4.5"></path>'],
    'filter' => [1.6, '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"></path><circle cx="16" cy="7" r="2"></circle><circle cx="10" cy="17" r="2"></circle>'],
    'phone' => [1.6, '<rect x="7" y="3" width="10" height="18" rx="2"></rect><path d="M11 18h2"></path>'],
    'chat' => [1.6, '<path d="M4 18.5 5.3 15A7.5 7.5 0 1 1 8.5 18l-4.5.5Z"></path>'],
    'pin' => [1.6, '<path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11Z"></path><circle cx="12" cy="10" r="2.2"></circle>'],
    'clock' => [1.6, '<circle cx="12" cy="12" r="8"></circle><path d="M12 8v4l3 2"></path>'],
];

function icon(string $name, int $size = 22): Html
{
    [$line, $shape] = ICONS[$name];
    return el('svg', [
        'width' => $size, 'height' => $size, 'viewBox' => '0 0 24 24', 'fill' => 'none', 'stroke' => 'currentColor', 'stroke-width' => $line,
        'stroke-linecap' => 'round', 'stroke-linejoin' => 'round', 'aria-hidden' => true, 'focusable' => 'false',
    ], raw($shape));
}
