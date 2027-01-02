<?php
// The shop's details (from Arena → Website), and what follows from them.

// A WhatsApp chat link with a message ready to send; null without a number.
function whatsappLink(array $site, string $text = ''): ?string
{
    $number = preg_replace('/\D/', '', str($site['whatsapp'] ?? ''));
    if ($number === '') return null;
    return "https://wa.me/$number" . ($text !== '' ? '?text=' . rawurlencode($text) : '');
}

function shippingFee($subtotal, $price, $threshold)
{
    return is_numeric($threshold) && $threshold > 0 && $subtotal >= $threshold ? 0 : num($price);
}

function delivery(array $site, string $lang): string
{
    $days = pick($site['delivery'] ?? '', $lang);
    return $days ? ($lang === 'ar' ? 'التوصيل المتوقع خلال ' : 'Estimated delivery in ') . $days : '';
}

function returns(array $site, string $lang): string
{
    $days = $site['exchangeDays'] ?? null;
    if (!$days) return '';
    return $lang === 'ar' ? "استبدال أو استرجاع خلال $days أيام للقطع غير المستخدمة بحالتها الأصلية" : "Returns or exchanges within $days days for unused items in original condition";
}
