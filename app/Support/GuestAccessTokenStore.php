<?php

namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Support\Str;

class GuestAccessTokenStore
{
    /**
     * Generate a random unguessable guest token and its SHA-256 hash.
     *
     * @return array{plain: string, hash: string}
     */
    public static function generate(): array
    {
        $plain = Str::random(48);

        return [
            'plain' => $plain,
            'hash' => self::hash($plain),
        ];
    }

    public static function hash(string $plainToken): string
    {
        return hash('sha256', $plainToken);
    }

    public static function matches(?string $plainToken, ?string $storedHash): bool
    {
        if ($plainToken === null || $plainToken === '' || $storedHash === null || $storedHash === '') {
            return false;
        }

        return hash_equals($storedHash, self::hash($plainToken));
    }

    public static function rememberDraftToken(Request $request, int $draftId, string $plainToken): void
    {
        if (! $request->hasSession()) {
            return;
        }

        $tokens = $request->session()->get('guest_draft_tokens', []);
        $tokens[(string) $draftId] = $plainToken;
        $request->session()->put('guest_draft_tokens', $tokens);
    }

    public static function resolveDraftToken(Request $request, int $draftId): ?string
    {
        $headerToken = $request->header('X-Guest-Token');
        if (is_string($headerToken) && $headerToken !== '') {
            return $headerToken;
        }

        if (! $request->hasSession()) {
            return null;
        }

        $token = $request->session()->get("guest_draft_tokens.{$draftId}");

        return is_string($token) && $token !== '' ? $token : null;
    }

    /**
     * @return list<int>
     */
    public static function authorizedDraftIds(Request $request): array
    {
        if (! $request->hasSession()) {
            return [];
        }

        $tokens = $request->session()->get('guest_draft_tokens', []);

        return array_map('intval', array_keys(is_array($tokens) ? $tokens : []));
    }

    public static function rememberRequestToken(Request $request, string $reference, string $plainToken): void
    {
        if (! $request->hasSession()) {
            return;
        }

        $tokens = $request->session()->get('guest_request_tokens', []);
        $tokens[$reference] = $plainToken;
        $request->session()->put('guest_request_tokens', $tokens);
    }

    public static function resolveRequestToken(Request $request, string $reference): ?string
    {
        $headerToken = $request->header('X-Guest-Token');
        if (is_string($headerToken) && $headerToken !== '') {
            return $headerToken;
        }

        if (! $request->hasSession()) {
            return null;
        }

        $token = $request->session()->get("guest_request_tokens.{$reference}");

        return is_string($token) && $token !== '' ? $token : null;
    }

    /**
     * @return list<string>
     */
    public static function authorizedRequestReferences(Request $request): array
    {
        if (! $request->hasSession()) {
            return [];
        }

        $tokens = $request->session()->get('guest_request_tokens', []);

        return array_map('strval', array_keys(is_array($tokens) ? $tokens : []));
    }

    public static function rememberAssetToken(Request $request, string $uuid, string $plainToken): void
    {
        if (! $request->hasSession()) {
            return;
        }

        $tokens = $request->session()->get('guest_asset_tokens', []);
        $tokens[$uuid] = $plainToken;
        $request->session()->put('guest_asset_tokens', $tokens);
    }

    public static function resolveAssetToken(Request $request, string $uuid): ?string
    {
        $headerToken = $request->header('X-Guest-Token');
        if (is_string($headerToken) && $headerToken !== '') {
            return $headerToken;
        }

        if (! $request->hasSession()) {
            return null;
        }

        $token = $request->session()->get("guest_asset_tokens.{$uuid}");

        return is_string($token) && $token !== '' ? $token : null;
    }

    /**
     * Collect all guest tokens known on the current request (header + session).
     *
     * @return list<string>
     */
    public static function collectTokens(Request $request): array
    {
        $collected = [];

        $headerToken = $request->header('X-Guest-Token');
        if (is_string($headerToken) && $headerToken !== '') {
            $collected[] = $headerToken;
        }

        $extraHeader = $request->header('X-Asset-Tokens');
        if (is_string($extraHeader) && $extraHeader !== '') {
            foreach (explode(',', $extraHeader) as $item) {
                $trimmed = trim($item);
                if ($trimmed !== '') {
                    $collected[] = $trimmed;
                }
            }
        }

        if ($request->hasSession()) {
            foreach (['guest_asset_tokens', 'guest_draft_tokens', 'guest_request_tokens', 'guest_quotation_tokens', 'guest_order_tokens'] as $bag) {
                $values = $request->session()->get($bag, []);
                if (is_array($values)) {
                    foreach ($values as $value) {
                        if (is_string($value) && $value !== '') {
                            $collected[] = $value;
                        }
                    }
                }
            }
        }

        return array_values(array_unique($collected));
    }

    public static function rememberQuotationToken(Request $request, string $quotationNumber, string $plainToken): void
    {
        if (! $request->hasSession()) {
            return;
        }

        $tokens = $request->session()->get('guest_quotation_tokens', []);
        $tokens[$quotationNumber] = $plainToken;
        $request->session()->put('guest_quotation_tokens', $tokens);
    }

    public static function resolveQuotationToken(Request $request, string $quotationNumber): ?string
    {
        $headerToken = $request->header('X-Guest-Token');
        if (is_string($headerToken) && $headerToken !== '') {
            return $headerToken;
        }

        $queryToken = $request->query('token');
        if (is_string($queryToken) && $queryToken !== '') {
            return $queryToken;
        }

        if (! $request->hasSession()) {
            return null;
        }

        $token = $request->session()->get("guest_quotation_tokens.{$quotationNumber}");

        return is_string($token) && $token !== '' ? $token : null;
    }

    public static function rememberOrderToken(Request $request, string $orderNumber, string $plainToken): void
    {
        if (! $request->hasSession()) {
            return;
        }

        $tokens = $request->session()->get('guest_order_tokens', []);
        $tokens[$orderNumber] = $plainToken;
        $request->session()->put('guest_order_tokens', $tokens);
    }

    public static function resolveOrderToken(Request $request, string $orderNumber): ?string
    {
        $headerToken = $request->header('X-Guest-Token');
        if (is_string($headerToken) && $headerToken !== '') {
            return $headerToken;
        }

        $queryToken = $request->query('token');
        if (is_string($queryToken) && $queryToken !== '') {
            return $queryToken;
        }

        if (! $request->hasSession()) {
            return null;
        }

        $token = $request->session()->get("guest_order_tokens.{$orderNumber}");

        return is_string($token) && $token !== '' ? $token : null;
    }
}
