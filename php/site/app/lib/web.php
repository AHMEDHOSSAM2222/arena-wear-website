<?php
// The website's folder and address, and how a request is read and answered.

function publicDir(): string
{
    return dirname(__DIR__, 2);
}

// What build.mjs made in app/data.
function dataFile(string $name)
{
    return json_decode((string) @file_get_contents(dirname(__DIR__) . "/data/$name.json"), true);
}

// ---------- The address ----------

function isHttps(): bool
{
    return strtolower($_SERVER['HTTPS'] ?? 'off') !== 'off' && ($_SERVER['HTTPS'] ?? '') !== ''
        || strtolower($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https' || ($_SERVER['SERVER_PORT'] ?? '') === '443';
}

function hostName(): string
{
    $host = strtolower($_SERVER['HTTP_HOST'] ?? 'localhost');
    return preg_match('/^[a-z0-9.\-]+(:\d+)?$/D', $host) ? $host : 'localhost';
}

// The host's own address for an account (before a domain points to it).
function isTemporary(string $host): bool
{
    return (bool) preg_match('/\.temporary\.site$/D', $host);
}

// The website's address is the one Arena reaches it by, kept from its last
// visit; until Arena has come, the one in the browser.
function siteUrl(): string
{
    return readJson('address.json')['url'] ?? (isHttps() ? 'https://' : 'http://') . hostName();
}

function learnAddress(): void
{
    $known = readJson('address.json')['url'] ?? null;
    $host = preg_replace('/^www\./', '', hostName());
    $url = (isHttps() ? 'https://' : 'http://') . $host;
    if ($url !== $known && $known !== "https://$host") writeJson('address.json', ['url' => $url]);
}

function onOwnAddress(): bool
{
    return hostName() === parse_url(siteUrl(), PHP_URL_HOST) . (($port = parse_url(siteUrl(), PHP_URL_PORT)) ? ":$port" : '') && !isTemporary(hostName());
}

// Where the visitor should be instead: http → https, and www. → without it.
function betterAddress(): ?string
{
    $own = siteUrl();
    $host = preg_replace('/^www\./', '', hostName());
    if ($own !== "https://$host" && $own !== "http://$host") return null;
    $now = (isHttps() ? 'https://' : 'http://') . hostName();
    return $now === $own || ($own === "http://$host" && $now === "https://$host") ? null : $own . $_SERVER['REQUEST_URI'];
}

// ---------- Answers ----------

// Thrown to end a request with an answer.
class Answer extends Exception
{
    public int $status;
    public array $headers;
    public string $body;

    public function __construct(int $status, string $body = '', array $headers = [])
    {
        parent::__construct();
        [$this->status, $this->body, $this->headers] = [$status, $body, $headers];
    }
}

function answerJson($value, int $status = 200): Answer
{
    return new Answer($status, toJson($value), ['Content-Type' => 'application/json', 'Cache-Control' => 'no-store']);
}

function redirectTo(string $address, int $status = 307): Answer
{
    return new Answer($status, '', ['Location' => $address]);
}

function sendAnswer(Answer $answer): void
{
    http_response_code($answer->status);
    foreach ($answer->headers as $name => $value) header("$name: $value");
    if ($answer->status !== 204 && $answer->status !== 304) header('Content-Length: ' . strlen($answer->body));
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'HEAD') echo $answer->body;
}

// Work that can wait until the visitor has their answer. Where the host
// can't do that, only what Arena's visits bring is done.
function afterwards(?callable $task = null): array
{
    static $tasks = [];
    if ($task) $tasks[] = $task;
    return $tasks;
}

function canWorkAfterwards(): bool
{
    return function_exists('fastcgi_finish_request') || function_exists('litespeed_finish_request');
}

function finishAnswer(): void
{
    if (!afterwards()) return;
    ignore_user_abort(true);
    if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
    elseif (function_exists('litespeed_finish_request')) litespeed_finish_request();
    else { while (ob_get_level()) ob_end_flush(); flush(); }
    foreach (afterwards() as $task) {
        try { $task(); } catch (Throwable $e) { error_log("[website] $e"); }
    }
}

// ---------- The request's body ----------

// Refuses what is too big before reading it.
function bodyOf(int $max): string
{
    $size = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
    $body = $size > $max ? '' : (string) file_get_contents('php://input', false, null, 0, $max + 1);
    if ($size > $max || strlen($body) > $max) throw new Refused('Too much at once', 413);
    return $body;
}

function jsonBody(int $max): array
{
    $body = json_decode(bodyOf($max), true);
    if (json_last_error() !== JSON_ERROR_NONE) throw new Refused('Not valid JSON');
    return is_array($body) ? $body : [];
}

function setCookieFor(string $name, string $value, int $days, bool $hidden = true): void
{
    setcookie($name, $value, ['expires' => time() + $days * 86400, 'path' => '/', 'secure' => isHttps(), 'httponly' => $hidden, 'samesite' => 'Lax']);
}
