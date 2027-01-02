<?php
// The website: every address that isn't a file comes here (.htaccess).
if (PHP_VERSION_ID < 80000) {
    header('HTTP/1.1 503 Service Unavailable');
    exit('This website needs PHP 8 or newer. In cPanel open "MultiPHP Manager", choose this domain, and give it PHP 8.3.');
}
if (!is_file(__DIR__ . '/app/main.php')) {
    header('HTTP/1.1 503 Service Unavailable');
    exit('The website\'s "app" folder is missing. Put all of the files up again.');
}
require __DIR__ . '/app/main.php';
