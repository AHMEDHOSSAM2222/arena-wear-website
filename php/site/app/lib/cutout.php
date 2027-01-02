<?php
// The studio photos without their white background (lib/cutout.js says how
// it is told from the model). The same steps, over the whole photo at once:
// each mark is a string with one byte per pixel, \1 where it is.

const CUTOUT_VERSION = 2;
const CUT_WIDTH = 1200;
const CUT_HEIGHT = 1500;
const CUT_WHITE = 252; // the background itself
const CUT_NEAR = 236; // its soft edge, only right beside it
const CUT_GLOW = 240; // the light it throws around hair
const CUT_HALO = 140; // that light between the strands
const CUT_DARK = 110;

// The mark of the pixels from $least to $most light.
function lit(string $light, int $least, int $most = 255): string
{
    static $all = null;
    $all ??= implode('', array_map('chr', range(0, 255)));
    $to = str_repeat("\0", $least) . str_repeat("\1", $most - $least + 1) . str_repeat("\0", 255 - $most);
    return strtr($light, $all, $to);
}

// A mark moved by some columns and rows; what comes in from outside is empty.
function moved(string $mark, int $width, int $dx, int $dy): string
{
    $total = strlen($mark);
    $by = $dy * $width + $dx;
    $out = $by >= 0 ? str_repeat("\0", $by) . substr($mark, 0, $total - $by) : substr($mark, -$by) . str_repeat("\0", -$by);
    if (!$dx) return $out;
    // Columns that came around from the row beside.
    $inside = $dx > 0 ? str_repeat("\0", $dx) . str_repeat("\1", $width - $dx) : str_repeat("\1", $width + $dx) . str_repeat("\0", -$dx);
    return $out & str_repeat($inside, intdiv($total, $width));
}

function besides(string $mark, int $width): string
{
    return moved($mark, $width, 1, 0) | moved($mark, $width, -1, 0) | moved($mark, $width, 0, 1) | moved($mark, $width, 0, -1);
}

// Where something marked is within reach.
function nearby(string $mark, int $width, int $reach): string
{
    $skip = (int) ceil($reach / 6);
    $across = str_repeat("\0", strlen($mark));
    for ($d = -$reach; $d <= $reach; $d += $skip) $across |= moved($mark, $width, $d, 0);
    $out = str_repeat("\0", strlen($mark));
    for ($d = -$reach; $d <= $reach; $d += $skip) $out |= moved($across, $width, 0, $d);
    return $out;
}

// The darkest pixel within $reach of this one.
function darkest(string $light, int $width, int $height, int $at, int $reach): int
{
    $x = $at % $width;
    $y = intdiv($at, $width);
    $skip = (int) ceil($reach / 6);
    $dark = 255;
    for ($v = max(0, $y - $reach); $v <= min($height - 1, $y + $reach); $v += $skip) {
        for ($u = max(0, $x - $reach); $u <= min($width - 1, $x + $reach); $u += $skip) $dark = min($dark, ord($light[$v * $width + $u]));
    }
    return $dark;
}

// The patches of joined white pixels, each as rows of [from, to].
function whitePatches(string $white, int $width, int $height): array
{
    $runs = [];
    $joined = []; // each run's parent, up to the patch's first run
    $top = function (int $i) use (&$joined) {
        while ($joined[$i] !== $i) $i = $joined[$i] = $joined[$joined[$i]];
        return $i;
    };
    $above = [];
    for ($y = 0; $y < $height; $y++) {
        $row = substr($white, $y * $width, $width);
        $here = [];
        $x = 0;
        $n = 0;
        while (($x += strcspn($row, "\1", $x)) < $width) {
            $end = $x + strspn($row, "\1", $x) - 1;
            $i = count($runs);
            $runs[] = [$y * $width + $x, $y * $width + $end];
            $joined[] = $i;
            while ($n < count($above) && $above[$n][1] < $x) $n++;
            for ($k = $n; $k < count($above) && $above[$k][0] <= $end; $k++) $joined[max($a = $top($above[$k][2]), $b = $top($i))] = min($a, $b);
            $here[] = [$x, $end, $i];
            $x = $end + 1;
        }
        $above = $here;
    }
    $patches = [];
    foreach ($runs as $i => $run) $patches[$top($i)][] = $run;
    return $patches;
}

