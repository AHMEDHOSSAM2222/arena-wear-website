<?php
// For test/php.test.js: reads [[function, arguments], ...] as JSON and
// answers with what each gives, so the same questions can be put to the
// JavaScript rules and to these.
ini_set('serialize_precision', '-1');
date_default_timezone_set('UTC');
mb_internal_encoding('UTF-8');
set_error_handler(function ($level, $message, $file, $line) { throw new ErrorException("$message in $file:$line"); });
foreach (['base', 'web', 'storage', 'i18n', 'format', 'shop', 'catalog', 'offers', 'source', 'orders', 'visitors', 'ads', 'shopify', 'images', 'cutout', 'lineup', 'messages', 'sync'] as $file) {
    require __DIR__ . "/../site/app/lib/$file.php";
}
$answers = [];
foreach (json_decode(stream_get_contents(STDIN), true) as [$function, $args]) {
    try {
        $answers[] = ['value' => $function(...$args)];
    } catch (Refused $e) {
        $answers[] = ['refused' => $e->getMessage(), 'status' => $e->status, 'extra' => $e->extra];
    }
}
echo json_encode($answers, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
