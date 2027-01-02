<?php
// Prices are in Egyptian pounds. Whole pounds show without decimals. Digits
// stay Western (1,450) in both languages, as on Egyptian price tags.
function formatPrice($amount, string $lang): string
{
    $value = num($amount) ?? 0;
    return number_format($value, isInteger($value) ? 0 : 2, '.', ',') . ($lang === 'ar' ? ' ج.م' : ' EGP');
}

// An Egyptian mobile number, however it was typed: "+20 100 123 4567",
// "٠١٠٠١٢٣٤٥٦٧" -> "01001234567". Null when it isn't one.
function normalizePhone($value): ?string
{
    $digits = preg_replace('/\D/', '', strtr(str($value), ['٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9']));
    if (strpos($digits, '0020') === 0) $digits = substr($digits, 4);
    elseif (strpos($digits, '20') === 0 && strlen($digits) === 12) $digits = substr($digits, 2);
    if (strlen($digits) === 10 && $digits[0] === '1') $digits = "0$digits";
    return preg_match('/^01[0125]\d{8}$/D', $digits) ? $digits : null;
}