// White inside the figure: a gap between an arm and the body ends sharply at
// something dark. Lit cloth, a shoe or a zipper fades out instead.
function isGap(array $patch, string $light, int $width): bool
{
    $total = strlen($light);
    $edge = 0;
    $sharp = 0;
    foreach ($patch as [$from, $to]) {
        for ($at = $from; $at <= $to; $at++) {
            foreach ([1, -1, $width, -$width] as $step) {
                if (ord($light[$at + $step]) >= CUT_WHITE) continue;
                $edge++;
                $further = $at + $step * 5;
                if ($further >= 0 && $further < $total && ord($light[$further]) < 215) $sharp++;
            }
        }
    }
    return $sharp > $edge * 0.4;
}

// How solid each pixel is (a string: 0 see-through, 255 solid), or null when
// the photo wasn't taken on white, or the model can't be told from it.
function solidity(string $light, int $width, int $height): ?string
{
    $total = $width * $height;
    $white = lit($light, CUT_WHITE);
    $sides = '';
    for ($y = 1; $y < $height - 1; $y++) $sides .= $white[$y * $width] . $white[($y + 1) * $width - 1];
    $border = substr($white, 0, $width) . substr($white, -$width) . $sides;
    if (substr_count($border, "\1") < strlen($border) * 0.25) return null;

    // The background: the white joined to the photo's edge, and the gaps.
    $ground = [];
    $outside = 0;
    $patches = [];
    foreach (whitePatches($white, $width, $height) as $patch) {
        $size = 0;
        foreach ($patch as [$from, $to]) $size += $to - $from + 1;
        $atEdge = some($patch, fn ($r) => $r[0] < $width || $r[0] >= $total - $width || $r[0] % $width === 0 || $r[1] % $width === $width - 1);
        if ($atEdge) { $outside += $size; array_push($ground, ...$patch); }
        elseif ($size > $total * 0.00014) $patches[] = $patch;
    }
    if ($outside > $total * 0.97) return null;
    foreach ($patches as $patch) if (isGap($patch, $light, $width)) array_push($ground, ...$patch);
    sort($ground);
    $mark = '';
    foreach ($ground as [$from, $to]) $mark .= str_repeat("\0", $from - strlen($mark)) . str_repeat("\1", $to - $from + 1);
    $mark .= str_repeat("\0", $total - strlen($mark));

    // Grows the background from its edge, a pixel at a time, into $into.
    $grow = function (int $steps, string $into) use (&$mark, $width): void {
        for ($step = 0; $step < $steps; $step++) {
            $wider = $mark | (besides($mark, $width) & $into);
            if ($wider === $mark) return;
            $mark = $wider;
        }
    };
    // Three steps into nearly-white pixels and never further, so white
    // clothes keep their own light parts.
    $near = lit($light, CUT_NEAR);
    $grow(3, $near);
    $edge = besides($mark, $width) & ~$mark;
    $edges = substr_count($edge, "\1");
    if (!$edges || substr_count($edge & $near, "\1") / $edges > 0.35) return null;

    // Hair has a white glow around it: gone where it is nearly white, and as
    // see-through as it is white between the strands. Only with something
    // dark close by; the edge of white cloth stays.
    $dark = lit($light, 0, CUT_DARK - 1);
    $grow(34, lit($light, CUT_GLOW) & nearby($dark, $width, 24));
    $solid = strtr($mark, "\0\1", "\xff\0");
    $before = $mark;
    $grow(14, lit($light, CUT_HALO) & nearby($dark, $width, 7));
    $strands = $mark & ~$before;
    $at = -1;
    while (($at = strpos($strands, "\1", $at + 1)) !== false) {
        $there = darkest($light, $width, $height, $at, 7);
        $solid[$at] = chr($there === 255 ? 255 : min(255, (int) round((255 - ord($light[$at])) / (255 - $there) * 300)));
    }
    return $solid;
}

