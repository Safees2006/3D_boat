<?php

namespace App\Services;

use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

class RequestReferenceGenerator
{
    /**
     * Generate a concurrency-safe sequential reference number (e.g. BC-2026-000001).
     */
    public function next(?int $year = null, ?string $prefix = null): string
    {
        $resolvedPrefix = strtoupper(trim($prefix ?? (string) config('boatcraft.reference_prefix', 'BC')));
        $resolvedYear = $year ?? (int) now()->format('Y');

        $sequence = DB::transaction(function () use ($resolvedPrefix, $resolvedYear): int {
            $counter = DB::table('request_reference_counters')
                ->where('prefix', $resolvedPrefix)
                ->where('year', $resolvedYear)
                ->lockForUpdate()
                ->first();

            if ($counter === null) {
                try {
                    DB::table('request_reference_counters')->insert([
                        'prefix' => $resolvedPrefix,
                        'year' => $resolvedYear,
                        'last_sequence' => 0,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                } catch (UniqueConstraintViolationException) {
                    // Another concurrent transaction inserted the counter row first.
                }

                $counter = DB::table('request_reference_counters')
                    ->where('prefix', $resolvedPrefix)
                    ->where('year', $resolvedYear)
                    ->lockForUpdate()
                    ->first();
            }

            $nextSequence = ((int) $counter->last_sequence) + 1;

            DB::table('request_reference_counters')
                ->where('id', $counter->id)
                ->update([
                    'last_sequence' => $nextSequence,
                    'updated_at' => now(),
                ]);

            return $nextSequence;
        });

        return sprintf('%s-%d-%06d', $resolvedPrefix, $resolvedYear, $sequence);
    }
}
