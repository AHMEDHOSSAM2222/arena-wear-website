<?php
// The photos, made small for each screen: /img/<width>/<name>.webp. Made the
// first time one is asked for and kept in the website's own folder, so after
// that the server hands it out by itself, without PHP.

const WIDTHS = [32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920];

function canDraw(): bool
{
    return function_exists('imagewebp') && function_exists('imagecreatefromwebp');
}

function resizedUrl(string $photo, int $width, string $ext = 'webp'): string
{
    return canDraw() && preg_match('/^\/media\/([a-f0-9]{64})\./', $photo, $m) ? "/img/$width/$m[1].$ext" : $photo;
}

// A photo's pixels, the right way up (phones write which way is up beside
// the photo). Null when the file isn't a photo after all.
function openPhoto(string $file)
{
    $data = (string) @file_get_contents($file);
    $image = @imagecreatefromstring($data);
    if (!$image) return null;
    if (!imageistruecolor($image)) imagepalettetotruecolor($image);
    $turn = strncmp($data, "\xff\xd8", 2) === 0 && function_exists('exif_read_data') ? @exif_read_data($file)['Orientation'] ?? 1 : 1;
    if (in_array($turn, [2, 4, 5, 7], true)) imageflip($image, $turn === 4 ? IMG_FLIP_VERTICAL : IMG_FLIP_HORIZONTAL);
    $angle = [3 => 180, 5 => 90, 6 => 270, 7 => 270, 8 => 90][$turn] ?? 0;
    return $angle ? imagerotate($image, $angle, 0) : $image;
}

// The photo as large as fits in the given size, never larger than it is.
function fitted($image, int $maxWidth, int $maxHeight, ?array $ground = null)
{
    [$w, $h] = [imagesx($image), imagesy($image)];
    $scale = min(1, $maxWidth / $w, $maxHeight / $h);
    [$width, $height] = [max(1, (int) round($w * $scale)), max(1, (int) round($h * $scale))];
    $out = imagecreatetruecolor($width, $height);
    if ($ground) imagefill($out, 0, 0, imagecolorallocate($out, ...$ground));
    else { imagealphablending($out, false); imagesavealpha($out, true); }
    imagecopyresampled($out, $image, 0, 0, 0, 0, $width, $height, $w, $h);
    return $out;
}

function photoFile(string $hash): ?string
{
    foreach (MEDIA_TYPES as $ext => $type) if (hasMedia("$hash.$ext")) return mediaDir() . "/$hash.$ext";
    return null;
}

// Makes one and keeps it; its place on the disk, or null without that photo.
function makeResized(int $width, string $hash, string $ext = 'webp'): ?string
{
    $file = publicDir() . "/img/$width/$hash.$ext";
    if (is_file($file)) return $file;
    $photo = photoFile($hash);
    $image = $photo ? openPhoto($photo) : null;
    if (!$image) return null;
    $small = fitted($image, $width, PHP_INT_MAX, $ext === 'jpg' ? [255, 255, 255] : null);
    ob_start();
    $ext === 'jpg' ? imagejpeg($small, null, 82) : imagewebp($small, null, 75);
    // The server itself hands it out, so it must be able to open the folders.
    foreach ([publicDir() . '/img', dirname($file)] as $dir) if (!is_dir($dir)) { @mkdir($dir); @chmod($dir, 0755); }
    writeFile($file, ob_get_clean());
    @chmod($file, 0644);
    return $file;
}

// The sizes phones and computers ask for most: a model's cut-out (or the
// photo whole) in lists and galleries, and every photo's small square.
const LARGE = [256, 384, 640, 750, 828, 1200];
const SMALL = [64, 128, 256];

// After Arena's visits, for a few seconds each time: what the photos still
// miss, so the first visitor to a page doesn't wait for it.
function preparePhotos(): void
{
    if (!canDraw() || !isLive()) return;
    oneAtATime('photos', function () {
        $until = microtime(true) + 12;
        foreach (['LARGE' => LARGE, 'SMALL' => SMALL] as $which => $widths) {
            foreach (catalog()['products'] as $product) foreach ($product['colors'] as $color) foreach (photosFor($product, $color) as $photo) {
                if ($which === 'LARGE') prepareCutout(basename($photo));
                $src = $which === 'LARGE' ? cutout($photo)['src'] ?? $photo : $photo;
                foreach ($widths as $width) {
                    if (microtime(true) > $until) return;
                    makeResized($width, substr(basename($src), 0, 64));
                }
            }
        }
    }, false);
}