// A photo's cut-out, trimmed to the model: { src, width, height, top, side,
// bottom }. The last three say where the photo itself cuts the model off.
function makeCutout(string $name): ?array
{
    $photo = openPhoto(mediaDir() . "/$name");
    if (!$photo) return null;
    $photo = fitted($photo, CUT_WIDTH, CUT_HEIGHT, [255, 255, 255]);
    [$width, $height] = [imagesx($photo), imagesy($photo)];
    // The colours as bytes (a BMP is the pixels, bottom row first, in rows of
    // whole fours): far quicker than asking for each pixel.
    ob_start();
    imagebmp($photo, null, false);
    $bmp = ob_get_clean();
    $start = unpack('V', $bmp, 10)[1];
    $bytes = intdiv(strlen($bmp) - $start, $height);
    $light = '';
    $rows = [];
    for ($y = 0; $y < $height; $y++) {
        $rows[$y] = unpack('C*', substr($bmp, $start + ($height - 1 - $y) * $bytes, $width * 3));
        $row = '';
        for ($i = 1, $r = $rows[$y]; $i <= $width * 3; $i += 3) $row .= chr(min($r[$i], $r[$i + 1], $r[$i + 2]));
        $light .= $row;
        $rows[$y] = null;
    }
    $solid = solidity($light, $width, $height);
    if ($solid === null) return null;

    // The part that is the model: at least half solid.
    $there = lit($solid, 128);
    [$left, $right, $top, $bottom] = [$width, 0, $height, 0];
    for ($y = 0; $y < $height; $y++) {
        $row = substr($there, $y * $width, $width);
        $first = strpos($row, "\1");
        if ($first === false) continue;
        $left = min($left, $first);
        $right = max($right, strrpos($row, "\1"));
        $top = min($top, $y);
        $bottom = $y;
    }
    if ($right - $left < $width * 0.1 || $bottom - $top < $height * 0.1) return null;

    $size = ['width' => $right - $left + 1, 'height' => $bottom - $top + 1];
    $out = imagecreatetruecolor($size['width'], $size['height']);
    imagealphablending($out, false);
    imagesavealpha($out, true);
    imagecopy($out, $photo, 0, 0, $left, $top, $size['width'], $size['height']);
    for ($y = 0; $y < $size['height']; $y++) {
        $row = substr($solid, ($y + $top) * $width + $left, $size['width']);
        for ($x = 0; ($x += strspn($row, "\xff", $x)) < $size['width']; $x++) {
            // White that showed through a pixel is taken out of its colour.
            $part = ord($row[$x]) / 255;
            $color = imagecolorat($photo, $x + $left, $y + $top);
            $clear = fn ($c) => $part ? max(0, min(255, (int) round(($c - 255 * (1 - $part)) / $part))) : 0;
            imagesetpixel($out, $x, $y, (127 - ((int) round($part * 127)) << 24) | $clear($color >> 16 & 255) << 16 | $clear($color >> 8 & 255) << 8 | $clear($color & 255));
        }
    }
    ob_start();
    imagewebp($out, null, 84);
    $file = ob_get_clean();
    $saved = hash('sha256', $file) . '.webp';
    writeFile(mediaDir() . "/$saved", $file);
    return ['src' => "/media/$saved"] + $size + ['top' => $top < 3, 'side' => $left < 3 || $right > $width - 4, 'bottom' => $bottom > $height - 4];
}

// The cut-out of a photo ("/media/<name>") that is ready; null when it has
// none. Photos get theirs as they arrive from Arena (prepareCutout).
function cutout($photo): ?array
{
    $name = str_replace('/media/', '', str($photo));
    $made = preg_match(MEDIA_NAME, $name) ? readJson("cutouts/$name.json") : null;
    return ($made['version'] ?? null) === CUTOUT_VERSION ? $made['cutout'] : null;
}

function prepareCutout(string $name): void
{
    if (!canDraw() || (readJson("cutouts/$name.json")['version'] ?? null) === CUTOUT_VERSION) return;
    oneAtATime('cutout', function () use ($name) {
        if (is_file(storageDir() . "/cutouts/$name.json") && (json_decode(file_get_contents(storageDir() . "/cutouts/$name.json"), true)['version'] ?? null) === CUTOUT_VERSION) return;
        writeJson("cutouts/$name.json", ['version' => CUTOUT_VERSION, 'cutout' => makeCutout($name)]);
    });
}

// A colour's photos, each with its cut-out (null when it has none).
function picturesOf(array $product, string $color): array
{
    return array_map(fn ($src) => ['src' => $src, 'cut' => cutout($src)], photosFor($product, $color));
}
