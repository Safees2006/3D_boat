<?php

namespace App\Services;

use App\Enums\DiscountType;
use App\Enums\PricingRuleCategory;
use App\Models\BoatPricingRule;
use App\Models\CustomizationRequest;
use App\Support\Money;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class BoatPricingCalculatorService
{
    /**
     * Suggest quotation line items for a customization request from configured BoatPricingRules,
     * preserving the distinction between explicitly free options and unconfigured prices.
     *
     * @return array{
     *     suggested_items: list<array<string, mixed>>,
     *     optional_rules: list<array<string, mixed>>,
     *     unconfigured_items: list<string>
     * }
     */
    public function suggestForRequest(CustomizationRequest $requestRecord, ?string $currency = null): array
    {
        $targetCurrency = strtoupper($currency ?: (string) config('boatcraft.default_currency', 'LKR'));

        $rules = BoatPricingRule::query()
            ->where('is_active', true)
            ->where('currency', $targetCurrency)
            ->where(function ($query) use ($requestRecord) {
                $query->where('boat_model_id', $requestRecord->boat_model_id)
                    ->orWhereNull('boat_model_id');
            })
            ->orderByRaw('CASE WHEN boat_model_id IS NULL THEN 1 ELSE 0 END')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $config = is_array($requestRecord->configuration) ? $requestRecord->configuration : [];
        $boatName = trim((string) ($config['boatName']['text'] ?? ''));
        $patternId = trim((string) ($config['patternId'] ?? 'plain'));
        $stickers = is_array($config['stickers'] ?? null) ? $config['stickers'] : [];
        $hasCustomLogo = ! empty($config['customLogo']) || $requestRecord->assets()->where('asset_type', 'custom_logo')->exists();
        $colors = is_array($config['colors'] ?? null) ? $config['colors'] : [];

        $suggestedItems = [];
        $optionalRules = [];
        $unconfiguredItems = [];

        // 1. Base Boat Price
        $baseRule = $this->pickBestRule($rules, PricingRuleCategory::BaseBoat);
        if ($baseRule !== null) {
            $suggestedItems[] = $this->formatSuggestedLine(
                rule: $baseRule,
                description: $baseRule->name.' — '.($requestRecord->boat_snapshot['name'] ?? $requestRecord->boatModel?->name ?? 'Vessel'),
                quantity: '1.00',
                unconfiguredItems: $unconfiguredItems,
            );
        } else {
            $boatLabel = (string) ($requestRecord->boat_snapshot['name'] ?? $requestRecord->boatModel?->name ?? 'Fishing Boat');
            $unconfiguredItems[] = "Base Boat Price ({$boatLabel})";
            $suggestedItems[] = [
                'pricing_rule_id' => null,
                'item_type' => PricingRuleCategory::BaseBoat->value,
                'description' => "Base Boat Build — {$boatLabel}",
                'quantity' => '1.00',
                'unit_rate' => '0.00',
                'amount' => '0.00',
                'is_free' => false,
                'is_unconfigured' => true,
                'is_manual' => false,
            ];
        }

        // 2. Body Colour Charges
        $exteriorKeys = ['Hull_Main', 'Hull_Bottom', 'Bow', 'Stern', 'Gunwale', 'Rubber_Beading'];
        $exteriorZonesUsed = count(array_filter($exteriorKeys, fn (string $k): bool => ! empty($colors[$k])));
        $bodyRule = $this->pickBestRule($rules, PricingRuleCategory::BodyColour);
        if ($bodyRule !== null && $exteriorZonesUsed > 0) {
            $freeLimit = (int) ($bodyRule->condition_meta['free_zones_limit'] ?? 0);
            $billableQty = $bodyRule->charge_type === 'per_quantity'
                ? max(0, $exteriorZonesUsed - $freeLimit)
                : 1;

            if ($billableQty > 0) {
                $suggestedItems[] = $this->formatSuggestedLine(
                    rule: $bodyRule,
                    description: $bodyRule->name,
                    quantity: Money::normalizeDecimal($billableQty, 2),
                    unconfiguredItems: $unconfiguredItems,
                );
            }
        }

        // 3. Interior Colour Charges
        $interiorRule = $this->pickBestRule($rules, PricingRuleCategory::InteriorColour);
        if ($interiorRule !== null && ! empty($colors['Interior'])) {
            $suggestedItems[] = $this->formatSuggestedLine(
                rule: $interiorRule,
                description: $interiorRule->name,
                quantity: '1.00',
                unconfiguredItems: $unconfiguredItems,
            );
        }

        // 4. Design Pattern Charge (when a non-plain decorative pattern is active)
        if ($patternId !== '' && $patternId !== 'plain') {
            $patternRule = $this->pickPatternRule($rules, $patternId);
            if ($patternRule !== null) {
                $suggestedItems[] = $this->formatSuggestedLine(
                    rule: $patternRule,
                    description: $patternRule->name." ({$patternId})",
                    quantity: '1.00',
                    unconfiguredItems: $unconfiguredItems,
                );
            } else {
                $unconfiguredItems[] = "Design Pattern ({$patternId})";
            }
        }

        // 5. Stickers
        $stickerCount = count($stickers);
        if ($stickerCount > 0) {
            $stickerRule = $this->pickBestRule($rules, PricingRuleCategory::Sticker);
            if ($stickerRule !== null) {
                $qty = $stickerRule->charge_type === 'per_quantity'
                    ? Money::normalizeDecimal($stickerCount, 2)
                    : '1.00';
                $suggestedItems[] = $this->formatSuggestedLine(
                    rule: $stickerRule,
                    description: $stickerRule->name." ({$stickerCount} sticker".($stickerCount === 1 ? '' : 's').')',
                    quantity: $qty,
                    unconfiguredItems: $unconfiguredItems,
                );
            } else {
                $unconfiguredItems[] = "Stickers ({$stickerCount} placed)";
            }
        }

        // 6. Boat Name Printing
        if ($boatName !== '') {
            $nameRule = $this->pickBestRule($rules, PricingRuleCategory::BoatName);
            if ($nameRule !== null) {
                $sides = (string) ($config['boatName']['side'] ?? 'both');
                $qty = ($nameRule->charge_type === 'per_quantity' && $sides === 'both') ? '2.00' : '1.00';
                $suggestedItems[] = $this->formatSuggestedLine(
                    rule: $nameRule,
                    description: $nameRule->name." (\"{$boatName}\")",
                    quantity: $qty,
                    unconfiguredItems: $unconfiguredItems,
                );
            } else {
                $unconfiguredItems[] = "Boat Name Printing (\"{$boatName}\")";
            }
        }

        // 7. Custom Logo
        if ($hasCustomLogo) {
            $logoRule = $this->pickBestRule($rules, PricingRuleCategory::CustomLogo);
            if ($logoRule !== null) {
                $suggestedItems[] = $this->formatSuggestedLine(
                    rule: $logoRule,
                    description: $logoRule->name,
                    quantity: '1.00',
                    unconfiguredItems: $unconfiguredItems,
                );
            } else {
                $unconfiguredItems[] = 'Custom Logo Placement';
            }
        }

        // 8. Optional Add-ons & Other Rules
        foreach ($rules->where('category', PricingRuleCategory::Other) as $otherRule) {
            $optionalRules[] = [
                'pricing_rule_id' => $otherRule->id,
                'item_type' => $otherRule->category->value,
                'description' => $otherRule->name,
                'quantity' => '1.00',
                'unit_rate' => $otherRule->is_free ? '0.00' : ($otherRule->unit_price ?? '0.00'),
                'is_free' => $otherRule->is_free,
                'is_unconfigured' => ! $otherRule->is_free && $otherRule->unit_price === null,
                'is_optional' => $otherRule->is_optional,
            ];
        }

        return [
            'suggested_items' => $suggestedItems,
            'optional_rules' => array_values($optionalRules),
            'unconfigured_items' => array_values(array_unique($unconfiguredItems)),
        ];
    }

    /**
     * Authoritative backend financial calculation using integer minor-unit arithmetic.
     *
     * @param  array<int, array<string, mixed>>  $items
     * @return array{
     *     items: list<array<string, mixed>>,
     *     subtotal: string,
     *     discount_type: string,
     *     discount_value: string,
     *     discount_amount: string,
     *     tax_rate: string|null,
     *     tax_amount: string,
     *     grand_total: string
     * }
     */
    public function calculateTotals(
        array $items,
        string $discountType = 'none',
        string|int|float|null $discountValue = '0.00',
        string|int|float|null $taxRate = null,
    ): array {
        $normalizedItems = [];
        $subtotalCents = 0;

        foreach (array_values($items) as $index => $rawItem) {
            $qtyStr = Money::normalizeDecimal($rawItem['quantity'] ?? '1.00', 2);
            $rateStr = Money::normalizeDecimal($rawItem['unit_rate'] ?? '0.00', 2);

            if (Money::parseScaledInt($qtyStr, 2) <= 0) {
                throw ValidationException::withMessages([
                    "items.{$index}.quantity" => ['Item quantity must be greater than zero.'],
                ]);
            }

            if (Money::toCents($rateStr) < 0) {
                throw ValidationException::withMessages([
                    "items.{$index}.unit_rate" => ['Unit rate cannot be negative.'],
                ]);
            }

            $lineCents = Money::lineAmountCents($qtyStr, $rateStr);
            $subtotalCents += $lineCents;

            $normalizedItems[] = [
                'pricing_rule_id' => ! empty($rawItem['pricing_rule_id']) ? (int) $rawItem['pricing_rule_id'] : null,
                'item_type' => (string) ($rawItem['item_type'] ?? PricingRuleCategory::Other->value),
                'description' => trim((string) $rawItem['description']),
                'quantity' => $qtyStr,
                'unit_rate' => $rateStr,
                'amount' => Money::fromCents($lineCents),
                'sort_order' => (int) ($rawItem['sort_order'] ?? $index),
                'is_manual' => (bool) ($rawItem['is_manual'] ?? empty($rawItem['pricing_rule_id'])),
            ];
        }

        $discountEnum = DiscountType::tryFrom($discountType) ?? DiscountType::None;
        $normalizedDiscountValue = '0.00';
        $discountCents = 0;

        if ($discountEnum === DiscountType::Fixed) {
            $discountCents = Money::toCents($discountValue ?? '0.00');
            if ($discountCents < 0) {
                throw ValidationException::withMessages([
                    'discount_value' => ['Fixed discount cannot be negative.'],
                ]);
            }
            if ($discountCents > $subtotalCents) {
                throw ValidationException::withMessages([
                    'discount_value' => ['Discount amount cannot exceed quotation subtotal.'],
                ]);
            }
            $normalizedDiscountValue = Money::fromCents($discountCents);
        } elseif ($discountEnum === DiscountType::Percentage) {
            $percentScaled = Money::parseScaledInt($discountValue ?? '0.00', 2);
            if ($percentScaled < 0 || $percentScaled > 10000) {
                throw ValidationException::withMessages([
                    'discount_value' => ['Percentage discount must be between 0 and 100%.'],
                ]);
            }
            $normalizedDiscountValue = Money::normalizeDecimal($discountValue ?? '0.00', 2);
            $discountCents = Money::percentageOfCents($subtotalCents, $normalizedDiscountValue);
        }

        $taxableCents = max(0, $subtotalCents - $discountCents);
        $normalizedTaxRate = null;
        $taxCents = 0;

        if ($taxRate !== null && trim((string) $taxRate) !== '') {
            $taxScaled = Money::parseScaledInt($taxRate, 2);
            if ($taxScaled < 0 || $taxScaled > 10000) {
                throw ValidationException::withMessages([
                    'tax_rate' => ['Tax rate must be between 0% and 100%.'],
                ]);
            }
            if ($taxScaled > 0) {
                $normalizedTaxRate = Money::normalizeDecimal($taxRate, 2);
                $taxCents = Money::percentageOfCents($taxableCents, $normalizedTaxRate);
            }
        }

        $grandTotalCents = $taxableCents + $taxCents;

        return [
            'items' => $normalizedItems,
            'subtotal' => Money::fromCents($subtotalCents),
            'discount_type' => $discountEnum->value,
            'discount_value' => $normalizedDiscountValue,
            'discount_amount' => Money::fromCents($discountCents),
            'tax_rate' => $normalizedTaxRate,
            'tax_amount' => Money::fromCents($taxCents),
            'grand_total' => Money::fromCents($grandTotalCents),
        ];
    }

    /**
     * @param  Collection<int, BoatPricingRule>  $rules
     */
    private function pickBestRule(Collection $rules, PricingRuleCategory $category): ?BoatPricingRule
    {
        return $rules
            ->where('category', $category)
            ->where('is_optional', false)
            ->first();
    }

    /**
     * @param  Collection<int, BoatPricingRule>  $rules
     */
    private function pickPatternRule(Collection $rules, string $patternId): ?BoatPricingRule
    {
        $patternRules = $rules->where('category', PricingRuleCategory::DesignPattern);

        $specific = $patternRules->first(function (BoatPricingRule $rule) use ($patternId) {
            return is_array($rule->condition_meta) && (($rule->condition_meta['pattern_code'] ?? null) === $patternId);
        });

        return $specific ?? $patternRules->first(fn (BoatPricingRule $r) => empty($r->condition_meta['pattern_code']));
    }

    /**
     * @param  array<int, string>  $unconfiguredItems
     * @return array<string, mixed>
     */
    private function formatSuggestedLine(
        BoatPricingRule $rule,
        string $description,
        string $quantity,
        array &$unconfiguredItems,
    ): array {
        $isUnconfigured = ! $rule->is_free && $rule->unit_price === null;
        $unitRate = $rule->is_free ? '0.00' : ($rule->unit_price ?? '0.00');
        $amountCents = Money::lineAmountCents($quantity, $unitRate);

        if ($isUnconfigured) {
            $unconfiguredItems[] = $rule->name;
        }

        return [
            'pricing_rule_id' => $rule->id,
            'item_type' => $rule->category->value,
            'description' => $description,
            'quantity' => $quantity,
            'unit_rate' => $unitRate,
            'amount' => Money::fromCents($amountCents),
            'is_free' => $rule->is_free,
            'is_unconfigured' => $isUnconfigured,
            'is_manual' => false,
        ];
    }
}
