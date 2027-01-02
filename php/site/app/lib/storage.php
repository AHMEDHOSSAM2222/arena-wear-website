<?php
// Where the website keeps what the Arena system sends (the catalog, the
// shop's texts, the photos) and the orders. Outside the website's own folder,
// so putting a new version up never touches it.

// Photo files are named by their content (sha256), so a name never changes
// meaning and the files can be kept forever.
const MEDIA_NAME = '/^[a-f0-9]{64}\.(jpg|png|webp)$/D';
const MEDIA_TYPES = ['jpg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp'];

// The folder "arena-website-data" beside public_html (the tests name another
// one in STORAGE_DIR).
function storageDir(): string
{
    static $dir = null;
    if ($dir !== null) return $dir;
    if ($named = getenv('STORAGE_DIR')) return $dir = rtrim($named, '/');
    $root = str_replace('\\', '/', publicDir());
    $at = strpos("$root/", '/public_html/');
    $home = $at !== false ? substr($root, 0, $at) : dirname($root);
    if (is_dir("$home/arena-website-data") || @mkdir("$home/arena-website-data", 0700)) return $dir = "$home/arena-website-data";
    // A host that lets nothing be written there: inside app/, which is closed.
    return $dir = dirname(__DIR__) . '/storage';
}

function mediaDir(): string
{
    return storageDir() . '/media';
}

// A JSON file as arrays; null when there is none.
function readJson(string $name)
{
    global $jsonRead;
    if (isset($jsonRead) && array_key_exists($name, $jsonRead)) return $jsonRead[$name];
    $text = @file_get_contents(storageDir() . "/$name");
    return $jsonRead[$name] = $text === false ? null : json_decode($text, true);
}

// Written to a temporary file first, then moved into place, so a reader
// never sees half a file.
function writeFile(string $file, string $data): void
{
    if (!is_dir(dirname($file)) && !@mkdir(dirname($file), 0700, true) && !is_dir(dirname($file))) throw new RuntimeException('Cannot make the folder ' . dirname($file));
    $tmp = $file . '.' . bin2hex(random_bytes(6)) . '.tmp';
    if (@file_put_contents($tmp, $data) !== strlen($data) || !@rename($tmp, $file)) {
        @unlink($tmp);
        throw new RuntimeException("Cannot write $file (is the disk full?)");
    }
    @chmod($file, 0600); // customers' orders and the key: for the website only
}

function writeJson(string $name, $value): void
{
    global $jsonRead;
    $text = toJson($value);
    writeFile(storageDir() . "/$name", $text);
    $jsonRead[$name] = json_decode($text, true);
}

// When the catalog was last saved, in thousandths: a file's own time has
// whole seconds only.
function catalogTime(): ?int
{
    clearstatcache();
    $file = @filemtime(storageDir() . '/catalog.json');
    if ($file === false) return null;
    $saved = readJson('catalog-time.json')['at'] ?? 0;
    return intdiv($saved, 1000) === $file ? $saved : $file * 1000;
}

function hasMedia(string $name): bool
{
    return preg_match(MEDIA_NAME, $name) && is_file(mediaDir() . "/$name");
}

// One at a time: the others wait. Null from $task's caller when $wait is
// false and someone else is at it.
function oneAtATime(string $what, callable $task, bool $wait = true)
{
    $dir = storageDir() . '/locks';
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    $lock = fopen("$dir/$what", 'c');
    if (!$lock) throw new RuntimeException("Cannot lock $what");
    if (!flock($lock, $wait ? LOCK_EX : LOCK_EX | LOCK_NB)) { fclose($lock); return null; }
    try {
        return $task();
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}
