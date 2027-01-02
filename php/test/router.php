<?php
// The .htaccess rules for PHP's own small server, used by the tests:
//   php -S 127.0.0.1:8090 -t php/site php/test/router.php
$path = rawurldecode(explode('?', $_SERVER['REQUEST_URI'], 2)[0]);
if (preg_match('/^\/app(\/|$)|(^|\/)(\.(?!well-known)|error_log$)/', $path)) { http_response_code(403); return true; }
$file = $_SERVER['DOCUMENT_ROOT'] . $path;
if (is_file($file) && substr($path, -4) !== '.php') return false;
require $_SERVER['DOCUMENT_ROOT'] . '/index.php';
