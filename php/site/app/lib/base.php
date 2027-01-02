<?php
// What the rules in this folder share. Each file here is the same rules as
// the file of its name in the website's lib/ folder (test/php.test.js checks
// that both give the same answers).

// ---------- Values from outside, as the JavaScript rules read them ----------

function str($v): string
{
    if (is_string($v)) return $v;
    if ($v === null || is_array($v) || is_object($v)) return '';
    if (is_bool($v)) return $v ? 'true' : 'false';
    return (string) whole($v);
}

// A number, or null when it isn't one.
function num($v)
{
    if (is_int($v)) return $v;
    if (is_float($v)) return is_finite($v) ? whole($v) : null;
    if (is_bool($v)) return (int) $v;
    if (!is_string($v)) return null;
    $v = trim($v);
    if ($v === '') return 0;
    return is_numeric($v) && is_finite((float) $v) ? whole($v + 0) : null;
}

// 850.0 is written 850.
function whole($n)
{
    return is_float($n) && $n == floor($n) && abs($n) < 9e15 ? (int) $n : $n;
}

// Half a pound goes up, as JavaScript's Math.round does.
function roundUp($n)
{
    $low = floor($n);
    return whole($n - $low >= 0.5 ? $low + 1 : $low);
}

function isInteger($v): bool
{
    return is_int($v) || (is_float($v) && $v == floor($v) && is_finite($v));
}

function cut(string $text, int $max): string
{
    return strlen($text) <= $max ? $text : mb_substr($text, 0, $max, 'UTF-8');
}

// One line of text: no control characters, single spaces.
function cleanLine($v, int $max): string
{
    $text = preg_replace('/[\x00-\x1f\x7f]/', ' ', utf8(str($v)));
    return cut(trim(preg_replace('/\s+/u', ' ', $text)), $max);
}

// Text that keeps its lines.
function cleanText($v, int $max): string
{
    return cut(trim(preg_replace('/[\x00-\x09\x0b-\x1f\x7f]/', ' ', utf8(str($v)))), $max);
}

function utf8(string $text): string
{
    return mb_check_encoding($text, 'UTF-8') ? $text : mb_convert_encoding($text, 'UTF-8', 'UTF-8');
}

// ---------- Lists ----------

function findWhere(array $list, callable $test)
{
    foreach ($list as $item) if ($test($item)) return $item;
    return null;
}

function some(array $list, callable $test): bool
{
    foreach ($list as $item) if ($test($item)) return true;
    return false;
}

function every(array $list, callable $test): bool
{
    foreach ($list as $item) if (!$test($item)) return false;
    return true;
}

function keep(array $list, callable $test): array
{
    return array_values(array_filter($list, $test));
}

function unique(array $list): array
{
    return array_values(array_unique($list, SORT_REGULAR));
}

// An empty PHP list is written [] in JSON; this makes it {}.
function obj(array $map)
{
    return (object) $map;
}

// ---------- Time: thousandths of a second, as in the browser ----------

function nowMs(): int
{
    return (int) floor(microtime(true) * 1000);
}

function isoTime(?int $ms = null): string
{
    $ms = $ms ?? nowMs();
    return gmdate('Y-m-d\TH:i:s', intdiv($ms, 1000)) . sprintf('.%03dZ', $ms % 1000);
}

function timeOf($text): ?int
{
    if (!is_string($text) || !preg_match('/^\d{4}-\d\d/', $text)) return null;
    try {
        $at = new DateTimeImmutable($text, new DateTimeZone('UTC'));
    } catch (Exception $e) {
        return null;
    }
    return $at->getTimestamp() * 1000 + intdiv((int) $at->format('u'), 1000);
}

// ---------- JSON ----------

function toJson($value, int $more = 0): string
{
    return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR | $more);
}
