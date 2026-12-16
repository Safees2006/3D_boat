<?php

namespace App\Support;

use InvalidArgumentException;

/**
 * Exact integer minor-unit (cents) monetary arithmetic helper.
 * Avoids floating-point rounding drift for all backend totals, discounts, and taxes.
 */
final class Money
{
    /**
     * Parse a decimal value (up to 2 decimal places) into signed integer minor units (cents).
     */
    public static function toCents(string|int|float $value): int
    {
        return self::parseScaledInt($value, 2);
    }

    /**
     * Format integer minor units (cents) as a canonical 2-decimal string (e.g. "1250000.00").
     */
    public static function fromCents(int $cents): string
    {
        $sign = $cents < 0 ? '-' : '';
        $abs = abs($cents);
        $whole = intdiv($abs, 100);
        $fraction = $abs % 100;

        return sprintf('%s%d.%02d', $sign, $whole, $fraction);
    }

    /**
     * Multiply quantity (up to 2 decimal places) by unit rate (up to 2 decimal places) in cents,
     * rounding half-up without floating-point inaccuracy.
     */
    public static function lineAmountCents(string|int|float $quantity, string|int|float $unitRate): int
    {
        $qtyScaled = self::parseScaledInt($quantity, 2);
        $rateCents = self::toCents($unitRate);

        return self::divideRoundHalfUp($qtyScaled * $rateCents, 100);
    }

    /**
     * Calculate a percentage (e.g., 10.50%) of a base cent amount using half-up integer rounding.
     */
    public static function percentageOfCents(int $baseCents, string|int|float $percent): int
    {
        $basisPoints = self::parseScaledInt($percent, 2); // 10.50% -> 1050 (out of 10000)

        return self::divideRoundHalfUp($baseCents * $basisPoints, 10000);
    }

    /**
     * Parse numeric input into a scaled integer (e.g. scale=2 -> multiplied by 100).
     */
    public static function parseScaledInt(string|int|float $value, int $scale = 2): int
    {
        $raw = trim(is_float($value) ? sprintf('%.'.$scale.'F', $value) : (string) $value);
        if ($raw === '' || ! preg_match('/^[+-]?\d+(?:\.\d+)?$/', $raw)) {
            throw new InvalidArgumentException("Invalid monetary decimal value: {$raw}");
        }

        $negative = str_starts_with($raw, '-');
        $unsigned = ltrim($raw, '+-');
        [$wholePart, $fracPart] = array_pad(explode('.', $unsigned, 2), 2, '');

        $padded = str_pad($fracPart, $scale + 1, '0');
        $keptFrac = substr($padded, 0, $scale);
        $roundDigit = (int) ($padded[$scale] ?? '0');

        $multiplier = 10 ** $scale;
        $scaled = ((int) $wholePart * $multiplier) + ($scale > 0 ? (int) $keptFrac : 0);
        if ($roundDigit >= 5) {
            $scaled++;
        }

        return $negative ? -$scaled : $scaled;
    }

    public static function normalizeDecimal(string|int|float $value, int $scale = 2): string
    {
        $scaled = self::parseScaledInt($value, $scale);
        $sign = $scaled < 0 ? '-' : '';
        $abs = abs($scaled);
        $divisor = 10 ** $scale;
        $whole = intdiv($abs, $divisor);
        $fraction = $abs % $divisor;

        return $scale > 0
            ? sprintf('%s%d.%0'.$scale.'d', $sign, $whole, $fraction)
            : sprintf('%s%d', $sign, $whole);
    }

    private static function divideRoundHalfUp(int $numerator, int $denominator): int
    {
        if ($denominator <= 0) {
            throw new InvalidArgumentException('Denominator must be positive.');
        }

        $negative = $numerator < 0;
        $absNum = abs($numerator);
        $quotient = intdiv($absNum, $denominator);
        $remainder = $absNum % $denominator;

        if ($remainder * 2 >= $denominator) {
            $quotient++;
        }

        return $negative ? -$quotient : $quotient;
    }
}
